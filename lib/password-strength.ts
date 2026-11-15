/**
 * Password strength, estimated in the browser while the user types.
 *
 * Deliberately small and dependency-free: it rewards length and variety, and
 * penalises the patterns attackers try first (common passwords, repeats,
 * sequences, keyboard rows, and the user's own name or email). It is advice
 * for the signup form, not a security boundary — the API enforces the minimum
 * length on its own.
 */

export type PasswordScore = 0 | 1 | 2 | 3 | 4;

export type PasswordLabel = "Too weak" | "Weak" | "Fair" | "Good" | "Strong";

export interface PasswordChecks {
  length8: boolean;
  lowerUpper: boolean;
  number: boolean;
  symbol: boolean;
  notCommon: boolean;
  notPersonal: boolean;
}

export interface PasswordStrength {
  score: PasswordScore;
  label: PasswordLabel;
  checks: PasswordChecks;
  feedback: string[];
}

/** Lowest score the signup form accepts. */
export const MIN_ACCEPTED_SCORE: PasswordScore = 2;

export const PASSWORD_LABELS: Record<PasswordScore, PasswordLabel> = {
  0: "Too weak",
  1: "Weak",
  2: "Fair",
  3: "Good",
  4: "Strong",
};

// Compared after lower-casing. Kept short on purpose: the pattern checks catch
// most variations ("password1!", "qwerty2024").
const COMMON_PASSWORDS = new Set([
  "123456", "1234567", "12345678", "123456789", "1234567890", "12345", "1234",
  "111111", "000000", "123123", "654321", "666666", "121212", "112233", "7777777",
  "88888888", "987654321", "123321", "159753", "147258369",
  "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd",
  "p@ssword", "pass1234", "password!", "letmein", "letmein1", "welcome", "welcome1",
  "welcome123", "qwerty", "qwerty1", "qwerty12", "qwerty123", "qwertyuiop",
  "asdfgh", "asdfghjkl", "zxcvbnm", "1q2w3e4r", "1q2w3e", "q1w2e3r4", "1qaz2wsx",
  "zaq12wsx", "abc123", "abcd1234", "abcdef", "abc12345", "iloveyou", "iloveyou1",
  "admin", "admin123", "administrator", "root", "toor", "login", "master",
  "monkey", "dragon", "football", "baseball", "soccer", "cricket", "sunshine",
  "princess", "shadow", "superman", "batman", "starwars", "pokemon", "minecraft",
  "fortnite", "gamer", "gamer123", "gaming", "playtest", "tester", "tester123",
  "grogu", "grogu123", "babyyoda", "mandalorian", "trustno1", "freedom", "whatever",
  "hello123", "hello", "secret", "secret123", "changeme", "default", "guest",
  "india123", "india@123", "computer", "internet", "michael", "jordan23",
  "charlie", "jennifer", "hunter2", "killer", "flower", "lovely", "ninja",
]);

const SEQUENCES = [
  "abcdefghijklmnopqrstuvwxyz",
  "0123456789",
  "qwertyuiop",
  "asdfghjkl",
  "zxcvbnm",
  "1qaz2wsx3edc",
];

/** Runs of 4+ consecutive characters from a known sequence, either direction. */
function hasSequence(lower: string): boolean {
  for (const seq of SEQUENCES) {
    const reversed = [...seq].reverse().join("");
    for (let i = 0; i + 4 <= seq.length; i += 1) {
      if (lower.includes(seq.slice(i, i + 4)) || lower.includes(reversed.slice(i, i + 4))) {
        return true;
      }
    }
  }
  return false;
}

/** The same character four or more times in a row ("aaaa", "1111"). */
function hasRepeat(value: string): boolean {
  return /(.)\1{3,}/.test(value);
}

/** Strips trailing digits/symbols so "password2024!" matches "password". */
function baseWord(lower: string): string {
  return lower.replace(/[^a-z]+$/g, "").replace(/^[^a-z]+/g, "");
}

function isCommon(lower: string): boolean {
  if (COMMON_PASSWORDS.has(lower)) return true;
  const base = baseWord(lower);
  // Leetspeak undone, so "p4ssw0rd" reads as "password".
  const unleet = lower
    .replace(/[@4]/g, "a")
    .replace(/3/g, "e")
    .replace(/[1!]/g, "i")
    .replace(/0/g, "o")
    .replace(/[$5]/g, "s");
  return (
    (base.length >= 4 && COMMON_PASSWORDS.has(base)) ||
    COMMON_PASSWORDS.has(unleet) ||
    COMMON_PASSWORDS.has(baseWord(unleet))
  );
}

/** Words from the user's name and email (local part) that are worth checking. */
function personalTokens(context: string[]): string[] {
  const tokens = new Set<string>();
  for (const raw of context) {
    if (!raw) continue;
    const value = raw.toLowerCase().trim();
    const local = value.includes("@") ? value.split("@")[0] : value;
    for (const part of local.split(/[^a-z0-9]+/)) {
      if (part.length >= 3) tokens.add(part);
    }
  }
  return [...tokens];
}

export function scorePassword(password: string, context: string[] = []): PasswordStrength {
  const lower = password.toLowerCase();
  const personal = personalTokens(context);

  const checks: PasswordChecks = {
    length8: password.length >= 8,
    lowerUpper: /[a-z]/.test(password) && /[A-Z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
    notCommon: password.length > 0 && !isCommon(lower),
    notPersonal: !personal.some((token) => lower.includes(token)),
  };

  const feedback: string[] = [];

  if (password.length === 0) {
    return { score: 0, label: PASSWORD_LABELS[0], checks, feedback };
  }

  // Length carries most of the weight; variety adds a little on top.
  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (password.length >= 16) points += 1;
  const variety = [checks.lowerUpper, checks.number, checks.symbol].filter(Boolean).length;
  points += variety >= 2 ? 1 : 0;
  points += variety === 3 ? 1 : 0;

  const repeat = hasRepeat(password);
  const sequence = hasSequence(lower);
  if (repeat) points -= 1;
  if (sequence) points -= 1;

  let score = Math.max(0, Math.min(4, points)) as PasswordScore;

  // Hard caps: these are guessed in the first seconds of an attack.
  if (!checks.length8) score = Math.min(score, 1) as PasswordScore;
  if (!checks.notCommon) score = 0;
  if (!checks.notPersonal) score = Math.min(score, 1) as PasswordScore;

  if (!checks.length8) feedback.push("Use at least 8 characters.");
  if (!checks.notCommon) feedback.push("This is a very common password — pick something less guessable.");
  if (!checks.notPersonal) feedback.push("Don't include your name or email.");
  if (repeat) feedback.push("Avoid repeating the same character.");
  if (sequence) feedback.push("Avoid sequences like \"1234\", \"abcd\" or \"qwerty\".");
  if (checks.length8 && password.length < 12 && score < 3) {
    feedback.push("Longer is stronger — try a short phrase of a few words.");
  }
  if (variety < 2) feedback.push("Mix in capitals, numbers or symbols.");

  return { score, label: PASSWORD_LABELS[score], checks, feedback };
}
