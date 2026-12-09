"use client";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/notice";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <><Notice>មិនអាចផ្ទុកទំព័របាន។ សូមសាកល្បងម្ដងទៀត។</Notice><Button onClick={reset}>សាកល្បងម្ដងទៀត</Button></>;
}
