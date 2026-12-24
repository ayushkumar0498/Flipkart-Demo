import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Flipkart | Unofficial college demo",
  description:
    "Shop mobiles, fashion, electronics and everyday essentials. Independent demo, unaffiliated with Flipkart.",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
