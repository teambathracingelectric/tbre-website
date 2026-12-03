import assert from "node:assert/strict";
import { test } from "node:test";
import { isChristmasSeason, isXmasOn } from "./season.ts";

const day = (m: number, d: number) => new Date(2026, m - 1, d, 12);

test("the season runs from 1 December to 6 January", () => {
  assert.equal(isChristmasSeason(day(11, 30)), false);
  assert.equal(isChristmasSeason(day(12, 1)), true);
  assert.equal(isChristmasSeason(day(12, 31)), true);
  assert.equal(isChristmasSeason(day(1, 6)), true);
  assert.equal(isChristmasSeason(day(1, 7)), false);
  assert.equal(isChristmasSeason(day(7, 1)), false);
});

test("?xmas=on shows it out of season and ?xmas=off hides it in season", () => {
  assert.equal(isXmasOn("on", null, day(7, 1)), true);
  assert.equal(isXmasOn("off", "on", day(12, 10)), false);
});

test("a remembered choice is kept between pages", () => {
  assert.equal(isXmasOn(null, "on", day(7, 1)), true);
  assert.equal(isXmasOn(null, "off", day(12, 10)), false);
});

test("with no choice it follows the season; unknown values are ignored", () => {
  assert.equal(isXmasOn(null, null, day(12, 10)), true);
  assert.equal(isXmasOn("b", null, day(3, 10)), false);
});
