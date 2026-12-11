import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GMPC PULSE — The 8-minute business health check",
  description:
    "A free, private online health check for your business. Instant score, likely problem areas and clear first steps — from GMPC consulting.",
  metadataBase: new URL("https://pulse.example.com"),
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "GMPC PULSE — Take your business's pulse",
    description: "Free 8-minute business health check. Instant score, priority areas, clear next steps.",
    type: "website",
    images: ["/gmpc-logo.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#331B0D",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top">
          <div className="wrap">
            <a className="logo" href="/" aria-label="Goldenmuv PULSE — home">
              <img className="brandimg" src="/gmpc-logo.png" alt="Goldenmuv Premium Consulting Limited" />
              <span className="brandpulse">
                <b>PULSE</b>
                <small>Business health check</small>
              </span>
            </a>
            <div className="spacer" />
            <a className="nav-link" href="/#how">How it works</a>
            <a className="nav-link" href="/privacy">Privacy</a>
            <a className="nav-link" href="/admin">Team</a>
          </div>
        </header>
        <main>{children}</main>
        <footer className="foot">
          <div className="wrap row between">
            <div>
              <b className="serif" style={{ color: "var(--brown)" }}>GMPC</b> · Goldenmuv Premium Consulting Limited · Abuja, Nigeria
            </div>
            <div className="row">
              <a href="/privacy">Privacy notice</a>
              <a href="/#how">How it works</a>
              <a href="/admin">Team login</a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
