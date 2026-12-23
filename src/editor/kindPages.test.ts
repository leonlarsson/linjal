import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { addressOfKind, kindOfSlug, PATTERN_KIND_PAGES, previewOfKind } from "#/doc/patternPages";
import { PATTERN_KINDS } from "#/doc/patterns";
import { APP_URL } from "#/lib/app";

import { kindOfPicture, openingOfKind } from "./kindOpening";
import { PATTERN_EXAMPLES } from "./patternExamples";
import { DEFAULT_GRID } from "./patternLink";

const PAGES = PATTERN_KINDS.map(({ id }) => ({ kind: id, ...PATTERN_KIND_PAGES[id] }));

describe("the page of each kind", () => {
	it("has an address of its own, in plain words", () => {
		expect(new Set(PAGES.map(({ slug }) => slug)).size).toBe(PAGES.length);
		for (const { slug, kind } of PAGES) {
			expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
			expect(kindOfSlug(slug)).toBe(kind);
		}
	});

	it("is found however its address is written, and an unknown one is of no kind", () => {
		expect(kindOfSlug("Heat_Map")).toBe("heatmap");
		expect(kindOfSlug("nuindustrial")).toBe("nuIndustrial");
		expect(kindOfSlug("nope")).toBeNull();
		expect(kindOfSlug("")).toBeNull();
	});

	it("says something of its own, no longer than a search result shows", () => {
		expect(new Set(PAGES.map(({ description }) => description)).size).toBe(PAGES.length);
		for (const { description } of PAGES) {
			expect(description).toMatch(/^[A-Z].*\.$/);
			expect(description.length).toBeGreaterThan(70);
			expect(description.length).toBeLessThanOrEqual(145);
		}
	});

	it.each(PAGES)("opens $slug with an example of that kind", ({ kind, example }) => {
		expect(PATTERN_EXAMPLES.find((one) => one.id === example)?.kind).toBe(kind);
		expect(kindOfPicture(openingOfKind(kind, null))).toBe(kind);
	});

	it("opens on the pattern alone, the grid that was in hand kept for later", () => {
		const grid = { ...DEFAULT_GRID, enabled: true, columns: 5 };
		const before = { ...openingOfKind("waves", null), grid };
		expect(kindOfPicture(before)).toBeNull();
		expect(openingOfKind("weave", before).grid).toEqual({ ...grid, enabled: false });
	});

	it("has a preview picture: `node scripts/bake-previews.mjs` makes those missing", () => {
		const fileOf = (kind: (typeof PAGES)[number]["kind"]) => `public${previewOfKind(kind)}`;
		expect(PAGES.filter(({ kind }) => !existsSync(fileOf(kind))).map(({ slug }) => slug)).toEqual(
			[],
		);
		expect(readdirSync("public/og-patterns").sort()).toEqual(
			PAGES.map(({ slug }) => `${slug}.jpg`).sort(),
		);
		for (const { kind } of PAGES) {
			expect(statSync(fileOf(kind)).size, fileOf(kind)).toBeLessThan(90_000);
		}
	});

	it("is in the site map", () => {
		const listed = [...readFileSync("public/sitemap.xml", "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)]
			.map(([, address]) => address)
			.filter((address) => address.startsWith(`${APP_URL}/patterns/`));
		expect(listed.sort()).toEqual(
			PAGES.map(({ kind }) => `${APP_URL}${addressOfKind(kind)}`).sort(),
		);
	});
});
