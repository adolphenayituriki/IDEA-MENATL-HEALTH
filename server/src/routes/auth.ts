import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { User } from '../models/User.js';
import { generatePrivateKey, hashEmail, hashPrivateKey, normalizePrivateKey, randomId } from '../utils/crypto.js';
import { asyncHandler, ApiError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validation.js';
import { clearSession, clearUnlock, grantUnlock, upgradeToRegistered, UNLOCK_IDLE_MINUTES } from '../middleware/auth.js';
import { migrateOwnerData } from '../services/accountService.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(128)
});

const pinField = z.string().regex(/^\d{4,6}$/, 'Your PIN must be 4 to 6 digits.');
const createKeySchema = z.object({ pin: pinField, language: z.enum(['en', 'rw']).optional() });
// min 6: the six characters of a key like urumuri-k7m4q2 are enough on their own.
const restoreSchema = z.object({ privateKey: z.string().min(6).max(60), pin: pinField });

// Keys are short enough to remember, so wrong attempts to open a history are limited per
// network as well as per key: 10 failures per 15 minutes. Successful openings do not count.
const restoreLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many tries. Please wait 15 minutes and try again.', code: 'pin_locked_out' }
});
// Staff sign-in (admins and counsellors): 10 wrong passwords per 15 minutes per network.
// Successful sign-ins do not count.
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Please wait 15 minutes and try again.', code: 'login_locked_out' }
});
const pinOnlySchema = z.object({ pin: pinField });
const changePinSchema = z.object({ currentPin: pinField.optional(), newPin: pinField });

export const MAX_PIN_FAILURES = 5;
export const PIN_LOCKOUT_MINUTES = 15;

/** PINs anyone would try first: one repeated digit, or a straight run like 1234 or 9876. */
export function isWeakPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  const steps = [...pin].slice(1).map((digit, index) => Number(digit) - Number(pin[index]));
  return steps.every((step) => step === 1) || steps.every((step) => step === -1);
}

function assertStrongPin(pin: string): void {
  if (isWeakPin(pin)) {
    throw new ApiError(400, 'This PIN is too easy to guess. Avoid repeated digits or runs like 1234.', 'weak_pin');
  }
}

type PinUser = {
  publicId: string;
  pinHash?: string | null;
  pinFailures?: number | null;
  pinLockedUntil?: Date | null;
};

/**
 * Checks a PIN with a per-account limit: after MAX_PIN_FAILURES wrong tries the account
 * pauses for PIN_LOCKOUT_MINUTES, so a PIN cannot be guessed by trying them all.
 */
async function verifyPin(user: PinUser, pin: string): Promise<void> {
  if (user.pinLockedUntil && user.pinLockedUntil.getTime() > Date.now()) {
    const minutes = Math.ceil((user.pinLockedUntil.getTime() - Date.now()) / 60_000);
    throw new ApiError(429, `Too many wrong tries. Please wait ${minutes} minutes and try again.`, 'pin_locked_out');
  }
  const valid = Boolean(user.pinHash) && (await bcrypt.compare(pin, user.pinHash as string));
  if (valid) {
    if (user.pinFailures) await User.updateOne({ publicId: user.publicId }, { $set: { pinFailures: 0, pinLockedUntil: null } });
    return;
  }
  const failures = (user.pinFailures || 0) + 1;
  if (failures >= MAX_PIN_FAILURES) {
    await User.updateOne(
      { publicId: user.publicId },
      { $set: { pinFailures: 0, pinLockedUntil: new Date(Date.now() + PIN_LOCKOUT_MINUTES * 60_000) } }
    );
    throw new ApiError(429, `Too many wrong tries. Please wait ${PIN_LOCKOUT_MINUTES} minutes and try again.`, 'pin_locked_out');
  }
  await User.updateOne({ publicId: user.publicId }, { $set: { pinFailures: failures } });
  const left = MAX_PIN_FAILURES - failures;
  throw new ApiError(401, `That PIN is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.`, 'wrong_pin');
}

