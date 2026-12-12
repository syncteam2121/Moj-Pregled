import { saveFormSQL } from "./saveForm";
import { resolve } from "node:path";
import { z } from "zod";
import { now } from "./slots";

const decision = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("cancel"),
    note: z.string().trim().max(2000).default(""),
  }),
  z.object({
    kind: z.literal("complete"),
    note: z.string().trim().min(1).max(2000),
    diagnosis: z.string().trim().max(300).default(""),
  }),
  z.object({ kind: z.literal("restore") }),
  z.object({ kind: z.literal("finish") }),
]);
function file(url: string | undefined) {
  if (!url?.startsWith("file:")) throw Error("database");
  return resolve("prisma", url.slice(5).split("?")[0]);
}
// One SQLite transaction across both files prevents a released slot without a patient notification.
export function decide(
  doctorId: number,
  visit: number,
  input: unknown,
  pdf?: Uint8Array,
) {
  const action = decision.parse(input);
  if (action.kind === "cancel" && !pdf && !action.note) throw Error("empty");
  if (pdf && action.kind !== "cancel") throw Error("invalid");
  const { DatabaseSync } = process.getBuiltinModule(
    "node:sqlite",
  ) as typeof import("node:sqlite");
  const con = new DatabaseSync(file(process.env.DATABASE_URL));
  try {
    con.exec("PRAGMA busy_timeout=4000; PRAGMA foreign_keys=ON");
    con
      .prepare("ATTACH DATABASE ? AS health")
      .run(file(process.env.HISTORY_URL));
    con.exec("BEGIN IMMEDIATE");
    const a = con
      .prepare(
        "SELECT a.slot,a.archived,p.pin,d.name,d.city,d.clinic,q.symptoms FROM Appointment a JOIN Doctor d ON d.id=a.doctorId JOIN Patient p ON p.id=a.patientId JOIN Questionnaire q ON q.appointmentId=a.id WHERE a.id=? AND a.doctorId=?",
      )
      .get(visit, doctorId);
    if (!a) throw Error("missing");
    const issued = now();
    if (action.kind === "finish") {
      if (a.archived !== null) throw Error("closed");
      con
        .prepare("UPDATE Appointment SET archived=? WHERE id=?")
        .run(Date.now(), visit);
    } else if (action.kind === "restore") {
      if (a.archived === null) throw Error("closed");
      con.prepare("UPDATE Appointment SET archived=NULL WHERE id=?").run(visit);
      con
        .prepare(
          "UPDATE health.VisitOutcome SET kind='restore',seen=0,issued=? WHERE visit=? AND pin=? AND kind='complete'",
        )
        .run(issued, visit, a.pin);
    } else {
      if (a.archived !== null) throw Error("closed");
      if (action.kind === "cancel") {
        if (String(a.slot) <= issued) throw Error("late");
        con.prepare(saveFormSQL + " WHERE a.id=?").run(visit);
        con.prepare("DELETE FROM Appointment WHERE id=?").run(visit);
      } else {
        if (String(a.slot) > issued) throw Error("early");
        con
          .prepare("UPDATE Appointment SET archived=? WHERE id=?")
          .run(Date.now(), visit);
      }
      con
        .prepare(
          "INSERT INTO health.VisitOutcome (visit,pin,slot,issued,doctor,clinic,city,kind,symptoms,note,diagnosis,specialist,hasPdf,pdf) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        )
        .run(
          visit,
          a.pin,
          a.slot,
          issued,
          a.name,
          a.clinic,
          a.city,
          action.kind,
          a.symptoms,
          action.note,
          action.kind === "complete" ? action.diagnosis : "",
          "",
          pdf ? 1 : 0,
          pdf ?? null,
        );
    }
    con
      .prepare(
        "INSERT INTO AuditLog (actor,action,target,time) VALUES (?,?,?,?)",
      )
      .run(
        "d" + doctorId,
        {
          finish: "Завршен без порака",
          cancel: "Откажан",
          complete: "Завршен",
          restore: "Вратен",
        }[action.kind],
        visit,
        Date.now(),
      );
    con.exec("COMMIT");
  } finally {
    con.close();
  }
}
