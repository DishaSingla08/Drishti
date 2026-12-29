import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Drishti — From Pixels to Perception",
  description:
    "Drishti: from pixels to perception. An accessible web application using Gemini Vision AI, spatial Web Audio music, keyboard navigation, and screen-reader transcripts to help blind and low-vision users understand charts, graphs, and diagrams.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#070B14] text-slate-50 antialiased selection:bg-amber-300 selection:text-slate-950">
        {/* Keyboard Skip Links for instant jumping with screen readers */}
        <nav
          aria-label="Skip navigation links"
          className="flex flex-wrap gap-2"
        >
          <a href="#main-workspace" className="skip-link">
            Skip to main workspace
          </a>
          <a href="#audio-controls" className="skip-link">
            Skip to audio controls
          </a>
          <a href="#chart-explorer" className="skip-link">
            Skip to interactive explorer
          </a>
          <a href="#ai-description" className="skip-link">
            Skip to AI description and data table
          </a>
          <a href="#ask-question" className="skip-link">
            Skip to ask a question
          </a>
        </nav>
        {children}
      </body>
    </html>
  );
}
