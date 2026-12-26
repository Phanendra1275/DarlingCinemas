import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CineSync 3D — Real-Time Virtual Cinema",
  description:
    "Watch MP4, HLS, and live screen shares together inside a customizable real-time 3D virtual cinema.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} dark`}>
      <body className="font-sans antialiased bg-[#050508] text-white selection:bg-amber-400/30 selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}
