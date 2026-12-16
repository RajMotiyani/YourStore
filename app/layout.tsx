import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "DukaanBot",
  description: "An AI sales assistant that sells for your shop on WhatsApp.",
  appleWebApp: { title: "DukaanBot", capable: true, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#24206b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
