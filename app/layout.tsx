import "@/lib/zod-config";
import "./fonts.css";
import "./globals.css";
import "./editorial.css";
import { headers } from "next/headers";
// Every document, including not-found, must render with its own CSP nonce.
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Gram Bazaar — গ্রাম বাজার",
  description:
    "Seasonal harvests and traditional flavours from Rajshahi. Development preview.",
  robots: { index: false, follow: false },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = (await headers()).get("x-gram-locale") === "en" ? "en" : "bn";
  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  );
}
