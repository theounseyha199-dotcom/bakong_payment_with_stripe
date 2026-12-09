"use client";
import { Button } from "@/components/ui/button";

export function PrintReceipt() {
  return <Button type="button" variant="outline" onClick={() => window.print()}>បោះពុម្ពបង្កាន់ដៃ</Button>;
}
