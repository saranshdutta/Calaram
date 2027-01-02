import { describe, expect, it } from "vitest";
import { formatInputDigits, parseDigitsToTime } from "../core/timeInput";

describe("parseDigitsToTime", () => {
  it.each([
    ["7", false, 7, 0],
    ["7", true, 19, 0],
    ["730", false, 7, 30],
    ["730", true, 19, 30],
    ["1145", true, 23, 45],
    ["1145", false, 11, 45],
    ["12", false, 0, 0], // 12 AM is midnight
    ["12", true, 12, 0], // 12 PM is noon
    ["1230", false, 0, 30],
    ["0", false, 0, 0], // 0 reads as 12
    ["905", true, 21, 5],
  ])("%s (PM=%s) -> %i:%i", (digits, pm, h, m) => {
    expect(parseDigitsToTime(digits, pm)).toEqual({ hour24: h, minute: m });
  });

  it.each(["13", "1300", "1360", "2500", "799", "", "12345", "1a"])(
    "rejects %j instead of quietly changing it",
    digits => {
      expect(parseDigitsToTime(digits, false)).toBeNull();
    },
  );
});

describe("formatInputDigits", () => {
  it.each([
    ["", "0"],
    ["7", "7"],
    ["12", "12"],
    ["730", "7:30"],
    ["1145", "11:45"],
  ])("%j -> %s", (digits, shown) => {
    expect(formatInputDigits(digits)).toBe(shown);
  });
});
