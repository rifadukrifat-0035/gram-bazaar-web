import Link from "next/link";
export default function NotFound() {
  return (
    <main className="empty not-found-page">
      <p className="eyebrow">GRAM BAZAAR</p>
      <h1>404</h1>
      <p>পাতাটি পাওয়া যায়নি · Page not found</p>
      <Link className="button" href="/bn">
        হোমে ফিরুন · Back home
      </Link>
    </main>
  );
}
