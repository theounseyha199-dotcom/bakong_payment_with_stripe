import DepotOrderButton from "@/components/ui/depot-order-button";

export default function DepotOrderButtonDemo() {
  return (
    <section lang="en" className="grid min-h-[min(38rem,75vh)] place-items-center rounded-3xl bg-muted px-4 py-10 dark:bg-[#100e0c]">
      <div className="grid w-full max-w-[400px] gap-5 rounded-3xl bg-[#fbf7f0] px-[22px] py-[34px] text-[#2c2723] shadow-lg">
        <div className="grid gap-1">
          <h1 className="text-2xl font-bold">Depot Order Button</h1>
          <p className="text-sm">Try the delivery animation with a simulated order.</p>
        </div>
        <DepotOrderButton label="Try demo order" doneLabel="Demo order complete" doneMessage="Demo order complete." />
      </div>
    </section>
  );
}
