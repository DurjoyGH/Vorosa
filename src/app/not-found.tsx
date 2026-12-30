import type { Metadata } from "next";
import Link from "next/link";
import { Message } from "@/components/message";

export const metadata: Metadata = { title: "পাতাটি পাওয়া যায়নি" };

export default function NotFound() {
  return (
    <div className="shell pt-12">
      <Message
        as="h1"
        title="পাতাটি পাওয়া যায়নি"
        actions={
          <>
            <Link href="/jobs" className="btn-primary">চলমান চাকরি দেখুন</Link>
            <Link href="/" className="btn-quiet">প্রথম পাতা</Link>
          </>
        }
      >
        লিংকটি ভুল হতে পারে, অথবা চাকরিটি আর তালিকায় নেই।
      </Message>
    </div>
  );
}
