import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | PiTok",
  description: "Terms for using PiTok video, creator, Pi payment and moderation features.",
  alternates: { canonical: "/terms" },
  openGraph: { type: "article", url: "/terms", title: "Terms of Service | PiTok" },
};

export default function TermsPage() {
  return (
    <main className="legal-shell">
      <article className="legal-article">
        <Link className="legal-back" href="/">← PiTok</Link>
        <p className="eyebrow">PI TOK · COMMUNITY RULES</p>
        <h1>Terms of Service</h1>
        <p className="legal-updated">Last updated: December 13, 2026</p>
        <p>By using PiTok, you agree to these terms. PiTok is an independent application and is not operated, endorsed or guaranteed by the Pi Core Team or Pi Network.</p>
        <h2>Eligibility and Pi account</h2>
        <p>You need a Pi account to sign in. You must meet the legal age requirement applicable to you before publishing or using creator monetization. PiTok records your age attestation but does not independently verify age or KYC status. Keep your Pi account secure and use only accounts you control.</p>
        <h2>Content and community standards</h2>
        <p>You retain responsibility for the videos, captions, tags, comments and other material you submit. You must own or have permission to share your content. Do not post illegal content, harassment, hateful abuse, sexual exploitation, content involving minors in a sexual context, threats, scams, spam, or material that violates another person&apos;s rights. Do not manipulate engagement or misuse reports.</p>
        <p>Content can be reported for human review. PiTok may remove content, restrict features or suspend accounts when reasonably necessary to protect users, comply with law or enforce these terms. Reporting does not guarantee a particular moderation outcome.</p>
        <h2>PiTok Pro</h2>
        <p>PiTok Pro costs 2 Pi for 30 days and currently includes HD uploads, a Pro badge and the listed creator benefits. Each purchase grants a fixed 30-day period. There is no automatic renewal; you must initiate another Pi payment to continue after expiry. Feature availability may change as the app evolves.</p>
        <h2>Creator tips and promotions</h2>
        <p>Tips are initiated in Pi Browser and verified by PiTok before earnings are recorded. The app allocates 90% of an eligible tip to the creator ledger and 10% as a platform fee. A ledger entry is not a transfer to the creator&apos;s Pi wallet. Payouts are requested by creators, subject to a minimum amount shown in the app, manual review and available operational processes.</p>
        <p>Paid featured placements are recorded as pending moderation review. A payment does not guarantee approval; active placements are time-limited. If a promotion is rejected or a payment is disputed, contact the PiTok operator for review.</p>
        <h2>Payments and availability</h2>
        <p>PiTok uses the Pi SDK and Pi Platform API for payment initiation and server verification. PiTok does not control Pi Network, its blockchain, wallet availability, transaction finality or fees. Do not make a payment unless the Pi Browser payment sheet shows the correct amount and you intend to complete it.</p>
        <h2>Service limitations</h2>
        <p>The service is provided as available and may change, be interrupted or become unavailable. PiTok does not promise uninterrupted access, audience reach, earnings, payouts or a particular moderation decision. You are responsible for keeping copies of your original content.</p>
        <h2>Changes and contact</h2>
        <p>We may revise these terms as features change. Continued use after an update means you accept the revised terms. For questions, payment disputes or content concerns, contact the PiTok operator through the support channel provided with this app.</p>
      </article>
    </main>
  );
}
