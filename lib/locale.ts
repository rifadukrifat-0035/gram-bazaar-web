const states: Record<string, string> = {
  awaiting: "নিশ্চিতকরণের অপেক্ষায়",
  confirmed: "নিশ্চিত",
  packing: "প্যাকিং চলছে",
  ready: "পাঠানোর জন্য প্রস্তুত",
  shipped: "পাঠানো হয়েছে",
  delivered: "পৌঁছেছে",
  cancelled: "বাতিল",
  failed: "ডেলিভারি ব্যর্থ",
  returned: "ফেরত এসেছে",
  refunded: "ফেরত দেওয়া হয়েছে",
  pending: "অর্থ সংগ্রহের অপেক্ষায়",
  collected: "অর্থ সংগ্রহ হয়েছে",
  settled: "নিষ্পত্তি হয়েছে",
};
export function stateLabel(value: string, lang: string) {
  return lang === "bn"
    ? states[value] || value
    : value.charAt(0).toUpperCase() + value.slice(1);
}
const errors: Record<string, string> = {
  "Destination is not supported by the configured delivery zones":
    "এই গন্তব্যে ডেলিভারি এখন সমর্থিত নয়। জেলা যাচাই করুন।",
  "Package exceeds the delivery zone weight limit":
    "প্যাকেটের ওজন ডেলিভারি এলাকার সীমা ছাড়িয়েছে।",
  "A product does not support this delivery method":
    "ব্যাগের একটি পণ্য এই ডেলিভারি পদ্ধতি সমর্থন করে না।",
  "A product does not support this destination":
    "ব্যাগের একটি পণ্য এই গন্তব্যে পাঠানো যাবে না।",
  "A product exceeds its delivery weight limit":
    "ব্যাগের একটি পণ্য ডেলিভারির ওজনসীমা ছাড়িয়েছে।",
  "Quantity does not match the product minimum, maximum or step":
    "পণ্যের সর্বনিম্ন, সর্বোচ্চ পরিমাণ ও ধাপ অনুযায়ী ব্যাগ সংশোধন করুন।",
  "Price changed; refresh the order summary":
    "দাম বদলেছে। অর্ডার সারসংক্ষেপ আবার খুলে নতুন মোট মূল্য দেখে নিশ্চিত করুন।",
  "Invalid email or password": "ইমেইল বা পাসওয়ার্ড সঠিক নয়।",
  Forbidden: "এই কাজের জন্য উপযুক্ত অ্যাকাউন্টে লগইন করুন।",
  "Insufficient stock or product unavailable":
    "এই পরিমাণ পণ্য বর্তমানে পাওয়া যাচ্ছে না। ব্যাগে পরিমাণ পরিবর্তন করুন।",
  "Invalid weight": "এই প্যাকেটের ওজন উপলব্ধ নেই।",
  "Unsupported pickup hub": "একটি তালিকাভুক্ত সংগ্রহকেন্দ্র বেছে নিন।",
  "Delivery rates are awaiting merchant approval": "ডেলিভারি চার্জ এখনো অনুমোদিত হয়নি।",
  "A product is missing a verified shipping weight": "একটি পণ্যের ডেলিভারি ওজন এখনো যাচাই করা হয়নি।",
  "Invalid shipping weight": "ডেলিভারি ওজন সঠিক নয়।",
  "Delivery method unavailable": "এই ডেলিভারি পদ্ধতি এখন বন্ধ।",
  "Too many requests": "একটু অপেক্ষা করে আবার চেষ্টা করুন।",
  "Unable to register with these details": "এই তথ্য দিয়ে নিবন্ধন করা যায়নি।",
  "Submission key already used":
    "এই অর্ডার ইতিমধ্যে জমা হয়েছে। অর্ডার নম্বরটি দেখুন।",
  "Order not found / অর্ডার পাওয়া যায়নি":
    "অর্ডার পাওয়া যায়নি। নম্বর ও গোপন কোড মিলিয়ে দেখুন।",
  "Invalid fields / তথ্য সঠিকভাবে পূরণ করুন":
    "চিহ্নিত তথ্য সঠিকভাবে পূরণ করুন।",
};
export function errorLabel(value: string, lang: string) {
  return lang === "bn"
    ? errors[value] || "অনুরোধ সম্পন্ন হয়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।"
    : value;
}

export function orderReviewLabel(value: string | undefined, lang: string) {
  const labels: Record<string, [string, string]> = {
    pending: ["যাচাই চলছে", "Under verification"],
    hold: ["যাচাই স্থগিত", "Verification on hold"],
    approved: ["প্রশাসক যাচাই করেছেন", "Admin verified"],
    rejected: ["অর্ডার প্রত্যাখ্যাত", "Order rejected"],
    legacy: [
      "আগের যাচাইয়ের তথ্য নথিভুক্ত নেই",
      "Historical verification not recorded",
    ],
  };
  return (
    labels[value ?? "pending"]?.[lang === "bn" ? 0 : 1] ??
    labels.pending[lang === "bn" ? 0 : 1]
  );
}
