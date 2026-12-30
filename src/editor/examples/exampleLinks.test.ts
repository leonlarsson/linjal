import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { addressOfExample } from "#/doc/patterns/pages";
import { APP_URL } from "#/lib/app";

import { examplesStartingWith } from "../patterns/kindShowcase";

import {
	exampleOfAddress,
	examplesBeside,
	previewOfExample,
	shownFromOf,
	wordsOfExample,
} from "./exampleLinks";
import { examplesOf, PATTERN_EXAMPLES } from "./patternExamples";

describe("the page of each example", () => {
	it("is found however its address is written, and an unknown one is of none", () => {
		for (const example of PATTERN_EXAMPLES) {
			expect(example.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
			expect(exampleOfAddress(example.id)).toBe(example);
		}

		expect(exampleOfAddress("Night_Crossing")?.id).toBe("night-crossing");
		expect(exampleOfAddress("nope")).toBeNull();
		expect(exampleOfAddress("")).toBeNull();
	});

	it("is still found by an id it had before, which no other one has", () => {
		const list = examplesOf({
			"dusk.json": { formerIds: ["evening-sky", "nightfall"] },
			"dawn.json": {},
		});
		expect(exampleOfAddress("evening-sky", list)?.id).toBe("dusk");
		expect(exampleOfAddress("nightfall", list)?.id).toBe("dusk");
		expect(exampleOfAddress("dawn", list)?.id).toBe("dawn");
		const all = PATTERN_EXAMPLES.flatMap((one) => [one.id, ...one.formerIds]);
		expect(new Set(all).size).toBe(all.length);
	});

	it("leads on through all of them and round to where it began", () => {
		const [first] = PATTERN_EXAMPLES;
		const seen = new Set([first]);
		let at = examplesBeside(first).next;

		while (at !== first) {
			expect(seen.has(at)).toBe(false);
			seen.add(at);
			at = examplesBeside(at).next;
		}

		expect(seen.size).toBe(PATTERN_EXAMPLES.length);
		expect(examplesBeside(examplesBeside(first).next).previous).toBe(first);
	});

	it("goes through a kind's own first, then every other once", () => {
		const wall = examplesStartingWith("weave");
		const own = PATTERN_EXAMPLES.filter(({ kind }) => kind === "weave");
		expect(wall.slice(0, own.length).every(({ kind }) => kind === "weave")).toBe(true);
		expect(new Set(wall).size).toBe(PATTERN_EXAMPLES.length);
		expect(wall).toHaveLength(PATTERN_EXAMPLES.length);
	});

	it("opens one whose loop starts with little on it where its kind's page does", () => {
		const unwind = PATTERN_EXAMPLES.find((one) => one.id === "unwind");
		expect(unwind && shownFromOf(unwind).opensAt).toBeGreaterThan(0.5);
	});

	it("says something of its own, no longer than a search result shows", () => {
		const words = PATTERN_EXAMPLES.map(wordsOfExample);
		expect(new Set(words.map(({ title }) => title)).size).toBe(words.length);

		for (const { title, description } of words) {
			expect(title.length, title).toBeLessThanOrEqual(60);
			expect(description).toMatch(
				/^[A-Z].* in [a-z, ]+( that moves in a loop of [\d.]+ seconds)?\. /,
			);
			expect(description.length, description).toBeLessThanOrEqual(175);
		}
	});

	it("has a preview picture: `node scripts/bake-previews.mjs` makes those missing", () => {
		const missing = PATTERN_EXAMPLES.filter((one) => !existsSync(`public${previewOfExample(one)}`));
		expect(missing.map(({ id }) => id)).toEqual([]);
		expect(readdirSync("public/og-examples").sort()).toEqual(
			PATTERN_EXAMPLES.map(({ id }) => `${id}.jpg`).sort(),
		);

		for (const example of PATTERN_EXAMPLES) {
			const file = `public${previewOfExample(example)}`;
			expect(statSync(file).size, file).toBeLessThan(120_000);
		}

		expect(readdirSync("public/example-tiles").sort()).toEqual(
			PATTERN_EXAMPLES.map(({ id }) => `${id}.webp`).sort(),
		);
	});

	it("offers no SVG of a kind that has none", () => {
		for (const example of PATTERN_EXAMPLES) {
			const says = wordsOfExample(example).description.includes("SVG");
			expect(says, example.id).toBe(!patternKindOf(example.kind).hidesSvg);
		}
	});

	it("is in the site map, where the same script puts it", () => {
		const listed = [...readFileSync("public/sitemap.xml", "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)]
			.map(([, address]) => address)
			.filter((address) => /\/patterns\/(?!finishes\/)[^/]+\/[^/]+$/.test(address));
		expect(listed.sort()).toEqual(
			PATTERN_EXAMPLES.map((one) => `${APP_URL}${addressOfExample(one)}`).sort(),
		);
	});
});
