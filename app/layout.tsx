import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { CANONICAL_SITE_URL } from "../lib/site-url";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(CANONICAL_SITE_URL),
  title: "PiTok — Creator video on Pi",
  description: "Discover short videos, share your creativity, and support creators with PiTok on Pi Mainnet.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "PiTok",
    title: "PiTok — Creator video on Pi",
    description: "Discover short videos, share your creativity, and support creators with PiTok on Pi Mainnet.",
  },
};

export const viewport: Viewport = {
  themeColor: "#080b10",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="bg-background">
      <body>
        <Script src="https://sdk.minepi.com/pi-sdk.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
