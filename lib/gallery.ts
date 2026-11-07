import { z } from "@/lib/zod-config";
import { validImageReference } from "./product-image";

export type GalleryImage = { url: string; alt_bn: string; alt_en: string };
export function galleryReferenceKey(value: string) {
  try {
    const url = new URL(value, "https://gallery.local");
    url.hash = "";
    return url.href;
  } catch {
    return value;
  }
}
export function validGalleryReference(value: string) {
  if (!validImageReference(value)) return false;
  if (value.startsWith("/")) {
    try {
      const path = decodeURIComponent(
        new URL(value, "https://gallery.local").pathname,
      );
      if (path.includes("\\") || path.startsWith("//")) return false;
      const normalized = new URL(path, "https://gallery.local").pathname;
      if (normalized === "/api" || normalized.startsWith("/api/"))
        return /^\/api\/media\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          value,
        );
    } catch {
      return false;
    }
  }
  return true;
}
export const gallerySchema = z
  .array(
    z.object({
      url: z
        .string()
        .max(1000)
        .refine(
          validGalleryReference,
          "Use a public image path, HTTPS URL or existing media UUID URL",
        ),
      alt_bn: z
        .string()
        .trim()
        .min(3, "Enter descriptive Bengali alt text")
        .max(250)
        .refine(
          (s) => /[\u0980-\u09ff]/.test(s),
          "Enter descriptive Bengali alt text",
        ),
      alt_en: z
        .string()
        .trim()
        .min(3, "Enter descriptive English alt text")
        .max(250)
        .refine(
          (s) => /[A-Za-z]/.test(s),
          "Enter descriptive English alt text",
        ),
    }),
  )
  .max(8, "Use at most eight additional images")
  .refine(
    (items) =>
      new Set(items.map((i) => galleryReferenceKey(i.url))).size ===
      items.length,
    "Gallery image URLs must be unique",
  );
export function galleryError(images: GalleryImage[], primary: string) {
  const result = gallerySchema.safeParse(images);
  if (!result.success) return result.error.issues[0].message;
  if (
    images.some(
      (image) =>
        galleryReferenceKey(image.url) === galleryReferenceKey(primary),
    )
  )
    return "Gallery must not repeat the primary image";
  return "";
}
