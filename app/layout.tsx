import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Manrope, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/lib/context";
import { Toaster } from "@/components/ui/sonner";
import PwaRegister from "@/components/PwaRegister";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AgriGuard — Precision Crop Intelligence & Mandi Platform",
  description: "Clinical-grade crop disease diagnosis, multilingual ICAR agronomy advisor, FAO-56 irrigation ledger, and live AGMARKNET mandi arbitrage.",
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${manrope.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>
          {children}
          <Toaster />
          <PwaRegister />
        </Providers>
      </body>
    </html>
  );
}
