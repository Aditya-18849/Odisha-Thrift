import type { Metadata, Viewport } from "next";
import { Anton, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const display = Anton({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const body = Space_Grotesk({ subsets: ["latin"], variable: "--font-body" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Odisha Thrift · Streetwear, Thrift & Surplus in Balasore",
  description:
    "Odisha Thrift is a unisex streetwear and thrift store in Balasore, Odisha. Baggy and bootcut denim, jackets, hoodies and tees. Retail, wholesale and online delivery. Explore the 3D showroom.",
  openGraph: {
    title: "Odisha Thrift · 3D Streetwear Showroom",
    description: "Building Odisha's biggest streetwear community. Baggy · Bootcut · Surplus · Thrifted.",
    images: ["/ig/r03.jpg"],
  },
  icons: { icon: "/ig/logo.jpg" },
};

export const viewport: Viewport = { themeColor: "#0b1413" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
