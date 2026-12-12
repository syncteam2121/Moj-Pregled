import { db } from "./db";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
export async function hash(
  password: string,
  salt = randomBytes(16).toString("hex"),
) {
  const key = (await derive(password, salt, 64)) as Buffer;
  return salt + ":" + key.toString("hex");
}
export async function login(email: unknown, password: unknown) {
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    email.length > 254 ||
    password.length > 128 ||
    !password
  )
    return null;
  const account = await db.account.findUnique({
    where: { email: email.trim().toLowerCase() },
    include: { patient: true, doctor: true },
  });
  const candidate = await hash(password, account?.hash.split(":")[0]);
  if (
    !account ||
    !timingSafeEqual(Buffer.from(candidate), Buffer.from(account.hash))
  )
    return null;
  const actor = account.patient
    ? "p" + account.patient.id
    : account.doctor
      ? "d" + account.doctor.id
      : null;
  if (!actor) return null;
  return db.session.create({
    data: {
      actor,
      token: randomBytes(32).toString("hex"),
      expires: new Date(Date.now() + 3600000),
    },
  });
}
export async function identity(token: string) {
  const s = await db.session.findUnique({ where: { token } });
  return s && s.expires > new Date() ? s.actor : null;
}
