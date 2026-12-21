import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Serilingampally — Hyderabad",
  description:
    "Explore the proposed twin residential towers by Sidharth Gupta Architects in Serilingampally, Hyderabad.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
