/** The theme runs from 1 December to 6 January (Twelfth Night), in the visitor's local time. */
export function isChristmasSeason(date: Date): boolean {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 6);
}

/**
 * Whether to show the Christmas theme.
 * `?xmas=on` shows it (even out of season, for previews), `?xmas=off` hides it,
 * and `stored` is that choice remembered from earlier in the visit.
 */
export function isXmasOn(
  param: string | null,
  stored: string | null,
  date: Date,
): boolean {
  if (param === "on" || param === "off") return param === "on";
  if (stored === "on" || stored === "off") return stored === "on";
  return isChristmasSeason(date);
}
