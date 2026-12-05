import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaInstaller } from "@/components/pwa/PwaInstaller";

export const metadata: Metadata = {
  title: "Hump Credit — Microcredit Loan Management System",
  description:
    "Developed by Hump Credit — Secure microcredit loan management, group lending, KYC, and weekly collections.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Hump Credit",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#0f766e",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased min-h-screen flex flex-col bg-gray-50">
        {children}
        <PwaInstaller />
      </body>
    </html>
  );
}
