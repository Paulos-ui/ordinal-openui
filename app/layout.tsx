import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, Newsreader } from "next/font/google";
import "./globals.css";

const serif = Newsreader({ variable: "--font-serif", subsets: ["latin"], axes: ["opsz"], style: ["normal", "italic"] });
const mono = IBM_Plex_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Ordinal: ask the news, get the page",
  description:
    "Ask across 303 news articles. Ordinal walks a graph by outlet, date and name, then answers with a screen built for your question in OpenUI.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${mono.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="masthead">
          <div className="mast-row">
            <span className="mast-meta">Desk edition · Vol. 2</span>
            <Link href="/" className="mast-name" aria-label="Ordinal home">Ordinal</Link>
            <nav aria-label="Main" className="mast-nav">
              <Link href="/">Desk</Link>
              <Link href="/about">How it works</Link>
              <a href="https://github.com/Paulos-ui/ordinal-openui" target="_blank" rel="noopener noreferrer">Source</a>
            </nav>
          </div>
          <p className="mast-tag">303 articles · September to December 2023 · every answer set as its own page</p>
        </header>
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
