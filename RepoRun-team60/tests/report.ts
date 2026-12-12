import { db } from "../lib/db";
import { generate } from "../lib/ai";
import { free } from "../lib/slots";
import assert from "node:assert/strict";
async function test() {
  const a = await db.appointment.create({
    data: {
      doctorId: 6,
      patientId: 1,
      slot: (await free(6, 1))[0],
      urgent: false,
      report: { create: { status: "Обработка" } },
      form: {
        create: { symptoms: "Главоболка", details: "Два дена", drugs: "Нема" },
      },
    },
  });
  try {
    await generate(a.id, true);
    assert(
      (
        await db.aIReport.findUniqueOrThrow({ where: { appointmentId: a.id } })
      ).body.includes("нерегулиран крвен притисок"),
    );
    console.log("report OK");
  } finally {
    await db.appointment.delete({ where: { id: a.id } });
  }
}
test();
