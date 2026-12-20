import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { load } from "../load";

const { mapLimit } = await load<typeof import("./map-limit")>(
  import.meta.dirname,
  "map-limit.ts",
);

test("keeps the order of the items", async () => {
  const work = async (ms: number) => {
    await sleep(ms);
    return String(ms);
  };
  assert.deepEqual(await mapLimit([30, 1, 10], 3, work), ["30", "1", "10"]);
});

test("never runs more than the limit, but uses all of it", async () => {
  let running = 0;
  let most = 0;
  await mapLimit([1, 2, 3, 4, 5, 6, 7], 3, async () => {
    most = Math.max(most, ++running);
    await sleep(5);
    running--;
    return "";
  });
  assert.equal(most, 3);
});

test("starts the next item as soon as one is done", async () => {
  // One slow item must not hold up the others.
  const order: string[] = [];
  await mapLimit(["slow", "a", "b", "c"], 2, async (name) => {
    await sleep(name === "slow" ? 60 : 2);
    order.push(name);
    return name;
  });
  assert.deepEqual(order, ["a", "b", "c", "slow"]);
});

test("a failed item does not stop the others", async () => {
  const results = await mapLimit([1, 2, 3], 2, async (n) => {
    if (n === 2) throw new Error("boom");
    return `ok ${n}`;
  });
  assert.deepEqual(results, ["ok 1", "Error: boom", "ok 3"]);
});

test("works with nothing to do, and with fewer items than the limit", async () => {
  assert.deepEqual(await mapLimit([], 3, async () => "x"), []);
  assert.deepEqual(await mapLimit([1], 3, async () => "x"), ["x"]);
});
