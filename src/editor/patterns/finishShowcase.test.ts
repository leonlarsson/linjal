import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
	addressOfFinish,
	FINISH_KINDS_WITH_PAGES,
	FINISH_PAGES,
	FINISHES_ADDRESS,
	finishOfSlug,
} from "#/doc/finishes/finishPages";
import { APP_URL } from "#/lib/app";

import { finishedExamplesOf, showcaseOfFinish } from "./finishShowcase";
import { PICTURES_OF_FINISH_PAGES } from "./kindPagePictures";
import { patternFromLink, patternToLink } from "./patternLink";

describe("the page of each finish", () => {
	it("has an address and words of its own, no longer than a search result shows", () => {
		const pages = Object.values(FINISH_PAGES);

		for (const words of ["slug", "title", "about"] as const) {
			expect(new Set(pages.map((page) => page[words])).size).toBe(pages.length);
		}

		for (const kind of FINISH_KINDS_WITH_PAGES) {
			const { slug, about } = FINISH_PAGES[kind];
			expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
			expect(finishOfSlug(slug)).toBe(kind);
			expect(about.length, slug).toBeGreaterThan(70);
			expect(about.length, slug).toBeLessThanOrEqual(145);
		}

		expect(finishOfSlug("nope")).toBeNull();
	});

	it.each(FINISH_KINDS_WITH_PAGES)(
		"shows %s over two rows of patterns, which its links hold",
		(kind) => {
			expect(showcaseOfFinish(kind)).toHaveLength(6);
			expect(new Set(finishedExamplesOf(kind).map(({ example }) => example.id)).size).toBe(7);

			for (const { picture } of showcaseOfFinish(kind)) {
				expect(picture.settings.finishes.map((one) => one.kind)).toEqual([kind]);
				const held = patternFromLink(patternToLink(picture), picture);
				expect(held?.settings.finishes).toEqual(picture.settings.finishes);
			}
		},
	);

	it("has its pictures ready: `node scripts/bake-kind-pages.mjs` makes those missing", () => {
		const files = PICTURES_OF_FINISH_PAGES().map(({ file }) => file.replace("/finish-pages/", ""));
		expect(readdirSync("public/finish-pages").sort()).toEqual(files.sort());
		expect(readdirSync("public/og-finishes").sort()).toEqual(
			Object.values(FINISH_PAGES)
				.map(({ slug }) => `${slug}.jpg`)
				.sort(),
		);
	});

	it("is in the site map: `node scripts/bake-previews.mjs` puts it there", () => {
		const map = readFileSync("public/sitemap.xml", "utf8");
		const listed = [...map.matchAll(/<loc>([^<]+\/patterns\/finishes[^<]*)<\/loc>/g)].map(
			([, address]) => address,
		);
		expect(listed.sort()).toEqual(
			[FINISHES_ADDRESS, ...FINISH_KINDS_WITH_PAGES.map(addressOfFinish)]
				.map((address) => `${APP_URL}${address}`)
				.sort(),
		);
	});
});
