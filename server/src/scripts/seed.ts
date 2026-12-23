import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../db.js';
import { env, isProduction } from '../config/env.js';
import { CrisisContact } from '../models/CrisisContact.js';
import { Community } from '../models/Community.js';
import { User } from '../models/User.js';
import { Counselor } from '../models/Counselor.js';
import { Post } from '../models/Post.js';
import { SeedMarker } from '../models/SeedMarker.js';
import { crisisContactsSeed, communitiesSeed, communitiesAddedLater } from '../data/seedData.js';
import { hashEmail, encrypt, randomId } from '../utils/crypto.js';
import { ensureAdmin } from '../services/adminAccount.js';

async function seed(): Promise<void> {
  await connectDatabase();

  // The starter crisis contacts and groups go only into an empty collection. After that the admin
  // manages them from the Admin page, and this seed runs on every start: it must not undo their
  // edits, show again what they hid, or bring back what they deleted.
  if ((await CrisisContact.estimatedDocumentCount()) === 0) {
    await CrisisContact.insertMany(crisisContactsSeed.map((contact) => ({ ...contact, active: true })));
  }

  if ((await Community.estimatedDocumentCount()) === 0) {
    await Community.insertMany(communitiesSeed.map((community) => ({ ...community, isActive: true })));
  }

  // Groups added after launch reach existing databases once. The marker means a group the admin
  // later hides or deletes is never brought back.
  for (const { slug, after } of communitiesAddedLater) {
    const key = `community:${slug}`;
    if (await SeedMarker.exists({ key })) continue;
    const group = communitiesSeed.find((community) => community.slug === slug);
    if (group) {
      await Community.updateOne({ slug }, { $setOnInsert: { ...group, isActive: true } }, { upsert: true });
      const anchor = after ? await Community.findOne({ slug: after }).select('createdAt').lean() : null;
      if (anchor?.createdAt) {
        // createdAt is read-only in Mongoose, so set it with the driver: 1 ms after the anchor group.
        await Community.collection.updateOne({ slug }, { $set: { createdAt: new Date(anchor.createdAt.getTime() + 1) } });
      }
    }
    await SeedMarker.create({ key });
  }

  // The first administrator, from the private ADMIN_EMAIL / ADMIN_PASSWORD host settings.
  await ensureAdmin(env.ADMIN_EMAIL, env.ADMIN_PASSWORD);

  const emailHash = hashEmail(env.SEED_COUNSELLOR_EMAIL);
  let counsellorUser = await User.findOne({ emailHash, deletedAt: null }).select('+emailCiphertext');
  if (counsellorUser && !counsellorUser.emailCiphertext) {
    counsellorUser.emailCiphertext = encrypt(env.SEED_COUNSELLOR_EMAIL);
    await counsellorUser.save();
  }
  if (!counsellorUser && isProduction) {
    // The demo counsellor ("Florence M.") is for local testing only. Live counsellors are
    // invited by the admin from the Admin page, so no invented person is shown to users.
  } else if (!counsellorUser) {
    counsellorUser = await User.create({
      publicId: randomId(),
      emailHash,
      emailCiphertext: encrypt(env.SEED_COUNSELLOR_EMAIL),
      passwordHash: await bcrypt.hash(env.SEED_COUNSELLOR_PASSWORD, 12),
      role: 'counsellor',
      language: 'en'
    });
  }

  const existingCounselor = counsellorUser ? await Counselor.findOne({ userId: counsellorUser._id }) : true;
  if (counsellorUser && !existingCounselor) {
    await Counselor.create({
      userId: counsellorUser._id,
      displayName: 'Florence M.',
      title: 'Licensed counsellor',
      bio: {
        en: 'A warm, practical counsellor who supports young adults with stress, grief, relationships, and finding next steps.',
        rw: 'Umujyanama ufite urugwiro kandi ufasha urubyiruko mu munaniro, agahinda, imibanire no gushaka intambwe zikurikira.'
      },
      languages: ['en', 'rw'],
      specialties: ['Stress', 'Grief', 'Relationships', 'Young adults'],
      verified: true,
      acceptingRequests: true,
      responseTimeHours: 48
    });
  }

  const supportCommunity = await Community.findOne({ slug: 'hope-and-recovery' });
  if (supportCommunity && (await Post.countDocuments({ ownerId: 'seed-community' })) === 0) {
    const samplePosts = [
      {
        alias: 'Nzigira Team',
        content: {
          en: 'Welcome. This is a moderated space. You can share a small step, ask for support, or simply read. If you are in danger, please use the crisis button.',
          rw: 'Murakaza neza. Aha ni ahantu hagenzurwa. Ushobora gusangiza intambwe nto, gusaba inkunga, cyangwa gusoma gusa. Niba uri mu kaga, koresha buto y’ubufasha bwihutirwa.'
        }
      },
      {
        alias: 'Gentle Hill',
        content: {
          en: 'I started writing one sentence in the journal every night. It does not fix everything, but it helps me notice what I am carrying.',
          rw: 'Natangiye kwandika interuro imwe muri journal buri joro. Ntibikemura byose, ariko binfasha kumenya ibiremereye ndi kwitwaza.'
        }
      }
    ];

    for (const post of samplePosts) {
      await Post.create({
        communityId: supportCommunity._id,
        ownerId: 'seed-community',
        alias: post.alias,
        ciphertext: encrypt(post.content.en),
        status: 'published',
        risk: { level: 'low', score: 0.05 }
      });
    }
  }

  if (counsellorUser) console.log(`Counsellor login: ${env.SEED_COUNSELLOR_EMAIL}`);
  await finish();
}

async function finish(): Promise<void> {
  console.log('Seed complete');
  await disconnectDatabase();
}

seed().catch(async (error) => {
  console.error('Seed failed', error);
  await disconnectDatabase();
  process.exit(1);
});
