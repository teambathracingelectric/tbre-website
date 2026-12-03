/** The Christmas designs that can be previewed with `?xmas=a`, `?xmas=b` or `?xmas=c`. */
export const XMAS_VARIANTS = ["a", "b", "c"] as const;
export type XmasVariant = (typeof XMAS_VARIANTS)[number];

/** The design shown during the season when nobody has asked for a particular one. */
export const DEFAULT_XMAS_VARIANT: XmasVariant = "a";

/** The theme runs from 1 December to 6 January (Twelfth Night), in the visitor's local time. */
export function isChristmasSeason(date: Date): boolean {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 6);
}

export function isXmasVariant(value: unknown): value is XmasVariant {
  return (XMAS_VARIANTS as readonly unknown[]).includes(value);
}

/**
 * Which design to show, or null for none.
 * `?xmas=a|b|c` picks a design (and works outside the season, for previews),
 * `?xmas=off` turns it off, and `stored` is the choice remembered from earlier in the visit.
 */
export function resolveXmasVariant(
  param: string | null,
  stored: string | null,
  date: Date,
): XmasVariant | null {
  if (param === "off") return null;
  if (isXmasVariant(param)) return param;
  if (stored === "off") return null;
  if (isXmasVariant(stored)) return stored;
  return isChristmasSeason(date) ? DEFAULT_XMAS_VARIANT : null;
}
