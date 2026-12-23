import { beforeAll, describe, expect, it } from "vitest";

import { buildDisplayList } from "#/doc/displayList";
import { TextSchema } from "#/doc/schema";

import { docOfPlan, patternOfPlan } from "./doc";
import { readFontsFromDisk } from "./fontsFromDisk";
import { pictureNow, pictureOf } from "./make";
import { type INameAsked, lookOf, NAME_LOOKS } from "./plan";
import { NAME_SHAPES } from "./view";
import { MOST_NAME_LENGTH, wordOf } from "./word";

beforeAll(readFontsFromDisk);

const asked = (word: string, rest: Partial<INameAsked> = {}): INameAsked => ({
	word: wordOf(word),
	turn: 0,
	look: "filled",
	width: 1080,
	height: 1080,
	...rest,
});

const textsIn = (doc: ReturnType<typeof docOfPlan>) =>
	doc.shapes.flatMap((shape) => (shape.text ? [shape.text.content] : []));

// Dozens of pictures each, which a busy computer takes a while over.
describe("a word's picture", { timeout: 60_000 }, () => {
	it("waits for its font once, and is there at once after", async () => {
		expect(pictureNow(asked("Ada"))).toBeNull();
		const made = await pictureOf(asked("Ada"));
		expect(pictureNow(asked("Ada"))).toEqual(made);
	});

	it("is a document whose word is real text and whose pattern is a real pattern", async () => {
		const { plan } = await pictureOf(asked("Ada"));
		const doc = docOfPlan(plan);
		expect(textsIn(doc)).toEqual(["ADA"]);
		expect(doc.groups.filter((group) => group.pattern)).toHaveLength(2);
		expect(doc.animation.tracks.length).toBeGreaterThan(0);
		expect(doc.name).toBe("ADA");
	});

	it("has the word in it in every look", async () => {
		for (const look of NAME_LOOKS) {
			for (const turn of [0, 1, 2, 3, 4]) {
				const { plan } = await pictureOf(asked("Ada", { look, turn }));
				const texts = textsIn(docOfPlan(plan));
				expect(texts.length, `${look} ${turn}`).toBeGreaterThan(0);
				expect(texts.every((text) => text.includes("ADA"))).toBe(true);
			}
		}
	});

	it("has no small loop closed in the bands seen inside it, which browsers draw a hole in", async () => {
		// An Å's ring and counter, and a dot beside its letter; an S has none.
		for (const [word, loops] of [
			["Å", 2],
			["Ö", 3],
			["S", 0],
		] as const) {
			for (const turn of [0, 1, 2]) {
				const { plan } = await pictureOf(asked(word, { look: "clear", turn }));
				const doc = docOfPlan(plan);
				const [, nearest] = doc.shapes.filter((shape) => shape.text).reverse();
				expect(nearest.stroke.enabled).toBe(true);
				expect([nearest.stroke.cap, nearest.stroke.join]).toEqual(["round", "round"]);
				// Each point of a closed loop has two edges, an open curve's ends one.
				const ends = new Map<string, number>();
				for (const { a, b } of nearest.edges) {
					ends.set(a, (ends.get(a) ?? 0) + 1);
					ends.set(b, (ends.get(b) ?? 0) + 1);
				}
				const loose = [...ends.values()].filter((count) => count === 1).length;
				expect(loose, `${word} ${turn}`).toBeGreaterThanOrEqual(loops * 6);
				expect(loose > 0, `${word} ${turn}`).toBe(loops > 0);
			}
		}
	});

	it("begins at a moment its word reads best at, where some are better than others", async () => {
		let count = 0;
		for (const word of ["Ada", "Søren", "Mateo"]) {
			for (const turn of [0, 1, 2, 3, 4]) {
				const { plan } = await pictureOf(asked(word, { look: "clear", turn }));
				if (plan.clearest.length > 0) {
					count += 1;
					expect(plan.clearest, `${word} ${turn}`).toContain(0);
					expect(Math.max(...plan.clearest)).toBeLessThan(plan.duration);
				}
			}
		}
		expect(count).toBeGreaterThan(0);
	});

	it("ends its loop as it began", async () => {
		for (const word of ["Ada", "Mateo", "Yuki"]) {
			for (const look of NAME_LOOKS) {
				const { plan } = await pictureOf(asked(word, { look }));
				const doc = docOfPlan(plan);
				for (const track of doc.animation.tracks) {
					expect(track.keys[0].time, track.property).toBe(0);
					expect(track.keys.at(-1)?.time, track.property).toBe(doc.animation.duration);
				}
			}
		}
	});

	it("sets words in other alphabets, from the files their letters are in", async () => {
		for (const word of ["Åsa", "Łukasz", "Nguyễn", "Ольга", "Ελένη", "Şeyma", "Guðrún"]) {
			for (const look of NAME_LOOKS) {
				const { missing, isPatternAlone } = await pictureOf(asked(word, { look }));
				expect(missing, word).toEqual([]);
				expect(isPatternAlone, word).toBe(false);
			}
		}
	});

	it("is the pattern alone for a word no font here has letters for", async () => {
		for (const word of ["愛", "محمد", "🎉", "דנה"]) {
			const { plan, missing, isPatternAlone } = await pictureOf(asked(word, { look: "repeated" }));
			expect(isPatternAlone, word).toBe(true);
			expect(missing.length, word).toBeGreaterThan(0);
			expect(textsIn(docOfPlan(plan)), word).toEqual([]);
			expect(patternOfPlan(plan), word).not.toBeNull();
		}
	});

	it("goes without the characters no font has when there are letters beside them", async () => {
		const { plan, missing, isPatternAlone } = await pictureOf(asked("Mia 🎉"));
		expect(missing).toEqual(["🎉"]);
		expect(isPatternAlone).toBe(false);
		expect(textsIn(docOfPlan(plan))).toEqual(["MIA"]);
	});

	it("leaves the word out of the pattern it hands to the patterns page", async () => {
		const { plan } = await pictureOf(asked("Ada"));
		const picture = patternOfPlan(plan);
		expect(JSON.stringify(picture).toLowerCase()).not.toContain("ada");
		expect(picture).toMatchObject({ width: 1080, height: 1080, motion: { duration: 8 } });
	});

	it("can be made of anything typed, in every look and shape", { timeout: 120_000 }, async () => {
		const typed = [
			".",
			"-",
			"I",
			"!?",
			"7",
			"ß",
			"İ",
			"a.b",
			"C++",
			"100%",
			"\u200d",
			"👩‍👩‍👧",
			"W".repeat(MOST_NAME_LENGTH),
			"a b c d e f g h i j k l m n o p q r s t",
			"Maximiliana Alexandra",
			"__proto__",
		];
		for (const text of typed) {
			for (const look of NAME_LOOKS) {
				for (const { id, width, height } of NAME_SHAPES) {
					for (const turn of look === "filled" || id !== "square" ? [0] : [0, 1, 2]) {
						const { plan } = await pictureOf(asked(text, { look, turn, width, height }));
						const doc = docOfPlan(plan);
						const says = `${text} ${look} ${id} ${turn}`;
						expect(doc.shapes.length, says).toBeGreaterThan(0);
						expect(doc.shapes.length, says).toBeLessThan(6000);
						for (const shape of doc.shapes) {
							expect(() => shape.text && TextSchema.parse(shape.text), says).not.toThrow();
							expect(Number.isFinite(shape.transform.x), says).toBe(true);
						}
						if (id === "square") {
							expect(buildDisplayList(doc, 1).groups.length, says).toBeGreaterThan(0);
						}
					}
				}
			}
		}
	});

	it("gives two words a letter apart pictures of their own", async () => {
		const looksOf = async (word: string) => {
			const { plan } = await pictureOf(asked(word, { look: lookOf(word, 0) }));
			return {
				ground: plan.ground,
				look: lookOf(word, 0),
				pattern: patternOfPlan(plan)?.settings.kind,
			};
		};
		for (const [one, other] of [
			["Anna", "Hanna"],
			["Emma", "Emmy"],
			["Leo", "Léo"],
			["Mia", "Maja"],
		]) {
			expect((await looksOf(one)).ground, `${one} and ${other}`).not.toBe(
				(await looksOf(other)).ground,
			);
		}
	});
});
