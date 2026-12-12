import { PrismaClient } from "@demo/history";
import { db } from "./db";
const g = globalThis as typeof globalThis & { medical?: PrismaClient };
export const medical = (g.medical ??= new PrismaClient());
export async function history(patientId: number) {
  const { pin } = await db.patient.findUniqueOrThrow({
    where: { id: patientId },
    select: { pin: true },
  });
  const base = await medical.medicalHistory.findMany({
    where: { pin },
    orderBy: { date: "desc" },
    select: {
      date: true,
      symptoms: true,
      diagnosis: true,
      therapy: true,
      labs: true,
      allergies: true,
    },
  });

  const notes = await medical.visitOutcome.findMany({
    where: { pin, kind: { not: "restore" } },
    orderBy: { id: "desc" },
    omit: { pdf: true },
  });
  return [
    ...notes.map((n) => ({
      date: n.issued.slice(0, 10),
      symptoms: n.symptoms,
      diagnosis: n.diagnosis || "Не е зададена",
      therapy: "Нема податоци",
      labs: "Нема податоци",
      allergies: "Нема податоци",
      status:
        n.kind === "cancel" ? "Откажан термин без преглед" : "Завршен преглед",
      note: [n.note, n.hasPdf ? "Приложен е упат (PDF)." : ""]
        .filter(Boolean)
        .join(" "),
      specialist: n.specialist,
      doctor: n.doctor,
      slot: n.slot,
    })),
    ...base.map((h) => ({
      ...h,
      status: "",
      note: "",
      specialist: "",
      doctor: "",
      slot: "",
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}
