export function Notice({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="my-4 rounded-xl border border-current bg-alert p-3 text-base text-danger">{children}</p>;
}
