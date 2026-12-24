import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { patternFromLink, patternToLink } from "./patternLink";
import {
	MOVING_PIECES,
	pictureOfKind,
	SHOWN_KINDS,
	STILL_PIECES,
	startPatternOf,
} from "./startPatterns";

const has = (file: string) =>
	existsSync(new URL(`../ui/home/pictures/${file}`, import.meta.url).pathname);

describe("the start page's patterns", () => {
	it("each have their pictures, and the ones that move their loop and a motion", () => {
		for (const piece of MOVING_PIECES) {
			expect(has(`moving/${piece.id}.webp`), piece.id).toBe(true);
			expect(has(`moving/${piece.id}.mp4`), piece.id).toBe(true);
			expect(startPatternOf(piece).picture().motion, piece.id).toBeTruthy();
		}
		for (const { id, throws = [] } of STILL_PIECES) {
			expect(throws.length, id).toBeGreaterThan(1);
			for (const { seed } of throws) {
				expect(has(`still/${id}-${seed}.webp`), `${id} ${seed}`).toBe(true);
			}
		}
		for (const { kind, seed } of SHOWN_KINDS) {
			expect(has(`kinds/${kind}-${seed}.webp`), kind).toBe(true);
		}
	});

	it("open as they are through a link", () => {
		const [piece] = STILL_PIECES;
		const pictures = [
			startPatternOf(MOVING_PIECES[0]).picture(),
			startPatternOf(piece, piece.throws?.[0]).picture(),
			...SHOWN_KINDS.map(pictureOfKind),
		];
		for (const picture of pictures) {
			const opened = patternFromLink(patternToLink(picture), pictures[1]);
			expect(opened?.settings.kind).toBe(picture.settings.kind);
			expect(opened?.settings.seed).toBe(picture.settings.seed);
			expect(opened?.settings.colors).toEqual(picture.settings.colors);
		}
	});
});
