import { PITOK_PRO_PRICE, PITOK_PRO_TRIAL } from "../lib/pro-subscription";

const PRO_FEATURES = ["HD uploads", "No watermark on your videos", "Verified badge"];

type ProCardProps = {
  isPro: boolean;
  busy: boolean;
  onGoPro: () => void;
};

export function ProCard({ isPro, busy, onGoPro }: ProCardProps) {
  const buttonLabel = isPro ? "Pro active ✔" : busy ? "Waiting for Pi wallet..." : "Go Pro";

  return (
    <section
      aria-labelledby="pro-heading"
      style={{ marginTop: "24px", background: "#111", padding: "20px", borderRadius: "20px" }}
    >
      <h2 id="pro-heading" style={{ textAlign: "center", fontSize: "18px", fontWeight: 900 }}>
        Pitok Pro
      </h2>
      <p style={{ textAlign: "center", fontSize: "13px", opacity: 0.8, marginTop: "6px" }}>
        {PITOK_PRO_PRICE} · {PITOK_PRO_TRIAL}
      </p>
      <ul style={{ margin: "12px 0", paddingLeft: "20px", fontSize: "14px", lineHeight: 1.6 }}>
        {PRO_FEATURES.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onGoPro}
        disabled={busy || isPro}
        style={{
          width: "100%",
          padding: "14px",
          borderRadius: "30px",
          border: "none",
          background: "linear-gradient(90deg,#f9ff00,#a855f7)",
          fontWeight: 900,
          opacity: busy || isPro ? 0.6 : 1,
        }}
      >
        {buttonLabel}
      </button>
    </section>
  );
}
