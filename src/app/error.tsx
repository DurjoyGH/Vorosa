"use client";

import { ExternalLink } from "@/components/external-link";
import { Message } from "@/components/message";
import { SOURCE_NAME, SOURCE_URL } from "@/lib/site";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="shell pt-12">
      <Message
        as="h1"
        title="তথ্য আনা যাচ্ছে না"
        actions={
          <>
            <button type="button" onClick={() => { reset(); window.location.reload(); }} className="btn-primary">আবার চেষ্টা করুন</button>
            <ExternalLink href={SOURCE_URL} className="btn-quiet">{SOURCE_NAME}</ExternalLink>
          </>
        }
      >
        আমাদের তথ্যভান্ডারের সঙ্গে সংযোগ হয়নি। কিছুক্ষণ পর আবার চেষ্টা করুন, অথবা মূল উৎসে বিজ্ঞপ্তি দেখুন।
      </Message>
    </div>
  );
}
