"use server";

import { headers } from "next/headers";
import { EMPTY_STATE, TRAP_FIELD, type ContactState } from "@/lib/contact/fields";
import { readContactForm, readValues } from "@/lib/contact/schema";
import { saveMessage } from "@/lib/contact/store";
import { getDb } from "@/lib/db/client";
import { redact } from "@/lib/errors";

/** The last entry is the one added by the server or proxy in front; earlier ones can be made up by the sender. */
async function senderAddress(): Promise<string> {
  return (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}

export async function sendMessage(_previous: ContactState, data: FormData): Promise<ContactState> {
  const result = readContactForm(data);
  if (!result.ok) return { status: "invalid", errors: result.errors, values: result.values };
  const values = readValues(data);
  if (data.get(TRAP_FIELD)) return { status: "failed", errors: {}, values };
  try {
    const saved = await saveMessage(await getDb(), result.message, await senderAddress());
    return saved === "saved" ? { ...EMPTY_STATE, status: "sent" } : { status: "limited", errors: {}, values };
  } catch (error) {
    console.error("[contact]", redact(error));
    return { status: "failed", errors: {}, values };
  }
}
