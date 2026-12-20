import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import { DEFAULT_PATTERN, PATTERN_KINDS, randomPattern } from "#/doc/patterns";

import {
	DEFAULT_GRID,
	docOfPicture,
	type IPatternPicture,
	PATTERN_LINK_VERSION,
} from "./patternLink";

/**
 * What every kind draws, and what a grid's seed throws, as fingerprints: links are public and
 * other apps make them, so a change that alters any of these alters what links out there show.
 *
 * When one of these fails, the change makes the same settings draw something else. Either undo
 * that, or make it on purpose: raise `PATTERN_LINK_VERSION`, turn an older link's settings into
 * ones that draw what they drew (in `patternFromLink()`, with a test against the old drawing),
 * say so in the commit message, and only then write the new fingerprints here
 * (`FINGERPRINTS=1 pnpm vitest run src/editor/patternFingerprints.test.ts` prints them).
 */
const FINGERPRINTS: Record<string, string> = {
	"triangles seed 1": "0ea7d2f49afa9aac",
	"triangles seed 4242": "f29d24919764b0e1",
	"shards seed 1": "75b8eabbb6b53026",
	"shards seed 4242": "aa4164f9759b130d",
	"splinters seed 1": "4d2b1d984ed3beb8",
	"splinters seed 4242": "3fcbbacf6694a72f",
	"cells seed 1": "cabd77f388e2a03d",
	"cells seed 4242": "ef1e5bf54648fc84",
	"squares seed 1": "571cae9df0566317",
	"squares seed 4242": "778db9a7f55a7af8",
	"hexagons seed 1": "bac8cd89f9e40e58",
	"hexagons seed 4242": "bac8cd89f9e40e58",
	"cubes seed 1": "3d49784e1ebc4986",
	"cubes seed 4242": "3d49784e1ebc4986",
	"bricks seed 1": "5d5c2128eecf853a",
	"bricks seed 4242": "5d5c2128eecf853a",
	"herringbone seed 1": "78547483078d3a0d",
	"herringbone seed 4242": "78547483078d3a0d",
	"chevrons seed 1": "1d9482f9e85bb9fd",
	"chevrons seed 4242": "1d9482f9e85bb9fd",
	"quilt seed 1": "5401438ad7582424",
	"quilt seed 4242": "ecd660f03a395d2a",
	"penrose seed 1": "1765a76c1865f9a2",
	"penrose seed 4242": "1765a76c1865f9a2",
	"stripes seed 1": "c0dc0a1809d86c9d",
	"stripes seed 4242": "bf8be80397d2859d",
	"rays seed 1": "ebc1bd17e4621ace",
	"rays seed 4242": "09ff44c0131f83fe",
	"waves seed 1": "333148b9c47cb94c",
	"waves seed 4242": "044c9dcdb25e8db6",
	"peaks seed 1": "0e2954450b1e2da8",
	"peaks seed 4242": "41b26b79a210f7eb",
	"steps seed 1": "c9f4ee1b2b82ad96",
	"steps seed 4242": "dd76a84d75fdcc8f",
	"rings seed 1": "86992e689acf2924",
	"rings seed 4242": "370be1c87e232eb9",
	"plaid seed 1": "6691b5b0c3591737",
	"plaid seed 4242": "6691b5b0c3591737",
	"scales seed 1": "3e44a7a54ee73727",
	"scales seed 4242": "3e44a7a54ee73727",
	"arches seed 1": "af9866b4bc0535c6",
	"arches seed 4242": "15c2186b1396e932",
	"wash seed 1": "79ab260a05d19df7",
	"wash seed 4242": "51ff9ff7d9b3df5b",
	"bubbles seed 1": "d91764d854641fbe",
	"bubbles seed 4242": "fccc78b516880176",
	"dots seed 1": "d875f6da5f435b8c",
	"dots seed 4242": "aa832f1fd158b518",
	"blobs seed 1": "7d29a6a81d0170bc",
	"blobs seed 4242": "2494e8344a6b70ed",
	"confetti seed 1": "456be4577499a8b6",
	"confetti seed 4242": "be7433145630ec39",
	"contours seed 1": "ac8c163503dd7b42",
	"contours seed 4242": "944cc517b37637c6",
	"truchet seed 1": "2aee433f9963abfd",
	"truchet seed 4242": "c8847545b2cd21cb",
	"flow seed 1": "4b4b1b68af5fe7f3",
	"flow seed 4242": "46f19a98abbe490b",
	"grid seed 1": "66acb78f74877561",
	"grid seed 7": "356323bffebc4bb8",
	"grid seed 99": "60e2f27087d815be",
	"random seed 3": "48d40c917b9048c3",
	"random seed 1234": "8782b8b71f4045c3",
};

