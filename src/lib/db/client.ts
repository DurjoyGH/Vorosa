import { Resolver } from "node:dns/promises";
import { MongoClient, type Db } from "mongodb";
import { redact } from "@/lib/errors";

export const DB_NAME = "yourgoal";

export class DatabaseError extends Error {
  constructor(cause: unknown) {
    super(`Database unavailable: ${redact(cause)}`);
    this.name = "DatabaseError";
  }
}

/**
 * `mongodb+srv://` needs an SRV and a TXT lookup. Some networks silently drop
 * TXT queries, which makes the driver fail although the cluster is reachable.
 * TXT only carries default options, so in that case the host list is built from
 * the SRV record instead, with the same credentials and with TLS still enforced.
 */
export async function resolveMongoUri(uri: string, resolver: Pick<Resolver, "resolveSrv" | "resolveTxt"> = new Resolver({ timeout: 2500, tries: 1 })): Promise<string> {
  if (!uri.startsWith("mongodb+srv://")) return uri;
  const url = new URL(uri);
  try {
    await resolver.resolveTxt(url.hostname);
    return uri;
  } catch (error) {
    // ENODATA/ENOTFOUND are real answers; only a missing answer needs the fallback.
    if ((error as NodeJS.ErrnoException).code !== "ETIMEOUT") return uri;
  }
  const records = await resolver.resolveSrv(`_mongodb._tcp.${url.hostname}`);
  const parent = url.hostname.split(".").slice(1).join(".");
  const hosts = records.filter((r) => r.name.endsWith(`.${parent}`)).map((r) => `${r.name}:${r.port}`);
  if (hosts.length === 0) return uri;
  const params = new URLSearchParams(url.search);
  if (!params.has("tls")) params.set("tls", "true");
  if (!params.has("authSource")) params.set("authSource", "admin");
  const credentials = url.username ? `${url.username}:${url.password}@` : "";
  return `mongodb://${credentials}${hosts.join(",")}${url.pathname || "/"}?${params}`;
}

async function connect(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  const client = new MongoClient(await resolveMongoUri(uri), {
    maxPoolSize: 10,
    minPoolSize: 0,
    maxIdleTimeMS: 60_000,
    serverSelectionTimeoutMS: 8_000,
  });
  return client.connect();
}

/** One client per process; kept on globalThis so development reloads reuse it. */
const store = globalThis as typeof globalThis & { __yourgoalMongo?: Promise<MongoClient> };

export async function getClient(): Promise<MongoClient> {
  store.__yourgoalMongo ??= connect();
  try {
    return await store.__yourgoalMongo;
  } catch (error) {
    store.__yourgoalMongo = undefined; // Let the next request try again.
    throw new DatabaseError(error);
  }
}

export async function getDb(): Promise<Db> {
  return (await getClient()).db(DB_NAME);
}

export async function closeClient(): Promise<void> {
  const pending = store.__yourgoalMongo;
  store.__yourgoalMongo = undefined;
  await (await pending?.catch(() => undefined))?.close();
}
