import { createHmac, randomBytes } from "node:crypto";
import { ObjectId, type Db } from "mongodb";
import type { ContactMessage } from "@/lib/contact/schema";
import { collections } from "@/lib/db/collections";

export interface ContactMessageDoc extends ContactMessage {
  _id: ObjectId;
  createdAt: Date;
}

/** Counts messages within one clock hour; deleted when the hour is over. */
export interface ContactLimitDoc {
  _id: string;
  count: number;
  expiresAt: Date;
}

/** Many mobile users in Bangladesh share one address, so this must not be too strict. */
export const MAX_PER_SENDER = 8;
/** All senders together: keeps a flood from many addresses from filling the database. */
export const MAX_PER_HOUR = 100;
const HOUR_MS = 3_600_000;

const fallbackKey = randomBytes(32);
/** One-way and keyed, so that the address cannot be worked out from the stored counter. */
const hashAddress = (address: string) => createHmac("sha256", process.env.CRON_SECRET || fallbackKey).update(`contact:${address}`).digest("hex").slice(0, 32);

export async function saveMessage(db: Db, message: ContactMessage, address: string, now = new Date()): Promise<"saved" | "limited"> {
  const { messages, limits } = collections(db);
  const hour = Math.floor(now.getTime() / HOUR_MS);
  const take = async (who: string, max: number) => {
    const counter = await limits.findOneAndUpdate(
      { _id: `${hour}:${who}` },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((hour + 1) * HOUR_MS) } },
      { upsert: true, returnDocument: "after" },
    );
    return counter !== null && counter.count <= max;
  };
  // The shared counter comes second, so one blocked sender cannot use it up for everybody.
  if (!(await take(hashAddress(address), MAX_PER_SENDER)) || !(await take("all", MAX_PER_HOUR))) return "limited";
  await messages.insertOne({ _id: new ObjectId(), ...message, createdAt: now });
  return "saved";
}
