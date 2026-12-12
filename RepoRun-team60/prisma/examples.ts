import { db } from "../lib/db";
import { free } from "../lib/slots";
import { generate } from "../lib/ai";
import { urgent } from "../lib/form";
async function seed() {
  for (const [i, symptoms] of [
    "Главоболка",
    "Кивање",
    "Болка во градите",
    "Мигрена и главоболка",
    "Кашлица",
  ].entries()) {
    const patientId = i + 1,
      doctorId = i === 4 ? 2 : 1;
    if (await db.appointment.findFirst({ where: { doctorId, patientId } }))
      continue;
    const a = await db.appointment.create({
      data: {
        doctorId,
        patientId,
        slot: (await free(doctorId, patientId))[0],
        urgent: urgent(symptoms),
        form: {
          create: {
            symptoms,
            details: symptoms + " од вчера, особено навечер.",
            drugs: "Не пијам лекови",
          },
        },
        report: { create: { status: "Обработка" } },
      },
    });
    await generate(a.id, true);
  }
}
seed();
