import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './config/env.js';

const DEFAULT_DB_NAME = 'urumuri';
const PUBLIC_DNS = ['1.1.1.1', '8.8.8.8'];

/** True when the connection string names no database (e.g. ...mongodb.net/?retryWrites=true). */
function hasDatabaseName(uri: string): boolean {
  const afterHosts = uri.replace(/^mongodb(\+srv)?:\/\/[^/]*/, '');
  const name = afterHosts.replace(/^\//, '').split('?')[0];
  return name.length > 0;
}

/**
 * Atlas "mongodb+srv://" addresses need a DNS SRV lookup. Some machines point Node at a local
 * resolver (127.0.0.1, from a VPN or DNS proxy) that refuses SRV queries, even though the
 * browser and Windows resolve fine. If the lookup fails, retry through public DNS.
 */
async function ensureSrvResolves(uri: string): Promise<void> {
  if (!uri.startsWith('mongodb+srv://')) return;
  const host = uri.replace(/^mongodb\+srv:\/\/([^@/]*@)?/, '').split(/[/?]/)[0];
  const record = `_mongodb._tcp.${host}`;
  if (env.MONGODB_DNS_SERVERS) {
    dns.setServers(env.MONGODB_DNS_SERVERS.split(',').map((server) => server.trim()).filter(Boolean));
    return;
  }
  try {
    await dns.promises.resolveSrv(record);
  } catch {
    dns.setServers(PUBLIC_DNS);
    console.warn(`Local DNS could not resolve the MongoDB address; using public DNS (${PUBLIC_DNS.join(', ')}).`);
  }
}

export async function connectDatabase(): Promise<void> {
  mongoose.set('strictQuery', true);
  await ensureSrvResolves(env.MONGODB_URI);
  await mongoose.connect(env.MONGODB_URI, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10_000,
    // Without a name in the address MongoDB would silently use "test".
    ...(hasDatabaseName(env.MONGODB_URI) ? {} : { dbName: DEFAULT_DB_NAME })
  });
  console.log(`MongoDB connected: ${mongoose.connection.host} (database: ${mongoose.connection.name})`);
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
