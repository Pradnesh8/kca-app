import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kamothe Cricket Association",
  description: "The trusted player and team registry for Kamothe cricket.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
