import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { assetUrl } from "@/lib/paths";
import "./globals.css";

const hanken = localFont({
  src: "../fonts/HankenGrotesk-var.woff2",
  weight: "100 900",
  variable: "--font-hanken",
  display: "swap",
});

const bigShoulders = localFont({
  src: "../fonts/BigShouldersDisplay-var.woff2",
  weight: "100 900",
  variable: "--font-big",
  display: "swap",
});

const geistMono = localFont({
  src: "../fonts/GeistMono-var.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://huangyingting.github.io"),
  title: "Brick by Brick — Down the Wall",
  description:
    "Watch Down the Wall being built brick by brick, ride a mountain bike down the Great Wall of China in your browser, and take the game, Claude skill, and 12 prompts.",
  icons: {
    icon: assetUrl("icon.svg"),
  },
  openGraph: {
    type: "website",
    title: "Brick by Brick — Down the Wall",
    description:
      "Play Down the Wall in your browser and inspect the code, Claude skill, and 12 prompts behind it.",
    images: [{ url: assetUrl("m/share.jpg"), width: 1200, height: 628 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Brick by Brick — Down the Wall",
    description:
      "Play Down the Wall in your browser and inspect the code, Claude skill, and 12 prompts behind it.",
    images: [assetUrl("m/share.jpg")],
  },
};

export const viewport: Viewport = {
  themeColor: "#F6F8FA",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${hanken.variable} ${bigShoulders.variable} ${geistMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
