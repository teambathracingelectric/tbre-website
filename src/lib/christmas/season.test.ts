import assert from "node:assert/strict";
import { test } from "node:test";
import { isChristmasSeason, resolveXmasVariant } from "./season.ts";

const day = (m: number, d: number) => new Date(2026, m - 1, d, 12);

test("the season runs from 1 December to 6 January", () => {
  assert.equal(isChristmasSeason(day(11, 30)), false);
  assert.equal(isChristmasSeason(day(12, 1)), true);
  assert.equal(isChristmasSeason(day(12, 31)), true);
  assert.equal(isChristmasSeason(day(1, 6)), true);
  assert.equal(isChristmasSeason(day(1, 7)), false);
  assert.equal(isChristmasSeason(day(7, 1)), false);
});

test("a ?xmas= link picks a design, even out of season", () => {
  assert.equal(resolveXmasVariant("b", null, day(7, 1)), "b");
  assert.equal(resolveXmasVariant("c", "a", day(12, 10)), "c");
});

test("?xmas=off and a remembered 'off' turn it off", () => {
  assert.equal(resolveXmasVariant("off", "b", day(12, 10)), null);
  assert.equal(resolveXmasVariant(null, "off", day(12, 10)), null);
});

test("a remembered design is kept between pages", () => {
  assert.equal(resolveXmasVariant(null, "b", day(12, 10)), "b");
});

test("in season with no choice it shows the default; out of season, nothing", () => {
  assert.equal(resolveXmasVariant(null, null, day(12, 10)), "a");
  assert.equal(resolveXmasVariant("zzz", null, day(3, 10)), null);
});
