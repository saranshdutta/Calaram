/**
 * Calculator-style time entry: digits are typed left to right and read as a
 * clock time. "7" = 7:00, "730" = 7:30, "1145" = 11:45.
 */

/** "730" -> "7:30", "12" -> "12", "" -> "0" (what the big display shows while typing). */
export function formatInputDigits(digits: string): string {
  if (!digits) return "0";
  if (digits.length <= 2) return digits;
  if (digits.length === 3) return `${digits.slice(0, 1)}:${digits.slice(1)}`;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

/**
 * Read typed digits plus the AM/PM toggle as a 24-hour time.
 * Returns null when the digits are not a real time (hour above 12, minute above 59),
 * so the UI can shake instead of quietly saving a different time.
 * "0" and "00" are read as 12.
 */
export function parseDigitsToTime(digits: string, isPM: boolean): { hour24: number; minute: number } | null {
  if (!/^\d{1,4}$/.test(digits)) return null;

  let hrs: number;
  let mins: number;
  if (digits.length <= 2) {
    hrs = parseInt(digits, 10);
    mins = 0;
  } else if (digits.length === 3) {
    hrs = parseInt(digits.slice(0, 1), 10);
    mins = parseInt(digits.slice(1), 10);
  } else {
    hrs = parseInt(digits.slice(0, 2), 10);
    mins = parseInt(digits.slice(2), 10);
  }

  if (hrs > 12 || mins > 59) return null;
  if (hrs === 0) hrs = 12;

  let hour24 = hrs;
  if (isPM && hrs < 12) hour24 += 12;
  if (!isPM && hrs === 12) hour24 = 0;
  return { hour24, minute: mins };
}
