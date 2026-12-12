import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TokenTrim by Meterline — find the LLM spend you can cut",
  description:
    "Free LLM cost optimizer: enter your current model usage and see what you spend today, which cheaper models fit your quality bar, and what prompt caching, batch pricing and routing would save.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
