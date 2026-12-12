import { db } from "../lib/db";
import { detail } from "../lib/visits";
import assert from "node:assert/strict";
async function test() {
  const { id } = await db.appointment.findFirstOrThrow({
    where: { doctorId: 1, archived: null },
  });
  await assert.rejects(detail("p1", id));
  await assert.rejects(detail("d2", id));
  assert((await detail("d1", id)).history);
  try {
    await db.appointment.update({
      where: { id },
      data: { archived: new Date() },
    });
    assert.equal((await detail("d1", id)).history, null);
  } finally {
    await db.appointment.update({ where: { id }, data: { archived: null } });
  }
  console.log("access OK");
}
test();
