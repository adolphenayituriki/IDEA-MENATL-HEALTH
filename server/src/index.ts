import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './db.js';
import { env } from './config/env.js';
import { mailConfigured, siteBase, siteLooksLikeApi } from './services/mailService.js';

async function main(): Promise<void> {
  await connectDatabase();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`Nzigira Wellness TrustPoint API listening on http://localhost:${env.PORT}`);
    if (mailConfigured() && siteLooksLikeApi()) {
      console.warn(
        `Email links would open the API (${siteBase()}), not the website. Set PUBLIC_SITE_URL to the public site address.`
      );
    }
  });

  const shutdown = async (signal: string) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error) => {
  console.error('Failed to start server', error);
  process.exit(1);
});
