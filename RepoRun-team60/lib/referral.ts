import PDFDocument from "pdfkit";
import type { VisitOutcome } from "@demo/history";
import { join } from "node:path";
export function referral(o: VisitOutcome, patient: string) {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 52,
      info: { Title: "Демо упат за специјалистички преглед" },
    });
    const chunks: Buffer[] = [];
    doc
      .on("data", (b) => chunks.push(b))
      .on("error", reject)
      .on("end", () => resolve(Buffer.concat(chunks)));
    for (const [key, suffix] of [
      ["body", ""],
      ["bold", "-Bold"],
    ])
      doc.registerFont(
        key,
        join(
          process.cwd(),
          "node_modules/dejavu-fonts-ttf/ttf",
          "DejaVuSans" + suffix + ".ttf",
        ),
      );
    const green = "#09665d",
      ink = "#183840";
    function heading() {
      doc.rect(0, 0, 596, 82).fill(green);
      doc
        .font("bold")
        .fontSize(16)
        .fillColor("white")
        .text("Мој преглед", 52, 28);
      doc
        .fontSize(10)
        .text("ДЕМО   /   НЕВАЖЕЧКИ УПАТ", 300, 32, {
          width: 240,
          align: "right",
        });
      doc
        .fontSize(10)
        .fillColor(green)
        .text("Само за тестирање  ·  Без медицинска важност", 52, 99);
      doc.font("body").fontSize(11).fillColor(ink);
      doc.y = 140;
    }
    heading();
    doc.on("pageAdded", heading);
    doc.font("bold").fontSize(22).text("Упат за специјалистички преглед");
    doc
      .font("body")
      .fontSize(10)
      .text("Демо упат бр. " + o.id + "    /    " + o.issued.replace("T", " "))
      .moveDown(2);
    for (const [label, value] of [
      ["Пациент", patient],
      ["Матичен лекар", o.doctor + " · " + o.clinic + ", " + o.city],
      ["Упат до", o.specialist],
      ["Образложение од лекарот", o.note],
    ]) {
      doc.font("bold").fontSize(11).fillColor(green).text(label).moveDown(0.35);
      doc
        .font("body")
        .fontSize(11)
        .fillColor(ink)
        .text(value, { lineGap: 3 })
        .moveDown(1.2);
    }
    doc.end();
  });
}
