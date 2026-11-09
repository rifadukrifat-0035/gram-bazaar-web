/** Presentation hints only: a URL cannot prove merchandise authenticity. */
const demoAssets = new Set([
  "/jaggery.svg",
  "/liquid.svg",
  "/granulated.svg",
  "/chocolate.svg",
  "/mango.svg",
  "/patali-demo.webp",
  "/liquid-demo.webp",
  "/granulated-demo.webp",
  "/chocolate-demo.webp",
  "/mango-demo.webp",
  "/mustard-oil.svg",
]);

export function imageProvenance(
  image: string,
): "demo" | "uploaded" | "content" {
  const path = image.split(/[?#]/)[0];
  if (demoAssets.has(path)) return "demo";
  if (/^\/api\/media\/[^/?#]+$/.test(path)) return "uploaded";
  return "content";
}

export function productImageLabel(image: string, lang: "bn" | "en") {
  const labels = {
    demo: { en: "Demo image.", bn: "নমুনা চিত্র।" },
    uploaded: { en: "Uploaded image.", bn: "আপলোড করা ছবি।" },
    content: { en: "Content image.", bn: "কনটেন্টের ছবি।" },
  };
  return labels[imageProvenance(image)][lang];
}

/** Browser-only preview validation; never fetch or proxy user URLs on the server. */
export function validImageReference(value: string): boolean {
  if (!value || /[\s\\\u0000-\u001f\u007f]/.test(value)) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}
