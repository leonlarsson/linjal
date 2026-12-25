import { describe, expect, it } from "vitest";
import { z } from "zod";

import { readVersion, reportUrlOf, versionWords, wordsOfError } from "./version";

const COMMIT = "0d25426aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

describe("the version", () => {
	it("is the commit's date and the start of its hash", () => {
		const version = readVersion(COMMIT, String(Date.UTC(2026, 11, 22, 23, 30) / 1000));
		expect(version && versionWords(version)).toBe("December 22, 2026 (0d25426)");
	});

	it("does without a date, and is nothing without a commit", () => {
		const version = readVersion(COMMIT, "");
		expect(version && versionWords(version)).toBe("0d25426");
		expect(readVersion("", "")).toBeNull();
		expect(readVersion(undefined, undefined)).toBeNull();
	});

	it("goes into a problem's report", () => {
		const body = (url: string) => new URL(url).searchParams.get("body");
		expect(body(reportUrlOf({ commit: COMMIT, committedAt: null }))).toContain("Version: 0d25426");
		expect(body(reportUrlOf(null))).not.toContain("Version");
		const broken = { page: "/patterns", message: "x".repeat(5000) };
		expect(body(reportUrlOf(null, broken))).toContain("Page: /patterns\nError: xxx");
		// An address has only so much room.
		expect(reportUrlOf(null, { ...broken, message: '"'.repeat(5000) }).length).toBeLessThan(8000);
	});

	it("says all that's wrong with some data, each in a line of its own", () => {
		const read = z.object({ stroke: z.object({ width: z.number().max(9) }), name: z.string() });
		const { error } = read.safeParse({ stroke: { width: 10 } });
		expect(wordsOfError(error).split("\n")).toEqual([
			expect.stringMatching(/^stroke\.width: Too big/),
			expect.stringMatching(/^name: Invalid input/),
		]);
		expect(wordsOfError(new Error("No room"))).toBe("No room");
	});
});
