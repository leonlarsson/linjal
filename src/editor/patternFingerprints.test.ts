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
	"triangles seed 1": "dfab4ee664d43f43",
	"triangles seed 4242": "96ba3414243e74ba",
	"shards seed 1": "0d7e28d86b27747d",
	"shards seed 4242": "7d95f02520acf39a",
	"splinters seed 1": "f3ac3043012106ef",
	"splinters seed 4242": "1b97ce985429dcdd",
	"cells seed 1": "9398261fff0b2be8",
	"cells seed 4242": "0dd845d32b8462e2",
	"squares seed 1": "0bf4211ef2221de5",
	"squares seed 4242": "33bc0c4aa90c0e0c",
	"hexagons seed 1": "d773c7bbc55481ad",
	"hexagons seed 4242": "fb9fb254dffca1a5",
	"cubes seed 1": "665e8673afd1bccf",
	"cubes seed 4242": "7c123fe554116964",
	"bricks seed 1": "5036500ebd961610",
	"bricks seed 4242": "10028b19525fb8d1",
	"herringbone seed 1": "f5632d69f2662c70",
	"herringbone seed 4242": "86f77c5296ca3846",
	"chevrons seed 1": "5d4b74a089218bb0",
	"chevrons seed 4242": "0c02cd6e524ed90c",
	"quilt seed 1": "75a135d6b7783495",
	"quilt seed 4242": "7395b307859d3a9c",
	"penrose seed 1": "0acf51957f4cff13",
	"penrose seed 4242": "884f1f6cf1dcba16",
	"stripes seed 1": "c5d84cbb682e0a8e",
	"stripes seed 4242": "777b3784c6b9b5a8",
	"rays seed 1": "b2fd43df69d763c6",
	"rays seed 4242": "a089a2c78ffb0443",
	"waves seed 1": "b3b42379f14f5f41",
	"waves seed 4242": "a54436fbcfc90bfb",
	"peaks seed 1": "45c2b0439764daff",
	"peaks seed 4242": "0033c9c94e1201fe",
	"steps seed 1": "35246b41c8c6da3a",
	"steps seed 4242": "1db2bf07fec68a27",
	"rings seed 1": "89eba2b4070b1224",
	"rings seed 4242": "1ccc1f68d9d0511a",
	"plaid seed 1": "4520041cb5f927fd",
	"plaid seed 4242": "cbd9e375a4fa8b91",
	"scales seed 1": "afdfccf15f64b930",
	"scales seed 4242": "3e234f51d8c180a1",
	"arches seed 1": "0dae489496de6160",
	"arches seed 4242": "1efee13f5444d1bb",
	"wash seed 1": "e8a92670363dbd62",
	"wash seed 4242": "336cb4861310f87e",
	"bubbles seed 1": "c17b4b8e337cfd72",
	"bubbles seed 4242": "26792f2807b45f1a",
	"dots seed 1": "31dc7a60329ff8bf",
	"dots seed 4242": "3ee39feca0c8d36c",
	"blobs seed 1": "f8a52606ee2aa7cb",
	"blobs seed 4242": "ba0b68cf70fb92b2",
	"confetti seed 1": "b2fc308489ddb271",
	"confetti seed 4242": "32720c350e789425",
	"contours seed 1": "0d59269840e17f82",
	"contours seed 4242": "e35251eddebde05f",
	"truchet seed 1": "7441fe5a232592fd",
	"truchet seed 4242": "5ed726fa93cd4dc5",
	"flow seed 1": "04eaff7540d7a920",
	"flow seed 4242": "5f7bd3f2126054c4",
	"grid seed 1": "3d77f87319ae5779",
	"grid seed 7": "89c2bed6d49122f7",
	"grid seed 99": "b4310678745f853b",
	"random seed 3": "4a70db93ba64f81c",
	"random seed 1234": "6666e45113f1aae5",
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
	const text = JSON.stringify(doc, (_key, value) => {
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
