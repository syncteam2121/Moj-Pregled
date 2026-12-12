import { clean } from "../lib/image";
import { link, form, urgent } from "../lib/form";
import sharp from "sharp";
import assert from "node:assert/strict";
async function test() {
  const buf = await sharp({
    create: { width: 10, height: 10, channels: 3, background: "red" },
  })
    .withMetadata()
    .png()
    .toBuffer();
  const img = await clean(
    new File([new Uint8Array(buf)], "x.png", { type: "image/png" }),
  );
  assert(!(await sharp(img).metadata()).exif);
  await assert.rejects(
    clean(new File(["bad"], "x.jpg", { type: "image/jpeg" })),
  );
  assert.equal(
    new URL(link("http://localhost", "101")).searchParams.get("lekar"),
    "101",
  );
  assert(urgent("Болка во градите"));
  assert(!form.safeParse({ pin: "12" }).success);
  console.log("form OK");
}
test();
