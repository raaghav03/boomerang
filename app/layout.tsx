import type { Metadata, Viewport } from "next";
import { Baloo_2, Baloo_Bhai_2, Baloo_Bhaina_2, Baloo_Chettan_2, Baloo_Da_2, Baloo_Paaji_2, Baloo_Tamma_2, Baloo_Tammudu_2, Baloo_Thambi_2, Gabarito } from "next/font/google";
import "./globals.css";

const gabarito = Gabarito({ variable: "--font-gabarito", subsets: ["latin"] });

// Gabarito has no Indian scripts, so each one gets its own Baloo. A phone only downloads the one it shows.
const hindi = Baloo_2({ variable: "--font-hindi", preload: false });
const gujarati = Baloo_Bhai_2({ variable: "--font-gujarati", preload: false });
const odia = Baloo_Bhaina_2({ variable: "--font-odia", preload: false });
const malayalam = Baloo_Chettan_2({ variable: "--font-malayalam", preload: false });
const bengali = Baloo_Da_2({ variable: "--font-bengali", preload: false });
const punjabi = Baloo_Paaji_2({ variable: "--font-punjabi", preload: false });
const kannada = Baloo_Tamma_2({ variable: "--font-kannada", preload: false });
const telugu = Baloo_Tammudu_2({ variable: "--font-telugu", preload: false });
const tamil = Baloo_Thambi_2({ variable: "--font-tamil", preload: false });
const fonts = [gabarito, hindi, gujarati, odia, malayalam, bengali, punjabi, kannada, telugu, tamil].map((font) => font.variable).join(" ");

export const metadata: Metadata = {
  title: "Boomerang",
  description: "Say any habit. Boomerang remembers what you tell it, and brings you back when you drift.",
  appleWebApp: { capable: true, title: "Boomerang" },
};

export const viewport: Viewport = { themeColor: "#8fd0f5", viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fonts} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
