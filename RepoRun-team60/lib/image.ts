import sharp from "sharp";
export async function clean(file: File) {
  if (file.size > 5242880) throw Error();
  const img = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 32000000,
  });
  const meta = await img.metadata();
  if (
    !["jpeg", "png"].includes(meta.format) ||
    file.type !== "image/" + meta.format ||
    (meta.pages ?? 1) > 1
  )
    throw Error();
  return img
    .rotate()
    .resize({
      width: 2000,
      height: 2000,
      fit: "inside",
      withoutEnlargement: true,
    })
    .flatten({ background: "#fff" })
    .jpeg({ quality: 90 })
    .toBuffer();
}