async function createUniqueKey(): Promise<{ privateKey: string; keyHash: string }> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const privateKey = generatePrivateKey();
    const keyHash = hashPrivateKey(normalizePrivateKey(privateKey) as string);
    if (!(await User.exists({ keyHash }))) return { privateKey, keyHash };
  }
  throw new ApiError(500, 'Could not create a key. Please try again.');
}

const pinUserFields = '+pinHash +pinFailures +pinLockedUntil';

let dummy: Promise<string> | null = null;
function dummyHash(): Promise<string> {
  dummy ??= bcrypt.hash(randomId(), 12);
  return dummy;
}

async function describe(req: Request) {
  if (!req.userId) return { anonymous: true, role: 'user', userId: null };
  const user = await User.findOne({ publicId: req.userId, deletedAt: null }).lean();
  if (!user) return { anonymous: true, role: 'user', userId: null };
  return {
    anonymous: false,
    role: user.role,
    language: user.language,
    userId: user.publicId,
    method: user.keyHash ? 'key' : 'email',
    pinEnabled: Boolean(req.pinProtected),
    locked: Boolean(req.pinProtected && !req.unlocked)
  };
}

function signedIn(res: Response, user: { publicId: string; role: 'user' | 'counsellor' | 'admin' }, pinEnabled: boolean) {
  upgradeToRegistered(res, user.publicId, user.role);
  if (pinEnabled) grantUnlock(res, user.publicId);
  else clearUnlock(res);
}

function requireSignedIn(req: Request): string {
  if (!req.userId) throw new ApiError(401, 'Please sign in first.', 'not_signed_in');
  return req.userId;
}

authRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    res.json(await describe(req));
  })
);

// People never create email accounts: history is saved with a PIN and a private key instead,
// so Urumuri holds no email, name or phone number. Email sign-in remains for existing
// accounts and for counsellors, who are created by the seed script.
authRouter.post('/register', (_req, res) => {
  res.status(410).json({
    message: 'Email accounts are no longer offered. Save your history with a PIN instead.',
    code: 'email_accounts_closed'
  });
});

authRouter.post(
  '/login',
  loginLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await User.findOne({ emailHash: hashEmail(email), deletedAt: null }).select('+passwordHash +pinHash');
    if (!user || !user.passwordHash) {
      throw new ApiError(401, 'Invalid email or password.', 'invalid_credentials');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new ApiError(401, 'Invalid email or password.', 'invalid_credentials');
    }
    if (user.disabledAt) {
      throw new ApiError(403, 'Your access is paused. Please contact the Urumuri administrator.', 'account_paused');
    }
    // Shown to the admin as "last sign-in".
    await User.updateOne({ _id: user._id }, { $set: { lastSeenAt: new Date() } });

    if (!req.userId && req.ownerId && req.ownerId !== user.publicId) {
      await migrateOwnerData(req.ownerId, user.publicId);
    }

    // The password proves who this is, so the device starts unlocked.
    signedIn(res, user, Boolean(user.pinHash));
    res.json({
      anonymous: false,
      role: user.role,
      language: user.language,
      userId: user.publicId,
      method: 'email',
      pinEnabled: Boolean(user.pinHash),
      locked: false
    });
  })
);

/** Keep my history without email: creates a random private key and protects it with a PIN. */
authRouter.post(
  '/key',
  validateBody(createKeySchema),
  asyncHandler(async (req, res) => {
    if (req.userId) throw new ApiError(409, 'You are already signed in.', 'already_registered');
    const { pin, language = 'en' } = req.body as z.infer<typeof createKeySchema>;
    assertStrongPin(pin);

    const { privateKey, keyHash } = await createUniqueKey();
    // Reuse the anonymous id so everything written so far stays with the new key.
    const publicId = req.ownerId || randomId();
    await User.create({ publicId, keyHash, pinHash: await bcrypt.hash(pin, 12), role: 'user', language });

    signedIn(res, { publicId, role: 'user' }, true);
    // The key is returned once and never stored, so it cannot be shown again later.
    res.status(201).json({
      anonymous: false,
      role: 'user',
      language,
      userId: publicId,
      method: 'key',
      pinEnabled: true,
      locked: false,
      privateKey
    });
  })
);

