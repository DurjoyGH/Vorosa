import { ObjectId } from "mongodb";
import { TOPICS } from "@/lib/contact/fields";
import { closeClient, getDb } from "@/lib/db/client";
import { collections } from "@/lib/db/collections";
import { redact } from "@/lib/errors";

const SHOWN = 50;
const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" });

/** Prints the newest contact messages, or deletes one: `npm run messages -- --delete <id>`. */
async function main() {
  const { messages } = collections(await getDb());
  const [option, id] = process.argv.slice(2);
  if (option !== undefined) {
    if (option !== "--delete" || !id || !ObjectId.isValid(id)) throw new Error("Usage: npm run messages [-- --delete <id>]");
    const { deletedCount } = await messages.deleteOne({ _id: new ObjectId(id) });
    console.log(deletedCount ? `Deleted ${id}` : `No message has the id ${id}`);
    return;
  }
  const [total, newest] = await Promise.all([messages.countDocuments(), messages.find().sort({ createdAt: -1 }).limit(SHOWN).toArray()]);
  for (const m of newest.reverse()) console.log(`── ${time.format(m.createdAt)}  ${TOPICS[m.topic]}\n   ${m.name} <${m.replyTo}>  id ${m._id}\n\n${m.message}\n`);
  console.log(`${total} message(s)${total > SHOWN ? `, the newest ${SHOWN} shown` : ""}`);
}

main()
  .catch((error) => {
    console.error(redact(error));
    process.exitCode = 1;
  })
  .finally(closeClient);
