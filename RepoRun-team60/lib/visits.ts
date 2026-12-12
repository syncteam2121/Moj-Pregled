import { saveFormSQL } from "./saveForm";
import { db, log } from "./db";
import { now } from "./slots";
import { history, medical } from "./history";
export async function purge() {
  const cutoff = new Date(Date.now() - 30 * 86400000);
  const where = { archived: { lte: cutoff } };
  if (!(await db.appointment.findFirst({ where, select: { id: true } })))
    return;
  await db.$transaction([
    db.$executeRawUnsafe(
      saveFormSQL + " WHERE a.archived<=?",
      cutoff.getTime(),
    ),
    db.appointment.deleteMany({ where }),
  ]);
}
export async function detail(actor: string, id: number) {
  if (!/^d\d+$/.test(actor)) throw Error();
  const a = await db.appointment.findUniqueOrThrow({
    where: { id, doctorId: Number(actor.slice(1)) },
    include: { patient: true, form: true, report: true, photo: true },
  });
  await log(actor, "Извештај и прилози", id);
  return {
    ...a,
    canCancel: a.slot > now(),
    outcome: a.archived
      ? await medical.visitOutcome.findFirst({
          where: { visit: id, pin: a.patient.pin, kind: "complete" },
          select: { note: true, diagnosis: true },
        })
      : null,
    photo: a.photo
      ? "data:image/jpeg;base64," + Buffer.from(a.photo.data).toString("base64")
      : null,
    history: a.archived ? null : await history(a.patientId),
  };
}
