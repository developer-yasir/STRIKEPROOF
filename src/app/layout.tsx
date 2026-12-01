import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StrikeProof | Autonomous AI Red-Team & HSP Bug-Bounty Protocol",
  description:
    "Deterministic Fork Exploit Verifier, Auto-Shield Circuit Breaker & 8-Tool HSP Agentic Payment Settlement on HSK Chain.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#06090F] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
