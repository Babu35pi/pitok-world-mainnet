"use client";

import { useState } from "react";
import { payForPro, PaymentCancelledError } from "../lib/pi-client";
import { PITOK_PRO_PRICE_LABEL } from "../lib/pitok-pro";
import { restoreProStatus } from "../lib/pitok-data";
import { cardStyle, disabledStyle, headingStyle, mutedTextStyle, primaryButtonStyle, secondaryButtonStyle } from "../lib/pitok-styles";
import { usePitok } from "./pitok-provider";

const PRO_FEATURES = ["HD uploads", "No watermark on your videos", "Verified badge"];

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function PaywallScreen() {
  const { pro, setPro, requireSession, closePaywall, showToast } = usePitok();
  const [busyAction, setBusyAction] = useState<"pay" | "restore" | null>(null);

  const handlePay = async () => {
    setBusyAction("pay");
    try {
      const active = await requireSession();
      if (!active) return;
      const status = await payForPro(active.accessToken);
      setPro(status);
      showToast("Welcome to Pitok Pro");
    } catch (error) {
      if (error instanceof PaymentCancelledError) {
        showToast("Payment cancelled.");
      } else {
        showToast(`Payment failed: ${describeError(error)}`);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestore = async () => {
    setBusyAction("restore");
    try {
      const active = await requireSession();
      if (!active) return;
      const status = await restoreProStatus(active.accessToken);
      setPro({ isPro: status.isPro, proUntil: status.proUntil });
      showToast(status.isPro ? "Pitok Pro restored." : "No active Pro membership found.");
    } catch (error) {
      showToast(`Restore failed: ${describeError(error)}`);
    } finally {
      setBusyAction(null);
    }
  };

  const isBusy = busyAction !== null;
  const payDisabled = pro.isPro || isBusy;

  return (
    <section aria-labelledby="paywall-heading" style={cardStyle}>
      <h2 id="paywall-heading" style={headingStyle}>
        Pitok Pro
      </h2>
      <p style={{ ...mutedTextStyle, marginTop: 6 }}>{PITOK_PRO_PRICE_LABEL}</p>
      <ul style={{ margin: "12px 0", paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}>
        {PRO_FEATURES.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
      {pro.isPro && (
        <p style={{ ...mutedTextStyle, marginBottom: 12 }}>
          Your Pro membership is active
          {pro.proUntil ? ` until ${new Date(pro.proUntil).toLocaleDateString()}` : ""}.
        </p>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button
          type="button"
          onClick={() => void handlePay()}
          disabled={payDisabled}
          style={{ ...primaryButtonStyle, ...(payDisabled ? disabledStyle : {}) }}
        >
          {pro.isPro ? "Pro active" : busyAction === "pay" ? "Waiting for Pi wallet..." : "Pay with Pi"}
        </button>
        <button
          type="button"
          onClick={() => void handleRestore()}
          disabled={isBusy}
          style={{ ...secondaryButtonStyle, ...(isBusy ? disabledStyle : {}) }}
        >
          {busyAction === "restore" ? "Restoring..." : "Restore"}
        </button>
        <button type="button" onClick={closePaywall} disabled={busyAction === "pay"} style={secondaryButtonStyle}>
          Cancel
        </button>
      </div>
    </section>
  );
}
