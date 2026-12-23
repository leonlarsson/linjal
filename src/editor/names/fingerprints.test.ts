import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

import { buildDisplayList, type IDisplayList } from "#/doc/displayList";

import { docOfPlan } from "./doc";
import { readFontsFromDisk } from "./fontsFromDisk";
import { pictureOf } from "./make";
import { lookOf, NAME_LOOKS, type TNameLook } from "./plan";
import { nameShapeOf, type TNameShapeId } from "./view";

/**
 * What some words draw, as fingerprints: a word's picture is that word's for good, and links to
 * them are out there, so nothing may change one.
 *
 * When one of these fails, a change has given every word another picture, or many of them. Undo
 * that: put what's new beside what's there, never in its place (a palette, a recipe or a way added
 * to a list changes what's dealt from it). A pattern that draws the same settings differently in a
 * later version of the generator says so by its version, and `NAMES_AS_OF` keeps the names on
 * theirs. `FINGERPRINTS=1 pnpm vitest run src/editor/names/fingerprints.test.ts` prints them.
 */
const FINGERPRINTS: Record<string, string> = {
	"Anna phone": "c83e7e2163f36b76",
	"Anna desktop": "5fe09c9a65b1ed37",
	"Anna square": "b618605adcd69985",
	"Hanna phone": "f977bf2a8af379ec",
	"Hanna desktop": "17b71befbc34687d",
	"Hanna square": "9b4d39af88fb94d8",
	"Olivia phone": "05cd7c1410402977",
	"Olivia desktop": "328622b8a6ff2b4e",
	"Olivia square": "097d3b94695e832f",
	"Noah phone": "91d10d393aea73f6",
	"Noah desktop": "c039fa0f7283abe4",
	"Noah square": "8266714656199080",
	"Sofía phone": "1bd71c5d3435c534",
	"Sofía desktop": "8a3080d331f5549c",
	"Sofía square": "45b4b231041e8242",
	"Mateo phone": "ca5b98d2b4a45ac3",
	"Mateo desktop": "a22d3dd1f2212da6",
	"Mateo square": "34d019b1ece4e6b2",
	"Zoë phone": "30b05a75e803012c",
	"Zoë desktop": "eec292352c4948ee",
	"Zoë square": "0ed94237a780077d",
	"Lukas phone": "92492a8ddfd92d74",
	"Lukas desktop": "950beecb7d6d5380",
	"Lukas square": "59318d22327f7d19",
	"Giulia phone": "d41bf90525904d52",
	"Giulia desktop": "56d02cfd6e16feb1",
	"Giulia square": "4e4011c73a55d9ac",
	"Łukasz phone": "87e2140e764f5a4c",
	"Łukasz desktop": "5e971823e6d489eb",
	"Łukasz square": "5ccac5a7f44fdbc8",
	"Åsa phone": "4da3c51ea6c81d39",
	"Åsa desktop": "410867d153140011",
	"Åsa square": "6b309374cd7edd6e",
	"Aoife phone": "fdb68c1bcdb178f1",
	"Aoife desktop": "c1157f31438bab22",
	"Aoife square": "2295b37ad31380d1",
	"Yuki phone": "7d88d650eae8ecef",
	"Yuki desktop": "91f293653269d19e",
	"Yuki square": "faf81ff706a35fb8",
	"Nguyễn phone": "cab665b83e95627e",
	"Nguyễn desktop": "057661ee7838b14d",
	"Nguyễn square": "aebdb0bec83e6e9e",
	"Ольга phone": "b42d4b0996434e99",
	"Ольга desktop": "32833570bd397b36",
	"Ольга square": "59a5724dde66c304",
	"Ελένη phone": "1faae3cd013148ea",
	"Ελένη desktop": "b05c6eead43859f7",
	"Ελένη square": "832a71360915067b",
	"Mary Jane phone": "ba138338ed61825a",
	"Mary Jane desktop": "ab683754f74bb01f",
	"Mary Jane square": "9ee3ce9a2002bf05",
	"Maximiliana phone": "42b95830f5f36c46",
	"Maximiliana desktop": "2817367efda71fde",
	"Maximiliana square": "7e6bb0e21d323a5f",
	"X phone": "3bc4ab8d94d8c665",
	"X desktop": "44bb5658c52cd626",
	"X square": "35b6243e96317964",
	"愛 phone": "e5387d4a5299a7f1",
	"愛 desktop": "f79defa0a0bc3af8",
	"愛 square": "c37bb48038aa4c26",
	"Linjal phone": "67254f4c5f49246d",
	"Linjal desktop": "7718b85616a5d02a",
	"Linjal square": "4236924c36d0ac55",
	"Emma filled 1": "500fbabfda83efa1",
	"Emma filled 2": "58d1c703c2248789",
	"Emma filled 3": "b5fb91aad43827e2",
	"Emma clear 1": "38375bb3bb3fa549",
	"Emma clear 2": "afd4332f48404ebd",
	"Emma clear 3": "6539846b5844dc8d",
	"Emma repeated 1": "cb9264084ad1428f",
	"Emma repeated 2": "2aff01fc80094d9e",
	"Emma repeated 3": "ff242af4218c355d",
	"Kai filled 1": "df00843d37ecb7e4",
	"Kai filled 2": "802e4da0e1f0861a",
	"Kai filled 3": "3143f3ab54664fae",
	"Kai clear 1": "d17b56f39d01e57d",
	"Kai clear 2": "4c538d4a3f24660f",
	"Kai clear 3": "983edd208902b415",
	"Kai repeated 1": "ee41bed34cbe1ff6",
	"Kai repeated 2": "d66b0f5a46f33097",
	"Kai repeated 3": "5068f4b5f791da37",
	"Beatriz filled 1": "7e72acc2b6f7b559",
	"Beatriz filled 2": "514c18e62ac6e5d6",
	"Beatriz filled 3": "4ddadf7cbb4b6001",
	"Beatriz clear 1": "24db84222f14b0dd",
	"Beatriz clear 2": "783ed3ddbc530758",
	"Beatriz clear 3": "b3e6610eacab533f",
	"Beatriz repeated 1": "0ba6b8b8cf9e94d9",
	"Beatriz repeated 2": "e9836d81a75ca9b6",
	"Beatriz repeated 3": "48af6f06de50b724",
	"Omar filled 1": "d12e111ded53a686",
	"Omar filled 2": "d0e0573f33c7d5be",
	"Omar filled 3": "12183af381cd32a7",
	"Omar clear 1": "43cba93d961f0364",
	"Omar clear 2": "714522db14809182",
	"Omar clear 3": "af37f4393b4ceb78",
	"Omar repeated 1": "a0fb7c82baf5884a",
	"Omar repeated 2": "fb708a7079bc3eaf",
	"Omar repeated 3": "50f7b28c46e9a6df",
};

