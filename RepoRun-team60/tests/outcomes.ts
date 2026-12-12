import { db } from "../lib/db";
import { history, medical } from "../lib/history";
import { decide } from "../lib/outcomes";
import { free } from "../lib/slots";
import { generate } from "../lib/ai";
import { validateReferral } from "../lib/upload";
import { PDFDocument } from "pdf-lib";
import assert from "node:assert/strict";

async function test() {
  assert(
    process.env.DATABASE_URL?.endsWith("/test-accounts.db") &&
      process.env.HISTORY_URL?.endsWith("/test-history.db"),
    "Use test databases only",
  );
  const doctorId = 10,
    patientId = 9;
  const slot = (await free(doctorId, patientId)).at(-1)!;
  async function book(slot: string, patient = patientId) {
    return db.appointment.create({
      data: {
        doctorId,
        patientId: patient,
        slot,
        urgent: false,
        form: {
          create: {
            symptoms: "Болка во коленото",
            details: "Два дена",
            drugs: "Нема",
          },
        },
        report: { create: { status: "Обработка" } },
      },
    });
  }
  const a = await book(slot);
  const before = await medical.visitOutcome.count();
  assert.throws(() => decide(9, a.id, { kind: "finish" }));
  decide(10, a.id, { kind: "finish" });
  assert(
    (await db.appointment.findUniqueOrThrow({ where: { id: a.id } })).archived,
  );
  assert(!(await free(doctorId, patientId)).includes(slot));
  decide(10, a.id, { kind: "restore" });
  assert.equal(await medical.visitOutcome.count(), before);
  const cancel = {
    kind: "cancel",
    note: "Приложен е демо упат за преглед на коленото.",
  };
  assert.throws(() => decide(9, a.id, cancel));
  assert.throws(() => decide(10, a.id, { ...cancel, note: " " }));
  assert.throws(() => decide(10, a.id, { kind: "complete", note: "Тест" }));
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const upload = await validateReferral(
    new File([new Uint8Array(await pdf.save())], "test.pdf"),
  );
  await assert.rejects(validateReferral(new File(["bad"], "bad.pdf")));
  decide(10, a.id, cancel, upload);
  assert.throws(() => decide(10, a.id, cancel));
  assert((await free(doctorId, patientId)).includes(slot));
  const b = await book(slot, 8);
  const message = await medical.visitOutcome.findFirstOrThrow({
    where: { visit: a.id },
  });
  assert.equal(message.pin, "9900000000009");
  assert.equal(message.seen, false);
  assert.deepEqual(Buffer.from(message.pdf!), upload);
  assert((await history(9))[0].note.includes("упат (PDF)"));
  assert(!(await history(8)).some((h) => h.note === cancel.note));
  const c = await book("2026-01-01T08:00");
  assert.throws(() => decide(10, c.id, cancel));
  const complete = {
    kind: "complete",
    note: "Тест образложение",
    diagnosis: "Тест дијагноза",
  };
  decide(10, c.id, complete);
  assert((await history(9)).some((h) => h.diagnosis === complete.diagnosis));
  const next = await book((await free(10, 9))[0]);
  await generate(next.id, true);
  const report = await db.aIReport.findUniqueOrThrow({
    where: { appointmentId: next.id },
  });
  assert(
    report.body.includes(complete.diagnosis) &&
      report.body.includes("упат (PDF)"),
  );
  decide(10, c.id, { kind: "restore" });
  assert(!(await history(9)).some((h) => h.diagnosis === complete.diagnosis));
  decide(10, c.id, { kind: "complete", note: "Без дијагноза" });
  assert.equal((await history(9))[0].note, "Без дијагноза");
  console.log("outcomes OK", b.id);
}
test();
