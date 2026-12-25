import type { Metadata, Viewport } from "next";
import { Gabarito } from "next/font/google";
import "./globals.css";

const gabarito = Gabarito({ variable: "--font-gabarito", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Boomerang",
  description: "Say any habit. Boomerang remembers what you tell it, and brings you back when you drift.",
  appleWebApp: { capable: true, title: "Boomerang" },
};

export const viewport: Viewport = { themeColor: "#8fd0f5", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${gabarito.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
