import type { Metadata } from "next";
import Link from "next/link";
import { CURRENT_SEASON } from "@/lib/data-layer";
import "./globals.css";

export const metadata: Metadata = {
  title: "EmpowerCampus — Step-Up Omaha",
  description: "Youth workforce operations platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <div className="topbar-inner">
            <Link href="/" className="brand">
              <img
                src="/step-up-omaha.png"
                alt="Step-Up Omaha"
                className="brand-logo"
              />
              <span className="brand-product">EmpowerCampus</span>
            </Link>
            <nav className="nav">
              <Link href="/">Operations</Link>
              <Link href="/coaches">Coaches</Link>
              <Link href="/apply">Application</Link>
            </nav>
            <span className="season-tag">SEASON {CURRENT_SEASON}</span>
          </div>
        </header>
        <main className="shell">{children}</main>
      </body>
    </html>
  );
}
