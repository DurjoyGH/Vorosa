import { MongoClient, type Db } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_PER_HOUR, MAX_PER_SENDER, saveMessage } from "@/lib/contact/store";
import { collections, ensureIndexes } from "@/lib/db/collections";

let server: MongoMemoryServer, client: MongoClient, db: Db;
const NOW = new Date("2026-12-31T06:10:00Z");
const message = { name: "রহিমা", replyTo: "01712345678", topic: "suggestion" as const, message: "একটি পরামর্শ দিতে চাই।" };

beforeAll(async () => {
  vi.stubEnv("CRON_SECRET", "test-secret-for-hashing");
  server = await MongoMemoryServer.create();
  client = await MongoClient.connect(server.getUri());
  db = client.db("contact");
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await client?.close();
  await server?.stop();
});
beforeEach(async () => {
  await db.dropDatabase();
  await ensureIndexes(db);
});

describe("contact messages", () => {
  it("stores the message without the sender's address", async () => {
    expect(await saveMessage(db, message, "203.0.113.7", NOW)).toBe("saved");
    const { messages, limits } = collections(db);
    expect(await messages.find({}, { projection: { _id: 0 } }).toArray()).toEqual([{ ...message, createdAt: NOW }]);
    expect(JSON.stringify([await messages.find().toArray(), await limits.find().toArray()])).not.toContain("203.0.113.7");
  });

  it("limits one sender per hour, also when messages arrive together, but not others", async () => {
    const results = await Promise.all(Array.from({ length: MAX_PER_SENDER + 3 }, () => saveMessage(db, message, "203.0.113.7", NOW)));
    expect(results.filter((r) => r === "saved")).toHaveLength(MAX_PER_SENDER);
    expect(await collections(db).messages.countDocuments()).toBe(MAX_PER_SENDER);
    expect(await saveMessage(db, message, "203.0.113.8", NOW)).toBe("saved");
    expect(await saveMessage(db, message, "203.0.113.7", new Date(NOW.getTime() + 3_600_000))).toBe("saved");
  });

  it("limits all senders together, so the database cannot be flooded from many addresses", async () => {
    for (let i = 0; i < MAX_PER_HOUR; i++) await saveMessage(db, message, `198.51.100.${i}`, NOW);
    expect(await saveMessage(db, message, "203.0.113.9", NOW)).toBe("limited");
    expect(await collections(db).messages.countDocuments()).toBe(MAX_PER_HOUR);
  });

  it("deletes messages after a year and sender counters after their hour", async () => {
    const { messages, limits } = collections(db);
    expect((await messages.indexes()).find((i) => i.key.createdAt)?.expireAfterSeconds).toBe(365 * 86_400);
    expect((await limits.indexes()).find((i) => i.key.expiresAt)?.expireAfterSeconds).toBe(0);
    await saveMessage(db, message, "203.0.113.7", NOW);
    for (const l of await limits.find().toArray()) expect(l.expiresAt).toEqual(new Date("2026-12-31T07:00:00Z"));
  });
});
