import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "DukaanBot",
  description: "An AI sales assistant that sells for your shop on WhatsApp.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
