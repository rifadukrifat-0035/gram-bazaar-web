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
  const ownerPreview =
    process.env.OWNER_PREVIEW === "true" &&
    process.env.NODE_ENV === "development";
  return (
    <html lang={locale}>
      <body>
        {ownerPreview && (
          <aside
            className="owner-preview-note"
            aria-label="Private demonstration / ব্যক্তিগত ডেমো"
          >
            <span lang="en">
              Private demo · synthetic data · no real orders or payments
            </span>
            <span lang="bn">
              ব্যক্তিগত ডেমো · নমুনা তথ্য · বাস্তব অর্ডার বা পেমেন্ট নয়
            </span>
          </aside>
        )}
        {children}
      </body>
    </html>
  );
}
