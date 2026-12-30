import { describe, expect, it } from "vitest";
import { readContactForm } from "@/lib/contact/schema";

const form = (over: Record<string, string> = {}) => {
  const data = new FormData();
  for (const [k, v] of Object.entries({ name: "রহিমা খাতুন", replyTo: "rahima@example.com", topic: "wrong_info", message: "এই পদের শেষ তারিখ ভুল দেখানো হচ্ছে।", ...over })) data.set(k, v);
  return data;
};

describe("contact form", () => {
  it("accepts a complete message", () => {
    expect(readContactForm(form())).toMatchObject({ ok: true, message: { name: "রহিমা খাতুন", replyTo: "rahima@example.com", topic: "wrong_info" } });
  });

  it.each([["01712-345678", "01712345678"], ["+880 1712 345678", "+8801712345678"], ["০১৭১২৩৪৫৬৭৮", "01712345678"], ["8801712345678", "8801712345678"]])("accepts the mobile number %s", (typed, stored) => {
    expect(readContactForm(form({ replyTo: typed }))).toMatchObject({ ok: true, message: { replyTo: stored } });
  });

  it.each([
    ["name", " "], ["name", "ক".repeat(81)], ["replyTo", ""], ["replyTo", "rahima@"], ["replyTo", "0171234"], ["replyTo", "01212345678"],
    ["topic", ""], ["topic", "other-topic"], ["message", "ছোট"], ["message", "ক".repeat(2001)],
  ])("explains a wrong %s (%j) and keeps what was typed", (field, value) => {
    const result = readContactForm(form({ [field]: value }));
    if (result.ok) throw new Error("accepted");
    expect(Object.keys(result.errors)).toEqual([field]);
    expect(result.errors[field as "name"]).toMatch(/[\u0980-\u09ff]/);
    expect(result.values.name).toBe(field === "name" ? value : "রহিমা খাতুন");
  });

  it("treats missing and file fields as empty instead of failing", () => {
    const data = new FormData();
    data.set("name", new File(["x"], "x.txt"));
    const result = readContactForm(data);
    expect(result.ok ? [] : Object.keys(result.errors).sort()).toEqual(["message", "name", "replyTo", "topic"]);
  });

  it("removes control and text-direction characters but keeps Bengali joiners and line breaks", () => {
    const result = readContactForm(form({ name: "র\u001b[31mহিম\u202e", message: "প্রথম লাইন\r\nর\u200d্যাব দ্বিতীয় লাইন\u0007" }));
    expect(result).toMatchObject({ ok: true, message: { name: "র[31mহিম", message: "প্রথম লাইন\nর\u200d্যাব দ্বিতীয় লাইন" } });
  });
});
