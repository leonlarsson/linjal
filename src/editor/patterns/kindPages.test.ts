import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { addressOfKind, kindOfSlug, previewOfKind } from "#/doc/patterns/pages";
import { APP_URL } from "#/lib/app";

import { PICTURES_OF_KIND_PAGES } from "./kindPagePictures";
import { openingOfKind, otherKindsOf, ownPreviewOfKind, showcaseOfKind } from "./kindShowcase";
import { patternFromLink, patternToLink } from "./patternLink";

/** Where the art begins in a preview, right of the words: `ART_LEFT` in `scripts/previewTemplate.mjs`. */
const ART_LEFT = 590;

const PAGES = PATTERN_KINDS.map(({ id }) => ({ kind: id, ...PATTERN_KIND_PAGES[id] }));

describe("the page of each kind", () => {
	it("has an address of its own, in plain words", () => {
		expect(new Set(PAGES.map(({ slug }) => slug)).size).toBe(PAGES.length);

		for (const { slug, kind } of PAGES) {
			expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
			expect(kindOfSlug(slug)).toBe(kind);
		}
	});

	it("has its pictures ready: `node scripts/bake-kind-pages.mjs` makes those missing", () => {
		const files = PICTURES_OF_KIND_PAGES().map(({ file }) => file.replace("/kind-pages/", ""));
		expect(readdirSync("public/kind-pages").sort()).toEqual(files.sort());
	});

	it("never takes an address that's another page's, or kept for one", () => {
		const taken = [
			"generator",
			"editor",
			"edit",
			"examples",
			"overprint",
			"explore",
			"slice",
			"finishes",
		];
		expect(taken.filter((name) => kindOfSlug(name) !== null)).toEqual([]);
		expect(PATTERN_KINDS.filter(({ id }) => taken.includes(id.toLowerCase()))).toEqual([]);
	});

	it("is found however its address is written, and an unknown one is of no kind", () => {
		expect(kindOfSlug("Heat_Map")).toBe("heatmap");
		expect(kindOfSlug("nuindustrial")).toBe("nuIndustrial");
		expect(kindOfSlug("nope")).toBeNull();
		expect(kindOfSlug("")).toBeNull();
	});

	it("says something of its own, no longer than a search result shows", () => {
		const all = PAGES.flatMap(({ paragraphs }) => paragraphs);
		expect(new Set(all).size).toBe(all.length);

		for (const {
			paragraphs: [description],
		} of PAGES) {
			expect(description).toMatch(/^[A-Z].*\.$/);
			expect(description.length).toBeGreaterThan(70);
			expect(description.length).toBeLessThanOrEqual(145);
		}
	});

	it.each(PAGES)("fills $slug with patterns of that kind, no two alike", ({ kind }) => {
		expect(openingOfKind(kind).example.kind).toBe(kind);
		const shown = showcaseOfKind(kind);
		expect(shown.length).toBeGreaterThanOrEqual(6);
		expect(shown.every(({ picture }) => picture.settings.kind === kind)).toBe(true);
		expect(new Set(shown.map(({ picture }) => patternToLink(picture))).size).toBe(shown.length);
		// Told apart by who can't see them too.
		const names = shown.map(({ name }) => name);
		expect([...new Set(names)]).toEqual(names);

		for (const { picture } of shown) {
			const link = patternToLink(picture);
			const held = patternFromLink(link, picture);
			expect(held && patternToLink(held)).toBe(link);
		}
	});

	it("opens a picture partway through its loop only where it has one, and looks at a place in it", () => {
		for (const { slug, examples, kind } of PAGES) {
			for (const { opensAt = 0, focus = [0.5, 0.5] } of examples) {
				for (const share of [opensAt, ...focus]) {
					expect(share, slug).toBeGreaterThanOrEqual(0);
					expect(share, slug).toBeLessThanOrEqual(1);
				}
			}

			const { example, opensAt = 0 } = openingOfKind(kind);
			expect(opensAt === 0 || example.seconds > 0, slug).toBe(true);
			const preview = ownPreviewOfKind(kind);

			if (preview?.scale) {
				const { scale, focus } = preview;
				const [x, y] = [(1200 - ART_LEFT) / (1920 * scale), 630 / (1080 * scale)].map(
					(share) => share / 2,
				);

				for (const [at, reach] of [
					[focus[0], x],
					[focus[1], y],
				]) {
					expect(at - reach, slug).toBeGreaterThanOrEqual(0);
					expect(at + reach, slug).toBeLessThanOrEqual(1);
				}
			}
		}
	});

	it.each(PAGES)("links $slug to other kinds, each once, its related ones first", (page) => {
		const others = otherKindsOf(page.kind).map(({ kind }) => kind);
		expect(others.length).toBeGreaterThanOrEqual(6);
		expect(new Set([page.kind, ...others]).size).toBe(others.length + 1);
		expect(others.slice(0, page.related.length)).toEqual(page.related);
	});

	it("has a preview picture: `node scripts/bake-previews.mjs` makes those missing", () => {
		const fileOf = (kind: (typeof PAGES)[number]["kind"]) => `public${previewOfKind(kind)}`;
		expect(PAGES.filter(({ kind }) => !existsSync(fileOf(kind))).map(({ slug }) => slug)).toEqual(
			[],
		);
		expect(readdirSync("public/og-patterns").sort()).toEqual(
			PAGES.map(({ slug }) => `${slug}.jpg`).sort(),
		);

		// What a chat app still shows: WhatsApp leaves out a larger one.
		for (const { kind } of PAGES) {
			expect(statSync(fileOf(kind)).size, fileOf(kind)).toBeLessThan(600_000);
		}
	});

	it("has every picture the site map lists", () => {
		const map = readFileSync("public/sitemap.xml", "utf8");
		const files = [...map.matchAll(/<image:loc>([^<]+)</g)].map(([, at]) => new URL(at).pathname);
		expect(files.length).toBeGreaterThan(PAGES.length);
		expect(files.filter((file) => !existsSync(`public${file}`))).toEqual([]);
	});

	it("is in the site map, where the same script puts it, beside Overprint, Explore and Slice", () => {
		const listed = [...readFileSync("public/sitemap.xml", "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)]
			.map(([, address]) => address)
			.filter((address) => /\/patterns\/(?!(examples|finishes)$)[^/]+$/.test(address));
		expect(listed.sort()).toEqual(
			[
				`${APP_URL}/patterns/overprint`,
				`${APP_URL}/patterns/explore`,
				`${APP_URL}/patterns/slice`,
				...PAGES.map(({ kind }) => `${APP_URL}${addressOfKind(kind)}`),
			].sort(),
		);
	});
});
