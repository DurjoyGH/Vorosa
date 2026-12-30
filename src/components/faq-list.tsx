import { Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SITE_NAME } from "@/lib/site";

const inline = "font-medium text-brand underline underline-offset-4";

/** The most common ones first: the landing page shows only the beginning of the list. */
const QUESTIONS: [question: string, answer: ReactNode][] = [
  ["এইচএসসি যোগ্যতা দিয়ে কি সরকারি চাকরিতে আবেদন করা যায়?", <>হ্যাঁ। এই সাইটের সব চাকরিতেই সর্বোচ্চ এইচএসসি যোগ্যতা চাওয়া হয়েছে। কিছু পদে এসএসসি বা জেএসসি পাশেই চলে। <Link href="/jobs?education=ssc" className={inline}>এসএসসি যোগ্যতার চাকরি</Link> আলাদা করেও দেখা যায়। বয়স, জেলা বা কম্পিউটার দক্ষতার মতো বাড়তি শর্ত থাকতে পারে, সেগুলো মূল বিজ্ঞপ্তিতে মিলিয়ে নিন।</>],
  ["আবেদন ফি কত, আর কীভাবে দেব?", <>ফি প্রতিটি বিজ্ঞপ্তি ও পদের জন্য আলাদা। নিশ্চিত হওয়া গেলে চাকরির পাতার আবেদন গাইডে ফির পরিমাণ ও জমার নিয়ম দেখানো হয়, না হলে মূল বিজ্ঞপ্তি দেখতে বলা হয়। {SITE_NAME} নিজে কোনো টাকা নেয় না।</>],
  ["কোন কোন কাগজপত্র লাগবে?", <>অনলাইন ফরমে সাধারণত ছবি ও স্বাক্ষরের স্ক্যান কপি দিতে হয়। সনদ, পরিচয়পত্র ও সত্যায়িত কপি বেশির ভাগ ক্ষেত্রে পরে, মৌখিক পরীক্ষার সময় লাগে। কোন কাগজ কখন লাগবে, তা প্রতিটি চাকরির গাইডে আলাদা করে লেখা আছে।</>],
  ["টেলিটকের মাধ্যমে আবেদন কীভাবে হয়?", <>অনেক প্রতিষ্ঠান টেলিটকের তৈরি ওয়েবসাইটে ফরম নেয়, তবে সবাই নয়। সেখানে ফরম জমা দিলে একটি User ID পাওয়া যায়, তারপর টেলিটক প্রি-পেইড নম্বর থেকে SMS করে ফি দিতে হয়। SMS কোড প্রতিষ্ঠানভেদে আলাদা, তাই অন্য বিজ্ঞপ্তির কোড ব্যবহার করবেন না।</>],
  ["ফরম Submit করলেই কি আবেদন শেষ?", <>সাধারণত না। বিজ্ঞপ্তিতে ফি চাওয়া হলে সময়ের মধ্যে ফি জমা না দেওয়া পর্যন্ত আবেদন সম্পূর্ণ হয় না। ফি জমার নিশ্চিতকরণ SMS না পাওয়া পর্যন্ত অপেক্ষা করুন।</>],
  [`${SITE_NAME} থেকে কি সরাসরি আবেদন করা যায়?`, <>না। আবেদন করতে হয় প্রতিষ্ঠানের নিজস্ব ওয়েবসাইটে, যার লিংক চাকরির পাতায় থাকে। {SITE_NAME} সরকারি ওয়েবসাইটও নয়। এখানে চাকরি খুঁজে নিয়ম বুঝে নিতে পারবেন।</>],
  ["এখানকার তথ্য কতটা নির্ভরযোগ্য?", <>তথ্য স্বয়ংক্রিয়ভাবে মূল বিজ্ঞপ্তি থেকে পড়া হয়, এবং যা নিশ্চিত হওয়া যায় না সেখানে “যাচাই করা যায়নি” লেখা থাকে। তবু ভুল হতে পারে, তাই আবেদনের আগে মূল বিজ্ঞপ্তি দেখুন। ভুল পেলে <Link href="/contact" className={inline}>আমাদের জানান</Link>।</>],
  ["Scan-derived লেখার মানে কী?", <>অনেক বিজ্ঞপ্তি কাগজ স্ক্যান করে প্রকাশ করা হয়। সেগুলোর লেখা কম্পিউটার ছবি থেকে পড়ে নেয় (OCR)। এভাবে পাওয়া তথ্যে <span lang="en">Scan-derived</span> লেখা থাকে, যাতে আপনি মূল বিজ্ঞপ্তির সঙ্গে মিলিয়ে নিতে পারেন।</>],
];

export function FaqList({ limit, twoColumns, headingLevel: Heading = "h3" }: { limit?: number; twoColumns?: boolean; headingLevel?: "h2" | "h3" }) {
  return (
    <div className={`grid items-start gap-2.5 ${twoColumns ? "lg:grid-cols-2 lg:gap-4" : ""}`}>
      {QUESTIONS.slice(0, limit).map(([question, answer]) => (
        <details key={question} className="group rounded-xl border border-line bg-card open:border-brand">
          <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 px-4 py-2.5 hover:text-brand [&::-webkit-details-marker]:hidden">
            <Heading className="font-semibold">{question}</Heading>
            <Plus className="size-5 shrink-0 text-brand transition-transform duration-200 group-open:rotate-45" aria-hidden="true" />
          </summary>
          <p className="px-4 pb-4">{answer}</p>
        </details>
      ))}
    </div>
  );
}
