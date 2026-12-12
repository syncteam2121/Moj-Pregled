import { PDFDocument, PDFDict, PDFName } from "pdf-lib";
export async function validateReferral(file: File) {
  if (!/\.pdf$/i.test(file.name) || file.size > 5242880 || file.size < 12)
    throw Error();
  const bytes = Buffer.from(await file.arrayBuffer());
  if (
    !bytes.subarray(0, 5).equals(Buffer.from("%PDF-")) ||
    !bytes.subarray(-1024).toString("latin1").trimEnd().endsWith("%%EOF")
  )
    throw Error();
  const pdf = await PDFDocument.load(bytes, {
    throwOnInvalidObject: true,
    updateMetadata: false,
  });
  if (!pdf.getPageCount()) throw Error();
  for (const [, obj] of pdf.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFDict) {
      for (const key of [
        "JS",
        "JavaScript",
        "EmbeddedFiles",
        "Launch",
        "RichMediaContent",
        "XFA",
      ]) {
        if (obj.has(PDFName.of(key))) throw Error();
      }
    }
  }
  return bytes;
}
