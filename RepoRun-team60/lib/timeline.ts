import { db, log } from "./db";
import { medical } from "./history";
const local = (date: Date) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Skopje",
    dateStyle: "short",
    timeStyle: "short",
  })
    .format(date)
    .replace(" ", "T");
export type TimelineEvent = {
  key: string;
  at: string;
  source: "health" | "form" | "doctor";
  title: string;
  fields: Record<string, string>;
  photo?: number;
  pdf?: number;
};
export async function timeline(patientId: number) {
  const { pin } = await db.patient.findUniqueOrThrow({
    where: { id: patientId },
    select: { pin: true },
  });
  const [records, outcomes, active, saved] = await Promise.all([
    medical.medicalHistory.findMany({ where: { pin } }),
    medical.visitOutcome.findMany({
      where: { pin },
      omit: { pdf: true },
      orderBy: { id: "desc" },
    }),
    db.appointment.findMany({
      where: { patientId },
      select: {
        id: true,
        consent: true,
        archived: true,
        slot: true,
        doctor: { select: { name: true, clinic: true, city: true } },
        form: true,
        photo: { select: { appointmentId: true } },
      },
    }),
    db.savedForm.findMany({ where: { patientId } }),
  ]);
  const events: TimelineEvent[] = records.map((r) => ({
    key: "m" + r.id,
    at: r.date,
    source: "health",
    title: r.diagnosis,
    fields: {
      Проблем: r.symptoms,
      Терапија: r.therapy,
      "Лабораториски наоди": r.labs,
      Алергии: r.allergies,
    },
  }));
  const forms = [
    ...saved.map((s) => ({ ...s, photo: undefined })),
    ...active.flatMap((a) =>
      a.form
        ? [
            {
              visit: a.id,
              submitted: a.consent,
              slot: a.slot,
              archived: a.archived,
              doctor: a.doctor.name,
              clinic: a.doctor.clinic,
              city: a.doctor.city,
              ...a.form,
              photo: a.photo?.appointmentId,
            },
          ]
        : [],
    ),
  ];
  const refs = new Set(forms.map((f) => f.visit));
  const completed = new Set(
    outcomes.filter((o) => o.kind === "complete").map((o) => o.visit),
  );
  const canceled = new Set(
    outcomes.filter((o) => o.kind === "cancel").map((o) => o.visit),
  );
  for (const f of forms) {
    const clinic = f.doctor + " · " + f.clinic + ", " + f.city;
    const status = canceled.has(f.visit)
      ? "Откажан"
      : f.archived
        ? "Завршен"
        : "Активен";
    events.push({
      key: "f" + f.visit,
      at: local(f.submitted),
      source: "form",
      title: "Пополнет прашалник",
      fields: {
        Лекар: clinic,
        Термин: f.slot,
        Статус: status,
        Симптоми: f.symptoms,
        Лекови: f.drugs,
        Опис: f.details,
      },
      photo: f.photo,
    });
    if (f.archived && !completed.has(f.visit))
      events.push({
        key: "a" + f.visit,
        at: local(f.archived),
        source: "doctor",
        title: "Завршен преглед",
        fields: { Лекар: clinic, Термин: f.slot },
      });
  }
  for (const o of outcomes) {
    const restored = o.kind === "restore";
    events.push({
      key: "o" + o.id,
      at: o.issued,
      source: "doctor",
      title: restored
        ? "Повторно активен преглед"
        : o.kind === "cancel"
          ? "Откажан термин"
          : "Завршен преглед",
      fields: {
        Лекар: o.doctor + " · " + o.clinic + ", " + o.city,
        Термин: o.slot,
        Симптоми: o.symptoms,
        Прашалник: refs.has(o.visit) ? "" : "Зачувани се само симптомите.",
        Образложение: restored
          ? "Претходното образложение е повлечено."
          : o.note,
        Дијагноза: restored ? "" : o.diagnosis,
        "Упат до": restored ? "" : o.specialist,
      },
      pdf: !restored && (o.hasPdf || o.specialist) ? o.id : undefined,
    });
  }
  await log("p" + patientId, "Моја историја");
  return events.sort(
    (a, b) =>
      b.at.localeCompare(a.at) ||
      Number(b.source === "doctor") - Number(a.source === "doctor"),
  );
}
