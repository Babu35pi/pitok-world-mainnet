import { PITOK_PRO_PRICE_LABEL } from "../lib/pitok-pro";

const PRO_FEATURES = ["HD uploads", "No watermark", "Verified creator badge"];

type ProCardProps = { isPro: boolean; proUntil: string | null; busy: boolean; onGoPro: () => void };

export function ProCard({ isPro, proUntil, busy, onGoPro }: ProCardProps) {
  const label = isPro ? "Active" : busy ? "Waiting for Pi wallet…" : "Get 30 days of Pro";
  return (
    <section className="panel pro-card" aria-labelledby="pro-heading">
      <p className="eyebrow">MEMBERSHIP</p>
      <div className="panel-heading"><h2 id="pro-heading">PiTok Pro</h2>{isPro && <span className="pro-badge">ACTIVE</span>}</div>
      <p className="pro-price">{PITOK_PRO_PRICE_LABEL}</p>
      <ul>{PRO_FEATURES.map((feature) => <li key={feature}>{feature}</li>)}</ul>
      <button type="button" className="button" onClick={onGoPro} disabled={busy || isPro}>{label}</button>
      <p className="pro-expiry">{isPro && proUntil ? `Active until ${new Date(proUntil).toLocaleDateString()}.` : "One-time payment. Renew manually; no automatic charges."}</p>
    </section>
  );
}