/** Words whose own pictures are pinned in each shape. */
const WORDS = [
	"Anna",
	"Hanna",
	"Olivia",
	"Noah",
	"Sofía",
	"Mateo",
	"Zoë",
	"Lukas",
	"Giulia",
	"Łukasz",
	"Åsa",
	"Aoife",
	"Yuki",
	"Nguyễn",
	"Ольга",
	"Ελένη",
	"Mary Jane",
	"Maximiliana",
	"X",
	"愛",
	"Linjal",
];

/** Words pinned in every look, and further on than their own picture. */
const FURTHER = ["Emma", "Kai", "Beatriz", "Omar"];

const SHAPES: TNameShapeId[] = ["phone", "desktop", "square"];

/** What's drawn, as text with nothing in it that differs from one making to the next. */
const textOf = (list: IDisplayList) =>
	JSON.stringify(list, (key, value) => {
		if (key === "shapeId" || key === "drawnWithId" || key === "id") {
			return undefined;
		}
		if (value instanceof Float64Array) {
			return Array.from(value);
		}
		// Rounded, as browsers' own rounding differs in the last digits.
		return typeof value === "number" ? Math.round(value * 100) / 100 + 0 : value;
	});

const fingerprintOf = async (word: string, turn: number, look: TNameLook, shape: TNameShapeId) => {
	const { width, height } = nameShapeOf(shape);
	const { plan } = await pictureOf({ word, turn, look, width, height });
	const doc = docOfPlan(plan);
	const hash = createHash("sha256");
	for (const time of [0, 2.5]) {
		hash.update(textOf(buildDisplayList(doc, time)));
	}
	return hash.digest("hex").slice(0, 16);
};

beforeAll(readFontsFromDisk);

describe("words' pictures", () => {
	it("stay as they are", { timeout: 240_000 }, async () => {
		const now: Record<string, string> = {};
		for (const word of WORDS) {
			for (const shape of SHAPES) {
				now[`${word} ${shape}`] = await fingerprintOf(word, 0, lookOf(word, 0), shape);
			}
		}
		for (const word of FURTHER) {
			for (const look of NAME_LOOKS) {
				for (const turn of [0, 1, 2]) {
					now[`${word} ${look} ${turn + 1}`] = await fingerprintOf(word, turn, look, "square");
				}
			}
		}
		if (process.env.FINGERPRINTS) {
			console.log(JSON.stringify(now, null, "\t"));
		}
		expect(new Set(Object.values(now)).size).toBe(Object.keys(now).length);
		expect(now).toEqual(FINGERPRINTS);
	});
});
