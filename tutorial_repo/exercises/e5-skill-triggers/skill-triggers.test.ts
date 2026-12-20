import assert from "node:assert/strict";
import { test } from "node:test";
import { load } from "../load";

const { matchSkills, parseTriggers } = await load<
  typeof import("./skill-triggers")
>(import.meta.dirname, "skill-triggers.ts");

const skill = (line: string) =>
  `---\nname: x\n${line}\ndescription: y\n---\nDo it.\n`;

test("reads a list of triggers", () => {
  assert.deepEqual(
    parseTriggers(skill("triggers: Minutes,  meeting notes ,회의록")),
    ["minutes", "meeting notes", "회의록"],
  );
});

test("ignores quotes and empty entries", () => {
  assert.deepEqual(parseTriggers(skill(`triggers: "a b", , 'c',`)), [
    "a b",
    "c",
  ]);
});

test("understands Windows line endings", () => {
  const text = skill("triggers: one, two").replaceAll("\n", "\r\n");
  assert.deepEqual(parseTriggers(text), ["one", "two"]);
});

test("looks only in the header", () => {
  assert.deepEqual(
    parseTriggers(skill("other: z") + "triggers: no, never\n"),
    [],
  );
  assert.deepEqual(parseTriggers("no header\ntriggers: no"), []);
});

const skills = [
  { name: "email", triggers: ["email", "reply"] },
  { name: "minutes", triggers: ["minutes", "meeting", "회의록"] },
  { name: "nothing", triggers: [] },
];

test("finds skills by trigger, in any case", () => {
  assert.deepEqual(matchSkills("Write the MINUTES please", skills), [
    "minutes",
  ]);
  assert.deepEqual(matchSkills("어제 회의록 정리해 줘", skills), ["minutes"]);
  assert.deepEqual(matchSkills("hello", skills), []);
});

test("puts the best match first", () => {
  const message = "Send the minutes of the meeting by email";
  assert.deepEqual(matchSkills(message, skills), ["minutes", "email"]);
});
