import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CareerLoop — Make Your Next Move Count",
  description:
    "CareerLoop helps students and early professionals explore career paths, find jobs and internships, prepare for interviews, and access practical career resources.",
  icons: { icon: "/assets/careerloop-logo.png" },
};

export const viewport: Viewport = {
  themeColor: "#070d12",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
