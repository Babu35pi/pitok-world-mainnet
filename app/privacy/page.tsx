import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | PiTok",
  description: "How PiTok handles your Pi account, subscription, and device data.",
};

export default function PrivacyPage() {
  return (
    <main style={{ minHeight: "100vh", background: "#000", color: "#fff", padding: "16px", fontFamily: "system-ui" }}>
      <article style={{ maxWidth: "640px", margin: "0 auto", lineHeight: 1.6 }}>
        <h1 style={{ fontWeight: 900, fontSize: "24px" }}>Privacy Policy</h1>
        <p style={{ fontSize: "13px", opacity: 0.7 }}>Last updated: December 8, 2026</p>

        <h2 style={{ fontWeight: 800, fontSize: "18px", marginTop: "24px" }}>Information we use</h2>
        <p>
          When you connect with Pi, PiTok receives your Pi username and an app-specific user ID so we can show
          your account in the app.
        </p>
        <p>
          If you subscribe to PiTok Pro, your Pi wallet address is used to create the subscription on the Pi
          Network.
        </p>

        <h2 style={{ fontWeight: 800, fontSize: "18px", marginTop: "24px" }}>Pro status on your device</h2>
        <p>
          Whether your account is Pro is saved in your browser&apos;s local storage so it stays active after you
          refresh the page. Clearing your browser&apos;s site data removes this status.
        </p>

        <h2 style={{ fontWeight: 800, fontSize: "18px", marginTop: "24px" }}>Payments</h2>
        <p>
          Subscription payments are processed by the Pi Network. Their handling of payment data is governed by
          Pi Network&apos;s own policies.
        </p>

        <p style={{ marginTop: "32px" }}>
          <Link href="/" style={{ color: "#c4b5fd" }}>Back to PiTok</Link>
        </p>
      </article>
    </main>
  );
}
