import { validImageReference } from "./product-image";

export const contentImageFields = {
  hero_image: "Hero image",
  mango_image: "Mango collection image",
  story_image: "Story image",
} as const;

/** Preserve existing values verbatim; validate only newly changed image references. */
export function invalidChangedContentImage(
  next: Record<string, string>,
  previous: Record<string, string>,
) {
  return Object.keys(contentImageFields).find(
    (key) =>
      Object.hasOwn(next, key) &&
      next[key] !== previous[key] &&
      !validImageReference(next[key]),
  );
}

export class ContentConflictError extends Error {
  constructor() { super("Website content changed on the server. Your draft is preserved. Reload current content and reconcile before saving."); }
}
