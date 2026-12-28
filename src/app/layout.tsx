import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ChordSight — Hear Charts & Diagrams with AI and Music",
  description:
    "An accessible web application that uses Gemini Vision AI and spatial Web Audio music to help blind and low-vision users explore, hear, and understand charts, graphs, and diagrams.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#070B14] text-slate-100 antialiased selection:bg-amber-400 selection:text-slate-950">
        <a
          href="#main-workspace"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-amber-400 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-950 focus:outline-none focus:ring-2 focus:ring-white"
        >
          Skip to main workspace
        </a>
        {children}
      </body>
    </html>
  );
}
