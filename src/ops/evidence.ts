import { check, type EvidenceImage } from "./domain";

export const MAX_IMAGE_FILES = 4;
export const MAX_IMAGE_BYTES = 260_000; // Data URL characters, per photo.
export const MAX_WORKSPACE_BYTES = 3_000_000;

export async function encodeEvidence(file: File): Promise<EvidenceImage> {
  check(
    ["image/jpeg", "image/png", "image/webp"].includes(file.type),
    "Gunakan foto JPG, PNG, atau WebP.",
  );
  check(file.size <= 10_000_000, "Foto sumber maksimal 10 MB.");
  const src = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    check(
      image.naturalWidth > 0 &&
        image.naturalHeight > 0 &&
        image.naturalWidth * image.naturalHeight <= 40_000_000,
      "Resolusi foto terlalu besar.",
    );
    const scale = Math.min(
      1,
      1400 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    check(ctx, "Pemrosesan foto tidak tersedia.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.74);
    check(
      data.length <= MAX_IMAGE_BYTES,
      "Foto terlalu besar setelah dikompresi. Gunakan gambar lebih sederhana.",
    );
    return {
      id: crypto.randomUUID(),
      data,
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(src);
  }
}