/** The fingerprints were taken at this version: a new version needs new ones. */
const FINGERPRINTS_VERSION = 1;

/** A document as text with nothing in it that differs from one making to the next. */
const fingerprintOf = (picture: IPatternPicture) => {
	const doc = docOfPicture(picture);
	// Ids are random: each becomes the order it's first met in.
	const ids = new Map<string, string>();
	const collect = (value: unknown) => {
		if (Array.isArray(value)) {
			value.forEach(collect);
		} else if (value && typeof value === "object") {
			for (const [key, inner] of Object.entries(value)) {
				if (key === "id" && typeof inner === "string" && !ids.has(inner)) {
					ids.set(inner, `#${ids.size}`);
				}
				collect(inner);
			}
		}
	};
	collect(doc);
	const plain = (text: string) => text.replace(/[\w-]+/g, (word) => ids.get(word) ?? word);
	const text = JSON.stringify(doc, (key, value) => {
		// A group's settings aren't what's drawn: a new setting whose default draws as before
		// shouldn't fail this.
		if (key === "pattern") {
			return undefined;
		}
		if (typeof value === "number") {
			return Math.round(value * 1000) / 1000;
		}
		if (typeof value === "string") {
			return plain(value);
		}
		if (value && typeof value === "object" && !Array.isArray(value)) {
			// A surface's key is its edges' ids sorted, which is another order each time: sorted
			// again once they're plain, and the surfaces in the order of their keys.
			return Object.fromEntries(
				Object.entries(value)
					.map(([k, v]): [string, unknown] => [plain(k).split("+").sort().join("+"), v])
					.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
			);
		}
		return value;
	});
	return createHash("sha256").update(text).digest("hex").slice(0, 16);
};

const PICTURES: [string, IPatternPicture][] = [
	...PATTERN_KINDS.flatMap((kind) =>
		[1, 4242].map((seed): [string, IPatternPicture] => [
			`${kind.id} seed ${seed}`,
			{
				settings: { ...DEFAULT_PATTERN, kind: kind.id, seed, size: kind.picture.size * 2 },
				grid: DEFAULT_GRID,
				width: 800,
				height: 600,
			},
		]),
	),
	...[1, 7, 99].map((seed): [string, IPatternPicture] => [
		`grid seed ${seed}`,
		{
			settings: DEFAULT_PATTERN,
			grid: { ...DEFAULT_GRID, enabled: true, seed },
			width: 800,
			height: 600,
		},
	]),
	...[3, 1234].map((seed): [string, IPatternPicture] => [
		`random seed ${seed}`,
		{ settings: randomPattern(seed), grid: DEFAULT_GRID, width: 640, height: 480 },
	]),
];

describe("what links draw", () => {
	it("is taken again the same way each time", () => {
		const [, picture] = PICTURES[0];
		expect(fingerprintOf(picture)).toBe(fingerprintOf(picture));
	});

	it("stays as it was for this version of the generator", () => {
		const now = Object.fromEntries(
			PICTURES.map(([name, picture]) => [name, fingerprintOf(picture)]),
		);
		if (process.env.FINGERPRINTS) {
			console.log(JSON.stringify(now, null, "\t"));
		}
		expect(
			PATTERN_LINK_VERSION,
			"PATTERN_LINK_VERSION went up: take the fingerprints again for the new version",
		).toBe(FINGERPRINTS_VERSION);
		for (const [name, fingerprint] of Object.entries(now)) {
			expect(
				fingerprint,
				`${name} draws something else now, so links that hold it change: undo that, or raise PATTERN_LINK_VERSION and turn older links' settings into ones that draw as before (see the comment at the top of this file)`,
			).toBe(FINGERPRINTS[name]);
		}
	});
});
