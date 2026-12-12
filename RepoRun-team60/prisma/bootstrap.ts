import { db } from "../lib/db";
import { medical } from "../lib/history";
import { execFileSync } from "node:child_process";
async function main() {
  const empty = (await db.account.count()) === 0;
  const noHistory = (await medical.medicalHistory.count()) === 0;
  if (empty !== noHistory)
    throw Error("Check both database mounts before seeding");
  if (empty) {
    for (const script of ["seed", "examples"])
      execFileSync(
        process.execPath,
        ["--import", "tsx", "prisma/" + script + ".ts"],
        { stdio: "inherit" },
      );
  }
}
main().finally(() => Promise.all([db.$disconnect(), medical.$disconnect()]));
