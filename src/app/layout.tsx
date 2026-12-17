import type { Metadata, Viewport } from "next";
import { Anton, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/site";

const display = Anton({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const body = Space_Grotesk({ subsets: ["latin"], variable: "--font-body" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  title: "Odisha Thrift · Streetwear, Thrift & Surplus in Balasore",
  description:
    "Odisha Thrift is a unisex streetwear and thrift store in Balasore, Odisha. Baggy and bootcut denim, jackets, hoodies and tees. Retail, wholesale and online delivery. Explore the 3D showroom.",
  openGraph: {
    title: "Odisha Thrift · 3D Streetwear Showroom",
    description: "Building Odisha's biggest streetwear community. Baggy · Bootcut · Surplus · Thrifted.",
    images: ["/ig/r03.jpg"],
    type: "website",
    locale: "en_IN",
    siteName: "Odisha Thrift",
  },
  twitter: { card: "summary_large_image" },
  keywords: ["Odisha Thrift", "thrift store Balasore", "streetwear Odisha", "baggy jeans Balasore", "wholesale clothing Odisha"],
  icons: { icon: "/ig/logo.jpg" },
};

export const viewport: Viewport = {
  themeColor: "#f1e9da",
  viewportFit: "cover", // lets the layout use the safe-area insets on notched phones
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
