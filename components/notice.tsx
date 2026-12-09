import { CircleAlert } from "lucide-react";

export function Notice({ children }: { children: React.ReactNode }) {
  return <div role="alert" className="my-4 flex items-start gap-2 rounded-xl border border-[#dba692] bg-[#fff3ec] p-3 text-sm text-[#732e22]">
    <CircleAlert aria-hidden="true" className="mt-1 size-4 shrink-0" /><div className="min-w-0 wrap-anywhere">{children}</div>
  </div>;
}
