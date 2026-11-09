import type { DB } from "./db";
export async function seedDemo(db: DB) {
  for (const [id, en, bn] of [
    ["jaggery", "Date palm jaggery", "খেজুরের গুড়"],
    ["mango", "Seasonal mangoes", "মৌসুমি আম"],
    ["oil", "Cooking oils", "রান্নার তেল"],
  ])
    await db.query(
      "INSERT INTO categories(id,en,bn) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
      [id, en, bn],
    );
  const rows = [
    [
      "patali",
      "Patali date palm jaggery",
      "পাটালি খেজুরের গুড়",
      50000,
      45000,
      "jaggery",
      "active",
      "/patali-demo.webp",
    ],
    [
      "liquid",
      "Liquid date palm jaggery",
      "ঝোলা খেজুরের গুড়",
      45000,
      35000,
      "jaggery",
      "active",
      "/liquid.svg",
    ],
    [
      "granulated",
      "Granulated jaggery",
      "দানাদার খেজুরের গুড়",
      48000,
      47000,
      "jaggery",
      "active",
      "/granulated.svg",
    ],
    [
      "chocolate",
      "Chocolate-shaped jaggery",
      "চকলেট আকৃতির গুড়",
      60000,
      50000,
      "jaggery",
      "active",
      "/chocolate.svg",
    ],
    [
      "himsagar",
      "Himsagar mangoes",
      "হিমসাগর আম",
      18000,
      12000,
      "mango",
      "seasonal",
      "/mango-demo.webp",
    ],
    [
      "rupali",
      "Rupali mangoes",
      "রূপালী আম",
      22000,
      10000,
      "mango",
      "seasonal",
      "/mango-demo.webp",
    ],
    [
      "mustard-oil",
      "Mustard Oil — Draft",
      "সরিষার তেল — খসড়া",
      115000,
      0,
      "oil",
      "draft",
      "/mustard-oil.svg",
    ],
  ];
  for (const [id, en, bn, price, cost, category, status, image] of rows)
    await db.query(
      "INSERT INTO products(id,sku,en,bn,description_en,description_bn,category,price,cost,stock,status,image,featured) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT DO NOTHING",
      [
        id,
        "GB-" + String(id).toUpperCase(),
        en,
        bn,
        "A seasonal taste of Bengal. Demonstration product: actual sourcing, packaging and storage instructions must be confirmed before sale.",
        "বাংলার মৌসুমি স্বাদের আয়োজন। এটি নমুনা পণ্য: বিক্রির আগে উৎস, প্যাকেজিং ও সংরক্ষণ নির্দেশনা যাচাই করতে হবে।",
        category,
        price,
        cost,
        ({patali:60000,liquid:40000,granulated:35000,chocolate:25000} as Record<string,number>)[String(id)] ?? 0,
        status,
        image,
        true,
      ],
    );
  await db.query(
    "UPDATE products SET en=$1,bn=$2,description_en=$3,description_bn=$4,category=$5,price=$6,cost=0,stock=0,status='draft',weights='[5000]',package_value=5,package_unit='l',shipping_weight_grams=NULL,image=$7,featured=false WHERE id=$8 AND sku=$9",
    [
      "Mustard Oil — Draft",
      "সরিষার তেল — খসড়া",
      "A five-litre package prepared for catalogue review. Product source, packaging, stock and shipping weight require owner confirmation before sale.",
      "পাঁচ লিটারের প্যাকেজটি ক্যাটালগ পর্যালোচনার জন্য প্রস্তুত। বিক্রির আগে উৎস, প্যাকেজিং, স্টক ও ডেলিভারি ওজন মালিককে নিশ্চিত করতে হবে।",
      "oil",
      115000,
      "/mustard-oil.svg",
      "mustard-oil",
      "GB-MUSTARD-OIL",
    ],
  );
  const settings: any = {
    shipping: {
      home: { enabled: true, base: 12000, outsideBase: 16000, extra: 0 },
      hub: { enabled: true, base: 8000, outsideBase: 12000, extra: 0 },
      hubs: ["Rajshahi demonstration hub", "Dhaka demonstration hub"],
    },
    content: {
      hero_image: "/patali-demo.webp",
      mango_image: "/mango-demo.webp",
      story_image: "/liquid.svg",
      announcement_en: "Seasonal flavours, thoughtfully presented for Bangladesh",
      announcement_bn: "বাংলার মৌসুমি স্বাদ, সারা দেশের ক্রেতাদের জন্য সাজানো",
      hero_en: "A little sweetness.\nA lot of home.",
      hero_bn: "একটু মিষ্টি।\nএকটুকরো আপন স্বাদ।",
      subtitle_en:
        "Discover date palm jaggery and seasonal harvests, rooted in the traditions of Bengal.",
      subtitle_bn:
        "খেজুরের গুড় আর মৌসুমি ফসল—বাংলার ঐতিহ্যের স্বাদ এখন আপনার ঘরে।",
      phone: "+8801750960035",
      email: "rifadukrifat@gmail.com",
      about_en:
        "Gram Bazaar is a seasonal agricultural and traditional food business serving customers in Bangladesh.",
      about_bn:
        "গ্রাম বাজার বাংলাদেশের ক্রেতাদের জন্য মৌসুমি কৃষিপণ্য ও ঐতিহ্যবাহী খাবারের উদ্যোগ।",
      faq_en:
        "How do I order? Choose a product, weight and quantity, then complete COD checkout. Delivery charges appear before confirmation.",
      faq_bn:
        "কীভাবে অর্ডার করব? পণ্য, ওজন ও পরিমাণ বেছে নিয়ে ক্যাশ অন ডেলিভারিতে অর্ডার করুন। নিশ্চিত করার আগে ডেলিভারি চার্জ দেখানো হবে।",
      shipping_en:
        "Draft: delivery availability, timing and final rates must be confirmed by the owner before launch.",
      shipping_bn:
        "খসড়া: চালুর আগে ডেলিভারি এলাকা, সময় ও চূড়ান্ত চার্জ মালিককে নিশ্চিত করতে হবে।",
      returns_en:
        "Draft: contact support with your order reference to report an issue. Return eligibility and time limits require owner approval.",
      returns_bn:
        "খসড়া: পণ্যে সমস্যা হলে অর্ডার নম্বরসহ যোগাযোগ করুন। ফেরতের শর্ত ও সময়সীমা মালিকের অনুমোদনসাপেক্ষ।",
      privacy_en:
        "Draft: we store the contact and delivery details needed to fulfil orders. Optional anonymous analytics is collected only after consent. Retention and deletion policy requires review.",
      privacy_bn:
        "খসড়া: অর্ডারের জন্য প্রয়োজনীয় যোগাযোগ ও ঠিকানার তথ্য রাখা হয়। সম্মতি পেলে ঐচ্ছিক পরিসংখ্যান সংগ্রহ করা হয়। তথ্য মুছে ফেলার নীতি পর্যালোচনাধীন।",
      terms_en:
        "Draft: prices, stock and shipping are confirmed by the server at checkout. This development version accepts test orders only.",
      terms_bn:
        "খসড়া: checkout-এ সার্ভার দাম, স্টক ও ডেলিভারি চার্জ যাচাই করে। এই উন্নয়ন সংস্করণে শুধুমাত্র পরীক্ষামূলক অর্ডার গ্রহণ করা হয়।",
    },
  };
  for (const [key, value] of Object.entries(settings))
    await db.query(
      "INSERT INTO settings(key,value) VALUES($1,$2) ON CONFLICT DO NOTHING",
      [key, JSON.stringify(value)],
    );
}
