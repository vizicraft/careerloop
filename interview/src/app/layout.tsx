import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./motion.css";
import { Toaster } from "@/components/ui/toast";
import { IntegrationStarter } from "@/components/IntegrationStarter";
import { AuthGate } from "@/components/AuthGate";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CareerLoop · Interview Practice",
  description:
    "Timed mock interviews for system design, DSA, SQL, behavioral, product, ML and more — with AI or a peer.",
};

export const viewport: Viewport = {
  themeColor: "#f7f5f0",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} min-h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-dvh bg-background text-foreground"
      >
        <IntegrationStarter />
        <AuthGate>{children}</AuthGate>
        <Toaster />
      </body>
    </html>
  );
}
