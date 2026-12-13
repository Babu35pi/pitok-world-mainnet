import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | PiTok",
  description: "How PiTok handles Pi account details, videos, interactions, creator earnings and payment status.",
  alternates: { canonical: "/privacy" },
  openGraph: { type: "article", url: "/privacy", title: "Privacy Policy | PiTok" },
};

export default function PrivacyPage() {
  return (
    <main className="legal-shell">
      <article className="legal-article">
        <Link className="legal-back" href="/">← PiTok</Link>
        <p className="eyebrow">PI TOK · PRIVACY</p>
        <h1>Privacy Policy</h1>
        <p className="legal-updated">Last updated: December 13, 2026</p>
        <p>This policy explains what PiTok processes when you use the video community and creator features. PiTok is an independent application and is not the Pi Network.</p>
        <h2>Information we process</h2>
        <p>When you connect through Pi Browser, PiTok receives your Pi username and Pi user identifier from Pi authentication. We use the identifier to associate your profile, videos, comments, likes, follows, reports, payment records and payout requests with your account. We do not receive or store your Pi wallet passphrase.</p>
        <p>When you post, we store the video file in PiTok&apos;s video storage and store its title, category, tags, playback URL, creator identifier and upload quality in our database. You may also choose to submit a profile bio, comments, reports and creator settings.</p>
        <h2>Payments and earnings</h2>
        <p>Pi payments are initiated through the Pi SDK and verified server-to-server with the Pi Platform API. PiTok stores payment identifiers, transaction references, amounts, product type and settlement records needed to grant Pro access or calculate creator earnings. Payment processing and wallet activity are also subject to Pi Network&apos;s privacy terms.</p>
        <p>Creator earnings are accounting records, not a wallet balance. Payout requests require manual review and are not automatically sent by this application.</p>
        <h2>How we use information</h2>
        <ul><li>To authenticate your Pi account and operate your profile.</li><li>To host and display videos and enable likes, comments, follows and search.</li><li>To verify Pi payments, manage Pro access and keep creator accounting records.</li><li>To review content reports and help protect the community.</li><li>To maintain, secure and troubleshoot the service.</li></ul>
        <h2>Public content and safety</h2>
        <p>Published videos, captions, tags, your Pi username, comments and visible interaction counts may be shown to other users. Do not post information you expect to remain private. Reports are available to authorized moderation workflows.</p>
        <h2>Retention and your choices</h2>
        <p>We retain account and transaction records for as long as needed to operate the service, resolve disputes, prevent abuse and meet applicable obligations. PiTok does not currently provide a self-service account or video deletion control. Contact the PiTok operator through the project&apos;s published support channel to request access, correction or deletion; some payment and safety records may need to be retained.</p>
        <h2>Children and age</h2>
        <p>PiTok is not intended for children. You must meet the legal age requirement applicable to you to publish content or use monetization features. The app records your age attestation; it does not independently verify your age or Pi KYC status.</p>
        <h2>Security and changes</h2>
        <p>We use server-side authentication checks and access controls for account operations, but no online service can guarantee absolute security. We may update this policy as the service changes. The date above indicates the latest revision.</p>
        <h2>Contact</h2>
        <p>For privacy questions or requests, contact the PiTok operator through the support channel provided with this app.</p>
        <p className="legal-footnote">PiTok does not receive KYC status from the Pi authentication flow used by this app. KYC decisions are managed by Pi Network.</p>
      </article>
    </main>
  );
}
