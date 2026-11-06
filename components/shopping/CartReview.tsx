import Link from "next/link";
import {
  cartIssues,
  cartIssueText,
  type ShoppingItem,
  type CartProduct,
} from "@/lib/cart-domain";
export default function CartReview({
  items,
  products,
  lang,
  onAcceptPrices,
}: {
  items: ShoppingItem[];
  products: CartProduct[];
  lang: "bn" | "en";
  onAcceptPrices: () => void;
}) {
  const issues = cartIssues(items, products);
  if (!issues.length) return null;
  return (
    <section
      className="cart-review panel"
      aria-label={lang === "bn" ? "ব্যাগের পরিবর্তন" : "Bag changes"}
    >
      <h2>
        {lang === "bn"
          ? "অর্ডারের আগে ব্যাগ যাচাই করুন"
          : "Review your bag before ordering"}
      </h2>
      <ul>
        {issues.map((issue, index) => (
          <li key={index}>
            {products.find((p) => p.id === issue.id)?.[lang] ?? issue.id}:{" "}
            {cartIssueText(issue.code, lang)}
          </li>
        ))}
      </ul>
      {issues.some((i) => i.code === "price") && (
        <button
          type="button"
          className="button secondary"
          onClick={onAcceptPrices}
        >
          {lang === "bn" ? "বর্তমান দামে সম্মতি দিন" : "Accept current prices"}
        </button>
      )}
      <Link href={`/${lang}/cart`} className="underline-link">
        {lang === "bn" ? "ব্যাগ সম্পাদনা করুন" : "Edit your bag"} →
      </Link>
    </section>
  );
}
