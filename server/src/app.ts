import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env, isProduction } from './config/env.js';
import { attachIdentity, requireUnlocked } from './middleware/auth.js';
import { trackTemporaryNames } from './services/groupIdentity.js';
import { connectingIp } from './middleware/clientIp.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { requestContext } from './middleware/validation.js';
import { authRouter } from './routes/auth.js';
import { chatRouter } from './routes/chat.js';
import { journalRouter } from './routes/journal.js';
import { moodRouter } from './routes/mood.js';
import { communityRouter } from './routes/communities.js';
import { counselingRouter } from './routes/counseling.js';
import { crisisRouter } from './routes/crisis.js';
import { privacyRouter } from './routes/privacy.js';
import { moderationRouter } from './routes/moderation.js';
import { researchRouter } from './routes/research.js';
import { careerRouter } from './routes/career.js';
import { feedbackRouter } from './routes/feedback.js';
import { adminRouter, staffRouter } from './routes/staff.js';
import { adminManageRouter } from './routes/adminManage.js';
import { reportsRouter } from './routes/reports.js';
import { speechRouter } from './routes/speech.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(requestContext);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false
    })
  );
  app.use(
    cors({
      origin: env.CLIENT_URL.split(',').map((origin) => origin.trim()),
      credentials: true
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  const limiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.RATE_LIMIT_MAX,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message: 'Too many requests. Please slow down and try again.', code: 'rate_limited' }
  });
  // Backstop keyed on the unforgeable connecting address (see connectingIp).
  const edgeLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.EDGE_RATE_LIMIT_MAX,
    keyGenerator: (req) => `edge:${connectingIp(req)}`,
    standardHeaders: false,
    legacyHeaders: false,
    message: { message: 'Too many requests. Please slow down and try again.', code: 'rate_limited' }
  });
  app.use('/api', edgeLimiter);
  app.use('/api', limiter);
  app.use('/api', attachIdentity);
  // Group names on unsaved sessions end after a pause in use (see groupIdentity.ts).
  app.use('/api', trackTemporaryNames);
  // Everything personal needs the PIN on a locked device. Sign-in and crisis help always stay open.
  app.use('/api', (req, res, next) => {
    if (req.path === '/health' || req.path.startsWith('/auth/') || req.path.startsWith('/crisis')) return next();
    return requireUnlocked(req, res, next);
  });

  app.get('/api/health', (_req, res) => {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    res.json({
      status: 'ok',
      service: 'urumuri-api',
      database: states[mongoose.connection.readyState] || 'unknown',
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api/journal', journalRouter);
  app.use('/api/mood', moodRouter);
  app.use('/api/communities', communityRouter);
  app.use('/api/counseling', counselingRouter);
  app.use('/api/crisis', crisisRouter);
  app.use('/api/privacy', privacyRouter);
  app.use('/api/moderation', moderationRouter);
  app.use('/api/research', researchRouter);
  app.use('/api/career', careerRouter);
  app.use('/api/feedback', feedbackRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/admin', adminManageRouter);
  app.use('/api/admin', reportsRouter);
  app.use('/api/speech', speechRouter);
  app.use('/api/staff', staffRouter);

  if (isProduction) {
    const clientDist = path.resolve(__dirname, '../../client/dist');
    if (fs.existsSync(clientDist)) {
      app.use('/assets', express.static(path.join(clientDist, 'assets'), { maxAge: '1y', immutable: true }));
      app.use(express.static(clientDist, { maxAge: '1h', index: false, redirect: false }));
      // Each page has its own pre-built HTML for search engines ("/mood" -> mood.html, "/rw/mood" -> rw/mood.html).
      app.get('*', (req, res) => {
        const clean = req.path.replace(/\/+$/, '') || '/';
        const file = clean === '/' ? 'index.html' : `${clean.slice(1)}.html`;
        const candidate = path.join(clientDist, file);
        if (!file.includes('..') && candidate.startsWith(clientDist) && fs.existsSync(candidate)) {
          return res.sendFile(candidate);
        }
        const shell = clean === '/rw' || clean.startsWith('/rw/') ? 'rw/_app.html' : '_app.html';
        return res.sendFile(path.join(clientDist, shell));
      });
    }
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
