import { db } from "../lib/db";
import { free } from "../lib/slots";
import assert from "node:assert/strict";
async function test() {
  const slot = (await free(6, 10)).at(-1)!;
  const results = await Promise.allSettled(
    [9, 10].map((patientId) =>
      db.appointment.create({
        data: { slot, doctorId: 6, patientId, urgent: false },
      }),
    ),
  );
  for (const r of results)
    if (r.status === "fulfilled")
      await db.appointment.delete({ where: { id: r.value.id } });
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert(
    results.some((r) => r.status === "rejected" && r.reason.code === "P2002"),
  );
  console.log("race OK");
}
test();
