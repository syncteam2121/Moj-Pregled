import { db } from "./db";
import type { WorkingHours } from "@demo/accounts";
export const clock = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") +
  ":" +
  String(m % 60).padStart(2, "0");
export const now = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Skopje",
    dateStyle: "short",
    timeStyle: "short",
  })
    .format(new Date())
    .replace(" ", "T");
export function slots(h: WorkingHours) {
  const start = now(),
    result: string[] = [];
  for (let i = 0; i < 30; i++) {
    const date = new Date(start.slice(0, 10) + "T00:00Z");
    date.setUTCDate(date.getUTCDate() + i);
    if (h.days.includes(String(date.getUTCDay())))
      for (let m = h.start; m + 10 <= h.end; m += 10) {
        const s = date.toISOString().slice(0, 10) + "T" + clock(m);
        if (s > start) result.push(s);
      }
  }
  return result;
}
export async function free(doctorId: number, patientId: number) {
  const hours = await db.workingHours.findUniqueOrThrow({
    where: { doctorId },
  });
  const taken = new Set(
    (
      await db.appointment.findMany({
        where: { OR: [{ doctorId }, { patientId }], slot: { gte: now() } },
        select: { slot: true },
      })
    ).map((a) => a.slot),
  );
  return slots(hours).filter((s) => !taken.has(s));
}
