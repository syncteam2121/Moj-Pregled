import { timeline } from "../../lib/timeline";
import { validateReferral } from "../../lib/upload";
import { medical } from "../../lib/history";
import { decide } from "../../lib/outcomes";
import { referral } from "../../lib/referral";
import { NextRequest, NextResponse, after } from "next/server";
import { db, log } from "../../lib/db";
import { identity, login } from "../../lib/eid";
import { slots, free } from "../../lib/slots";
import { form, urgent } from "../../lib/form";
import { clean } from "../../lib/image";
import { generate } from "../../lib/ai";
import { purge, detail } from "../../lib/visits";
import { z } from "zod";
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const fail = (error = "Немате пристап.", status = 403) =>
  json({ error }, status);
const num = z.number().int().positive();
export async function POST(req: NextRequest) {
  try {
    if (
      req.headers.get("x-demo") !== "1" ||
      (req.headers.has("origin") &&
        (process.env.PUBLIC_ORIGIN
          ? new URL(req.headers.get("origin")!).origin !==
            new URL(process.env.PUBLIC_ORIGIN).origin
          : new URL(req.headers.get("origin")!).host !==
            req.headers.get("host")))
    )
      return fail();
    if (Number(req.headers.get("content-length") || Infinity) > 5400000)
      return fail("Преголема датотека.", 413);
    const multi = req.headers.get("content-type")?.startsWith("multipart/")
      ? await req.formData()
      : null;
    const b = multi ? JSON.parse(String(multi.get("data"))) : await req.json();
    const token = req.cookies.get("eid")?.value || "";
    const actor = await identity(token);
    await purge();
    if (b.op === "login") {
      const session = await login(b.email, b.password);
      if (!session) return fail("Погрешна е-пошта или лозинка.", 400);
      if (actor) await db.session.deleteMany({ where: { token } });
      const r = json(true);
      r.cookies.set("eid", session.token, {
        httpOnly: true,
        sameSite: "strict",
        secure:
          process.env.PUBLIC_ORIGIN?.startsWith("https://") ||
          req.headers.get("x-forwarded-proto") === "https",
        maxAge: 3600,
        path: "/",
      });
      await log(session.actor, "Најава");
      return r;
    }
    if (!actor)
      return b.op === "init"
        ? json({ guest: true })
        : fail("Најавете се повторно.", 401);
    const id = Number(actor.slice(1));
    if (b.op === "logout") {
      await db.session.deleteMany({ where: { token } });
      return json(true);
    }
    if (actor.startsWith("p")) {
      const patient = await db.patient.findUniqueOrThrow({ where: { id } });
      if (b.op === "init") return json({ patient });
      const pin = patient.pin;
      if (b.op === "timeline") return json(await timeline(id));
      if (b.op === "myPhoto") {
        const visit = num.parse(b.id);
        const a = await db.appointment.findUniqueOrThrow({
          where: { id: visit, patientId: id },
          select: { photo: true },
        });
        if (!a.photo) return fail("Сликата веќе не е достапна.", 404);
        await log(actor, "Приложена слика", visit);
        return json(
          "data:image/jpeg;base64," +
            Buffer.from(a.photo.data).toString("base64"),
        );
      }
      if (b.op === "messages") {
        const rows = await medical.visitOutcome.findMany({
          where: { pin },
          orderBy: [{ issued: "desc" }, { id: "desc" }],
          select: {
            id: true,
            kind: true,
            issued: true,
            slot: true,
            doctor: true,
            seen: true,
            note: true,
            specialist: true,
            hasPdf: true,
            diagnosis: true,
          },
        });
        return json(
          rows.map((r) =>
            r.kind === "restore"
              ? {
                  ...r,
                  diagnosis: "",
                  note: "Прегледот е повторно активен. Претходното образложение е повлечено.",
                }
              : r,
          ),
        );
      }
      if (b.op === "seen") {
        const message = num.parse(b.id);
        await medical.visitOutcome.update({
          where: { id: message, pin },
          data: { seen: true },
        });
        await log(actor, "Прочитана порака", message);
        return json(true);
      }
      if (b.op === "pdf") {
        const doc = await medical.visitOutcome.findUniqueOrThrow({
          where: {
            id: num.parse(b.id),
            pin,
            kind: "cancel",
            OR: [{ hasPdf: true }, { specialist: { not: "" } }],
          },
        });
        await log(actor, "Преземен упат", doc.id);
        return new NextResponse(
          new Uint8Array(doc.pdf ?? (await referral(doc, patient.name))),
          {
            headers: {
              "Content-Type": "application/pdf",
              "X-Content-Type-Options": "nosniff",
              "Content-Disposition":
                "attachment; filename=upat-" + doc.id + ".pdf",
              "Cache-Control": "private, no-store",
            },
          },
        );
      }
      if (b.op === "doctor" || b.op === "slots") {
        const code = z
          .string()
          .regex(/^\d{3}$/)
          .parse(b.code);
        const recent = await db.auditLog.count({
          where: {
            actor,
            action: "Проверка на шифра",
            time: { gte: new Date(Date.now() - 60000) },
          },
        });
        if (recent >= 15)
          return fail("Премногу проверки. Обидете се по една минута.", 429);
        await log(actor, "Проверка на шифра");
        const doctor = await db.doctor.findUnique({
          where: { code },
          select: { id: true, name: true, city: true, clinic: true },
        });
        if (b.op === "slots")
          return doctor ? json(await free(doctor.id, id)) : fail();
        return json({
          doctor: doctor
            ? { name: doctor.name, city: doctor.city, clinic: doctor.clinic }
            : null,
        });
      }
      if (b.op !== "book") return fail();
      const f = form.parse(b);
      if (f.pin !== patient.pin || f.name !== patient.name) return fail();
      const file = multi?.get("photo");
      let data: Uint8Array<ArrayBuffer> | undefined;
      try {
        if (file instanceof File) data = new Uint8Array(await clean(file));
      } catch {
        return fail("Изберете исправна JPG или PNG слика до 5 МБ.", 400);
      }
      const a = await db.$transaction(async (tx) => {
        const d = await tx.doctor.findUniqueOrThrow({
          where: { code: f.code },
          include: { hours: true },
        });
        if (!d.hours || !slots(d.hours).includes(f.slot)) throw Error("slot");
        return tx.appointment.create({
          data: {
            slot: f.slot,
            doctorId: d.id,
            patientId: id,
            urgent: urgent(f.symptoms + " " + f.details),
            form: {
              create: {
                symptoms: f.symptoms,
                details: f.details,
                drugs: f.drugs,
              },
            },
            photo: data ? { create: { data } } : undefined,
            report: { create: { status: "Обработка" } },
          },
        });
      });
      after(() => generate(a.id));
      return json(true);
    }
    const doctorId = id;
    if (b.op === "init")
      return json({
        doctor: await db.doctor.findUniqueOrThrow({
          where: { id },
          include: { hours: true },
        }),
      });
    if (b.op === "hours") {
      const h = z
        .object({
          start: z.number().int().min(0).multipleOf(10),
          end: z.number().int().max(1440).multipleOf(10),
          days: z.string().regex(/^[0-6]{1,7}$/),
        })
        .refine((h) => h.end > h.start)
        .parse(b);
      return json(
        await db.workingHours.update({ where: { doctorId }, data: h }),
      );
    }
    if (b.op === "list") {
      const { date, name, pin, archive, only } = z
        .object({
          date: z.string().max(10),
          name: z.string().max(80),
          pin: z.string().regex(/^\d{0,13}$/),
          archive: z.boolean(),
          only: z.boolean(),
        })
        .parse(b);
      await log(actor, archive ? "Архива" : "Термини");
      const rows = await db.appointment.findMany({
        where: {
          doctorId,
          archived: archive ? { not: null } : null,
          slot: { startsWith: date },
          urgent: only || undefined,
          patient: { pin: pin || undefined },
        },
        include: { patient: true, form: true, report: true },
        orderBy: { slot: "asc" },
      });
      return json(
        rows
          .filter((a) =>
            a.patient.name.toLowerCase().includes(name.toLowerCase()),
          )
          .map((a) => ({
            id: a.id,
            slot: a.slot,
            name: a.patient.name,
            pin: "•••••••••" + a.patient.pin.slice(-4),
            urgent: a.urgent,
            summary: (a.report?.body
              ? JSON.parse(a.report.body)[8] || JSON.parse(a.report.body)[0]
              : a.form?.symptoms
            )?.slice(0, 100),
            status: a.report?.status,
          })),
      );
    }
    const visit = num.parse(b.id);
    const where = { id: visit, doctorId };
    if (b.op === "detail") return json(await detail(actor, visit));
    if (b.op === "decision") {
      let pdf;
      if (multi) {
        try {
          const file = multi.get("referral");
          if (b.kind !== "cancel" || !(file instanceof File)) throw Error();
          pdf = await validateReferral(file);
        } catch {
          return fail(
            "Изберете исправен PDF до 5 МБ, без лозинка, скрипти или вградени датотеки.",
            400,
          );
        }
      }
      decide(doctorId, visit, b, pdf);
      return json(true);
    }
    if (b.op === "retry") {
      await db.appointment.update({
        where: { ...where, archived: null },
        data: { report: { update: { status: "Обработка" } } },
      });
      after(() => generate(visit));
      return json(true);
    }
    return fail();
  } catch (e: any) {
    if (["P2002", "P2034", "P1008"].includes(e.code) || e.message === "slot")
      return fail("Терминот не е слободен. Изберете друг.", 409);
    if (e.message === "missing") return fail();
    if (e.message === "late")
      return fail("Терминот веќе започна. Освежете го прегледот.", 400);
    if (e.message === "early")
      return fail(
        "Прегледот не може да се заврши пред почетокот на терминот.",
        400,
      );
    if (e.message === "closed")
      return fail("Статусот е променет. Освежете ја листата.", 409);
    if (e.code === "P2025") return fail();
    return fail("Проверете ги внесените податоци.", 400);
  }
}
