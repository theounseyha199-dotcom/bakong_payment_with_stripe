import { LiquidCheckout } from "@/components/ui/liquid-glass-checkout"

export default function Demo() {
  return (
    <div
      lang="en"
      style={{
        minHeight: "min(720px, 80vh)",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 32,
        padding: "48px 16px",
        boxSizing: "border-box",
        overflowX: "hidden",
        background: "#DCEBF5",
        color: "#0B132B",
        borderRadius: 24,
      }}
    >
      <div className="text-center">
        <h1 className="text-2xl font-bold">Liquid Glass Checkout</h1>
        <p className="text-sm">Simulated checkout. Use test card details only.</p>
      </div>
      <LiquidCheckout amount={42} currency="EUR" merchant="Nimbus Store" tone="light" note="Demo checkout · no real payment" />
      <span
        style={{
          font: "500 12px/1 ui-sans-serif, -apple-system, 'Segoe UI', system-ui, sans-serif",
          color: "rgba(11,19,43,.5)",
        }}
      >
        Nimbus UI · by{" "}
        <a href="https://guglielmogiannattasio.it" target="_blank" rel="noopener noreferrer" style={{ color: "rgba(11,19,43,.7)" }}>
          guglielmogiannattasio.it
        </a>
      </span>
    </div>
  )
}
