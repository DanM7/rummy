import type { Metadata, Viewport } from "next";
import { Caveat } from "next/font/google";
import "./globals.css";

const pencil = Caveat({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-pencil",
});

export const metadata: Metadata = {
  title: "Rummy with my Grandparents",
  description: "Three-player configurable Rummy with AI opponents.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={pencil.variable}>
      <body className="bg-zinc-950 text-zinc-100">{children}</body>
    </html>
  );
}