/** Opens the same history on another device (or after clearing the browser) with key + PIN. */
authRouter.post(
  '/key/restore',
  restoreLimiter,
  validateBody(restoreSchema),
  asyncHandler(async (req, res) => {
    const { privateKey, pin } = req.body as z.infer<typeof restoreSchema>;
    const normalized = normalizePrivateKey(privateKey);
    const user = normalized
      ? await User.findOne({ keyHash: hashPrivateKey(normalized), deletedAt: null }).select(pinUserFields)
      : null;
    if (!user) {
      // Same work and same answer as a wrong PIN, so nobody can test which keys exist.
      await bcrypt.compare(pin, await dummyHash());
      throw new ApiError(401, 'That key and PIN do not match. Check both and try again.', 'invalid_key_or_pin');
    }
    try {
      await verifyPin(user, pin);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        throw new ApiError(401, 'That key and PIN do not match. Check both and try again.', 'invalid_key_or_pin');
      }
      throw error;
    }

    // Anything written as a guest on this device joins the restored history.
    if (!req.userId && req.ownerId && req.ownerId !== user.publicId) {
      await migrateOwnerData(req.ownerId, user.publicId);
    }
    signedIn(res, user, true);
    res.json({
      anonymous: false,
      role: user.role,
      language: user.language,
      userId: user.publicId,
      method: 'key',
      pinEnabled: true,
      locked: false
    });
  })
);

/** Same device, locked after a pause or with "Lock now": the PIN opens it again. */
authRouter.post(
  '/unlock',
  validateBody(pinOnlySchema),
  asyncHandler(async (req, res) => {
    const userId = requireSignedIn(req);
    const user = await User.findOne({ publicId: userId, deletedAt: null }).select(pinUserFields);
    if (!user?.pinHash) throw new ApiError(400, 'This account has no PIN.', 'no_pin');
    await verifyPin(user, (req.body as z.infer<typeof pinOnlySchema>).pin);
    grantUnlock(res, user.publicId);
    res.json({ ok: true, idleMinutes: UNLOCK_IDLE_MINUTES });
  })
);

authRouter.post('/lock', (_req, res) => {
  clearUnlock(res);
  res.json({ ok: true });
});

/** Set a PIN (email accounts may add one) or change it (needs the current PIN). */
authRouter.post(
  '/pin',
  validateBody(changePinSchema),
  asyncHandler(async (req, res) => {
    const userId = requireSignedIn(req);
    const { currentPin, newPin } = req.body as z.infer<typeof changePinSchema>;
    const user = await User.findOne({ publicId: userId, deletedAt: null }).select(pinUserFields);
    if (!user) throw new ApiError(401, 'Please sign in first.', 'not_signed_in');
    if (user.pinHash) {
      if (!req.unlocked) throw new ApiError(423, 'Enter your PIN to open your space.', 'pin_locked');
      if (!currentPin) throw new ApiError(400, 'Enter your current PIN.', 'current_pin_required');
      await verifyPin(user, currentPin);
    }
    assertStrongPin(newPin);
    await User.updateOne({ publicId: userId }, { $set: { pinHash: await bcrypt.hash(newPin, 12), pinFailures: 0, pinLockedUntil: null } });
    grantUnlock(res, userId);
    res.json({ ok: true });
  })
);

/** Lost the key but still signed in here: make a new one (the old one stops working). */
authRouter.post(
  '/key/rotate',
  validateBody(pinOnlySchema),
  asyncHandler(async (req, res) => {
    const userId = requireSignedIn(req);
    const user = await User.findOne({ publicId: userId, deletedAt: null }).select(pinUserFields);
    if (!user?.pinHash) throw new ApiError(400, 'Set a PIN first.', 'no_pin');
    if (!req.unlocked) throw new ApiError(423, 'Enter your PIN to open your space.', 'pin_locked');
    await verifyPin(user, (req.body as z.infer<typeof pinOnlySchema>).pin);
    const { privateKey, keyHash } = await createUniqueKey();
    await User.updateOne({ publicId: userId }, { $set: { keyHash } });
    res.json({ privateKey });
  })
);

authRouter.post('/logout', (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});
