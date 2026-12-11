import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | PiTok",
  description: "The terms for using PiTok and PiTok Pro.",
};

export default function TermsPage() {
  return (
    <main style={{ minHeight: "100vh", background: "#000", color: "#fff", padding: "16px", fontFamily: "system-ui" }}>
      <article style={{ maxWidth: "640px", margin: "0 auto", lineHeight: 1.6 }}>
        <h1 style={{ fontWeight: 900, fontSize: "24px" }}>Terms of Service</h1>
        <p style={{ fontSize: "13px", opacity: 0.7 }}>Last updated: December 8, 2026</p>

        <h2 style={{ fontWeight: 800, fontSize: "18px", marginTop: "24px" }}>Using PiTok</h2>
        <p>
          You need a Pi account to sign in. You are responsible for the videos and content you post and for
          keeping your account secure.
        </p>

        <h2 style={{ fontWeight: 800, fontSize: "18px", marginTop: "24px" }}>PiTok Pro</h2>
        <p>
          PiTok Pro costs 2 Pi per month. Each payment unlocks Pro for 30 days. Pro unlocks HD uploads, no
          watermark on your videos, and a verified badge.
        </p>
        <p>
          Payments are processed by the Pi Network. Pro does not renew automatically; you pay again when you
          want to continue.
        </p>

        <h2 style={{ fontWeight: 800, fontSize: "18px", marginTop: "24px" }}>Changes</h2>
        <p>
          We may update these terms. The date at the top of this page shows when they last changed.
        </p>

        <p style={{ marginTop: "32px" }}>
          <Link href="/" style={{ color: "#c4b5fd" }}>Back to PiTok</Link>
        </p>
      </article>
    </main>
  );
}
