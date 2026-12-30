"use client";

import { CircleCheck, Send, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { sendMessage } from "@/app/contact/actions";
import { Select } from "@/components/select";
import { EMPTY_STATE, FIELDS, MESSAGE_MAX, TOPICS, TRAP_FIELD, type ContactField } from "@/lib/contact/fields";

const PROBLEM = {
  invalid: "কিছু তথ্য ঠিক করতে হবে",
  limited: "অল্প সময়ে অনেক বার্তা এসেছে। এক ঘণ্টা পর আবার চেষ্টা করুন।",
  failed: "বার্তাটি পাঠানো যায়নি। আপনার লেখা নিচে আছে, একটু পর আবার চেষ্টা করুন।",
};

function FieldError({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className="mt-1.5 flex gap-1.5 text-[0.95rem] font-medium text-alert">
      <TriangleAlert className="mt-0.5 size-4.5 shrink-0" aria-hidden="true" />
      {text}
    </p>
  );
}

export function ContactForm() {
  const [state, action, pending] = useActionState(sendMessage, EMPTY_STATE);
  const outcome = useRef<HTMLDivElement>(null);
  const { errors, values } = state;

  useEffect(() => {
    if (state.status !== "idle") outcome.current?.focus();
  }, [state]);

  if (state.status === "sent") {
    return (
      <div ref={outcome} tabIndex={-1} role="status" className="rounded-xl border border-line bg-card px-5 py-10 text-center sm:px-10">
        <CircleCheck className="mx-auto size-12 text-brand" aria-hidden="true" />
        <h2 className="mt-3 text-2xl font-bold">আপনার বার্তা পেয়েছি</h2>
        <p className="mx-auto mt-2 max-w-md text-muted">ধন্যবাদ। উত্তর দেওয়ার প্রয়োজন হলে আপনার দেওয়া ইমেইল বা মোবাইল নম্বরে যোগাযোগ করা হবে।</p>
        <Link href="/jobs" className="btn-primary mt-6">
          চাকরি দেখুন
        </Link>
      </div>
    );
  }

  const field = (name: ContactField) => ({
    id: name,
    name,
    defaultValue: values[name],
    "aria-required": true,
    ...(errors[name] ? { "aria-invalid": true, "aria-describedby": `${name}-error` } : {}),
  });
  const wrong = FIELDS.filter((f) => errors[f]);

  return (
    <form action={action} noValidate className="space-y-5 rounded-xl border border-line bg-card p-5 sm:p-6">
      {state.status !== "idle" && (
        <div ref={outcome} tabIndex={-1} role="alert" className="rounded-lg bg-alert-soft p-4 text-alert">
          <p className="font-bold">{PROBLEM[state.status]}</p>
          {wrong.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {wrong.map((f) => (
                <li key={f}>
                  <a href={`#${f}`} className="inline-block py-1 underline underline-offset-4" onClick={(e) => { e.preventDefault(); document.getElementById(f)?.focus(); }}>
                    {errors[f]}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="block text-[0.95rem] font-medium">
            আপনার নাম
          </label>
          <input {...field("name")} type="text" autoComplete="name" className="field mt-1 aria-invalid:border-alert" />
          <FieldError id="name-error" text={errors.name} />
        </div>
        <div>
          <label htmlFor="replyTo" className="block text-[0.95rem] font-medium">
            ইমেইল বা মোবাইল নম্বর
          </label>
          <input {...field("replyTo")} type="text" autoComplete="email" autoCapitalize="none" spellCheck={false} className="field mt-1 aria-invalid:border-alert" />
          <FieldError id="replyTo-error" text={errors.replyTo} />
        </div>
      </div>
      <div>
        <Select id="topic" label="বিষয়" name="topic" value={values.topic} placeholder="বিষয় বেছে নিন" options={Object.entries(TOPICS)} errorId={errors.topic && "topic-error"} />
        <FieldError id="topic-error" text={errors.topic} />
      </div>
      <div>
        <label htmlFor="message" className="block text-[0.95rem] font-medium">
          আপনার বার্তা
        </label>
        <textarea {...field("message")} rows={6} maxLength={MESSAGE_MAX} className="field mt-1 h-auto min-h-36 resize-y py-2.5 aria-invalid:border-alert" />
        <FieldError id="message-error" text={errors.message} />
      </div>
      <div className="hidden" aria-hidden="true">
        <label>
          এই ঘরটি খালি রাখুন
          <input type="text" name={TRAP_FIELD} tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p className="text-[0.95rem] text-muted">
        আপনার তথ্য শুধু উত্তর দেওয়ার কাজে ব্যবহার করা হবে।{" "}
        <Link href="/privacy" className="font-medium text-brand underline underline-offset-4">
          গোপনীয়তা নীতি
        </Link>
      </p>
      <button type="submit" disabled={pending} className="btn-primary w-full disabled:opacity-70 sm:w-auto">
        <Send className="size-5" aria-hidden="true" />
        {pending ? "পাঠানো হচ্ছে…" : "বার্তা পাঠান"}
      </button>
    </form>
  );
}
