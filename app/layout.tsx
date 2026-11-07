import "@/lib/zod-config";
import "./fonts.css";
import "./globals.css";
import "./editorial.css";
export const metadata = {
  title: "Gram Bazaar — গ্রাম বাজার",
  description:
    "Seasonal harvests and traditional flavours from Rajshahi. Development preview.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <body>{children}</body>
    </html>
  );
}
