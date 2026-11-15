import { describe, expect, it } from "vitest";

import { MIN_ACCEPTED_SCORE, scorePassword } from "./password-strength";

describe("scorePassword", () => {
  it("scores an empty password as too weak", () => {
    const result = scorePassword("");
    expect(result.score).toBe(0);
    expect(result.label).toBe("Too weak");
    expect(result.feedback).toEqual([]);
  });

  it("caps anything shorter than 8 characters", () => {
    const result = scorePassword("Ab1!xY");
    expect(result.checks.length8).toBe(false);
    expect(result.score).toBeLessThan(MIN_ACCEPTED_SCORE);
    expect(result.feedback).toContain("Use at least 8 characters.");
  });

  it.each(["password", "12345678", "qwerty123", "iloveyou", "grogu123", "Password123", "P@ssw0rd"])(
    "rejects the common password %s",
    (pw) => {
      const result = scorePassword(pw);
      expect(result.checks.notCommon).toBe(false);
      expect(result.score).toBe(0);
    },
  );

  it("rejects common words with digits tacked on", () => {
    expect(scorePassword("sunshine2024").checks.notCommon).toBe(false);
  });

  it("penalises repeated characters", () => {
    const repeated = scorePassword("Kite!aaaaa9");
    const varied = scorePassword("Kite!mzqrv9");
    expect(repeated.score).toBeLessThan(varied.score);
    expect(repeated.feedback.some((f) => f.includes("repeating"))).toBe(true);
  });

  it.each(["Zebra#abcd77", "Zebra#4321mm", "Zebra#asdf77", "Zebra#qwer77"])(
    "penalises the sequence in %s",
    (pw) => {
      const result = scorePassword(pw);
      expect(result.feedback.some((f) => f.includes("sequences"))).toBe(true);
    },
  );

  it("flags passwords containing the user's name or email", () => {
    const context = ["Nibedan Pati", "nibedan.p@example.com"];
    const result = scorePassword("Nibedan#2026xyz", context);
    expect(result.checks.notPersonal).toBe(false);
    expect(result.score).toBeLessThan(MIN_ACCEPTED_SCORE);
  });

  it("ignores context words shorter than 3 characters", () => {
    expect(scorePassword("Jo-river-lamp-91", ["Jo Li"]).checks.notPersonal).toBe(true);
  });

  it("accepts a long passphrase", () => {
    const result = scorePassword("correct horse battery staple");
    expect(result.score).toBeGreaterThanOrEqual(MIN_ACCEPTED_SCORE);
  });

  it("rates a long, varied, unique password as strong", () => {
    const result = scorePassword("Tr0mbone!Lantern#Fjord");
    expect(result.score).toBe(4);
    expect(result.label).toBe("Strong");
    expect(result.checks).toEqual({
      length8: true,
      lowerUpper: true,
      number: true,
      symbol: true,
      notCommon: true,
      notPersonal: true,
    });
  });

  it("puts an 8-character mixed password at fair or better", () => {
    expect(scorePassword("Mz7#kpLw").score).toBeGreaterThanOrEqual(2);
  });
});
