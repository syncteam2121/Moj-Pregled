import assert from "node:assert/strict";
import { identity, login } from "../lib/eid";
import { db } from "../lib/db";
import { history, medical } from "../lib/history";
async function test() {
  assert.equal(await db.account.count(), 20);
  assert.equal(await medical.medicalHistory.count(), 12);
  for (const [
    i,
    name,
  ] of "petar marija besnik ivana stefan biljana dragan teuta nikola vesna"
    .split(" ")
    .entries()) {
    const id = i + 1;
    const p = await login(
      name + "@example.com",
      "Pacient!" + String(id).padStart(2, "0"),
    );
    const d = await login(
      "lekar" + (100 + id) + "@example.com",
      "Lekar!" + (100 + id),
    );
    assert(p && d);
    assert.equal(await identity(p.token), "p" + id);
    assert.equal(await identity(d.token), "d" + id);
    await db.session.deleteMany({
      where: { token: { in: [p.token, d.token] } },
    });
    const rows = await history(id);
    assert.equal(rows.length, [2, 1, 1, 2, 1, 2, 1, 1, 0, 1][i]);
    assert(!rows.some((r) => "pin" in r));
  }
  assert.equal(await login("petar@example.com", "Pacient!02"), null);
  assert.equal(await login(undefined, undefined), null);
  assert.equal(await identity("invalid"), null);
  console.log("20 accounts, 12 records OK");
}
test();
