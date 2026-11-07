// New uploads only. Existing media rows and product references are never edited.
const maxBytes = 2000000,
  maxPixels = 16000000;
let processing = 0;
export class ImageUploadError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "ImageUploadError";
  }
}
const invalid = () =>
  new ImageUploadError(
    "Image could not be processed safely / ছবিটি নিরাপদে প্রক্রিয়া করা যায়নি",
  );
export async function prepareUploadedImage(
  bytes: Buffer,
): Promise<{ mime: string; bytes: Buffer }> {
  if (bytes.length > maxBytes)
    throw new ImageUploadError("Maximum upload size is 2 MB");
  const supported =
    bytes
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
    (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
    (bytes.subarray(0, 4).toString() === "RIFF" &&
      bytes.subarray(8, 12).toString() === "WEBP");
  if (!supported) throw new ImageUploadError("Upload PNG, JPEG or WebP only");
  // Bounded native work per process, no unbounded queued image jobs. Call only
  // after owner/admin authorization; failures never begin a media transaction.
  if (processing >= 2)
    throw new ImageUploadError(
      "Image processing is busy; retry shortly / কিছুক্ষণ পরে আবার চেষ্টা করুন",
      429,
    );
  processing++;
  try {
    let sharp: typeof import("sharp").default;
    try {
      sharp = (await import("sharp")).default;
    } catch {
      throw new ImageUploadError(
        "Image processing is unavailable / ছবি প্রক্রিয়া সাময়িকভাবে বন্ধ",
        503,
      );
    }
    const image = sharp(bytes, {
      limitInputPixels: maxPixels,
      sequentialRead: true,
      failOn: "error",
    });
    const metadata = await image.metadata(),
      format = metadata.format;
    if (format !== "png" && format !== "jpeg" && format !== "webp")
      throw invalid();
    if (
      !metadata.width ||
      !metadata.height ||
      metadata.width * metadata.height > maxPixels
    )
      throw invalid();
    if ((metadata.pages ?? 1) > 1)
      throw new ImageUploadError(
        "Upload a still PNG, JPEG or WebP / স্থির PNG, JPEG বা WebP ছবি দিন",
      );
    // auto-orient before discarding EXIF/ICC/XMP/IPTC. Sharp strips metadata by
    // default; do not call keepMetadata/withMetadata on uploaded business assets.
    const pipeline = image
      .rotate()
      .resize({
        width: 2400,
        height: 2400,
        fit: "inside",
        withoutEnlargement: true,
      })
      .timeout({ seconds: 5 });
    const output =
      format === "png"
        ? await pipeline.png().toBuffer()
        : format === "jpeg"
          ? await pipeline.jpeg({ quality: 85 }).toBuffer()
          : await pipeline.webp({ quality: 85, effort: 3 }).toBuffer();
    if (output.length > maxBytes)
      throw new ImageUploadError("Maximum upload size is 2 MB");
    return { mime: "image/" + format, bytes: output };
  } catch (error) {
    if (error instanceof ImageUploadError) throw error;
    throw invalid(); // Never publish native decoder details or file metadata.
  } finally {
    processing--;
  }
}
