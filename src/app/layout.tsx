import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Microcredit Loan System",
  description:
    "Secure microcredit loan management system — weekly repayments, 20% flat interest, 10% deposit",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
