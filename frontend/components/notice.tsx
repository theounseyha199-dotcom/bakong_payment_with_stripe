export function Notice({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="my-4 rounded-xl border border-[#dba692] bg-[#fff3ec] p-3 text-base text-[#732e22]">{children}</p>;
}
