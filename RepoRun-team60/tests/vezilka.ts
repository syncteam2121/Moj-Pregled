import assert from "node:assert/strict";
import { scrub, summarize } from "../lib/vezilka";
async function test() {
  assert(
    !/Петар|Николов|@|9900000000001/.test(
      scrub("Петар Николов petar@example.com 9900000000001", ["Петар Николов"]),
    ),
  );
  const row = {
    date: "2024-05-14",
    symptoms: "повреда",
    diagnosis: "повреда на менискус",
    therapy: "операција на колено",
    labs: "",
    allergies: "",
    doctor: "",
    note: "",
    status: "",
    slot: "",
    specialist: "",
  };
  const current = {
    symptoms: "Болка во коленото",
    details: "Тешко одам.",
    drugs: "Нема",
  };
  process.env.VEZILKA_API_KEY = "test";
  global.fetch = async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              highlights: ["Невистинит податок"],
              related: [1],
            }),
          },
        },
      ],
    });
  const r = await summarize(current, [row], []);
  assert.deepEqual(r.similar, [0]);
  assert.equal(r.summary, "Болка во коленото. Тешко одам.");
  await assert.rejects(summarize(current, [], []));
  console.log("Vezilka validation OK");
}
test();
