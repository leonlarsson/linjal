import { describe, expect, it } from "vitest";

import { newDoc, newShape } from "#/doc/makers";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import type { TPattern } from "#/doc/patterns/patternSchema";
import { withPatternAdded } from "#/doc/patterns/remake";
import { standInIdOf, standingPatternsOf } from "#/doc/patterns/standIn";
import { type TDoc } from "#/doc/schema";
import type { TMatrix } from "#/lib/math";

import type { IFrameWork, IPackedFrame } from "./patternFrame";
import { CannotMakeError, type IFrameMade, newPatternPlayer } from "./patternPlayer";

const BOX = { minX: 0, minY: 0, maxX: 200, maxY: 100 };
const FPS = 10;
const COUNT = 20;
/** As much as one picture takes open: its pixels, four bytes each. */
const OPEN_SIZE = 200 * 100 * 4;

/** A pattern that moves over two seconds, twenty frames: its size goes from 40 to 60, unless told otherwise. */
const movingDoc = (
	kind: TPattern["kind"] = "squares",
	setting = "size",
	[from, to] = [40, 60],
): TDoc => {
	const settings = { ...DEFAULT_PATTERN, box: BOX, kind } as TPattern;
	const added = withPatternAdded(newDoc(), settings, false);
	const doc = newDoc({ shapes: added.shapes, groups: added.groups });
	const key = (time: number, value: number) => ({
		id: `k${time}`,
		time,
		value,
		ease: "linear" as const,
	});
	const shapeId = added.groups.find((group) => group.pattern)?.id as string;
	const track = {
		id: "t",
		shapeId,
		property: `pattern.${setting}`,
		keys: [key(0, from), key(2, to)],
	};
	doc.animation = { ...doc.animation, duration: 2, framesPerSecond: FPS, tracks: [track] };

	return doc;
};

interface IFakeImage {
	size: number;
	isClosed: boolean;
}

/** What draws nothing, for the one picture the page makes itself. */
const blankCanvas = (width: number, height: number) => {
	const ctx: object = new Proxy({}, { get: () => () => ({}), set: () => true });

	return { width, height, getContext: () => ctx } as unknown as HTMLCanvasElement;
};

/** A player whose workers answer when the test says so, and what it was asked. */
const playerWith = (
	options: {
		/** How large a file is packed exactly, and packed small. */
		fileSizes?: [number, number];
		took?: number;
		mostOpen?: number;
		mostPacked?: number;
	} = {},
) => {
	const { fileSizes = [100, 100], took = 100, ...limits } = options;
	let clock = 0;
	let answered = 0;
	const asked: { work: IFrameWork; answer: () => void; refuse: (reason: Error) => void }[] = [];
	const images: IFakeImage[] = [];
	const imageOf = (size: number) => {
		const image = { size, isClosed: false };
		images.push(image);

		return image as unknown as ImageBitmap;
	};
	const player = newPatternPlayer<ImageBitmap>({
		make: (work) =>
			new Promise<IFrameMade<ImageBitmap>>((resolve, reject) => {
				const answer = () =>
					resolve({
						image: imageOf((work.pattern as { size: number }).size),
						file: work.packing
							? ({
									size: fileSizes[work.packing === "exact" ? 0 : 1],
									of: (work.pattern as { size: number }).size,
								} as unknown as IPackedFrame)
							: null,
						area: { x: 0, y: 0, width: 200, height: 100 },
						bounds: BOX,
						took,
						packed: 0,
					});
				asked.push({ work, answer, refuse: reject });
			}),
		open: async (file) => imageOf((file as unknown as { of: number }).of),
		close: (image) => {
			(image as unknown as IFakeImage).isClosed = true;
		},
		canvasFor: blankCanvas,
		workers: 2,
		onReady: () => {},
		now: () => clock,
		...limits,
	});
	const view: TMatrix = [1, 0, 0, 1, 0, 0];
	const play = (doc: TDoc, frame: number, isPlaying = true) => {
		clock += 1000 / FPS;

		return player.play({
			doc,
			time: (frame % COUNT) / FPS,
			isPlaying,
			view,
			width: 300,
			height: 200,
		});
	};
	/** Has the page draw it itself for a few frames, and find that too slow. */
	const start = (doc: TDoc, took = 500) => {
		for (let i = 0; i < 18; i++) {
			clock += took;
			player.drewItself({ doc, time: 0, isPlaying: true }, took);
		}
	};
	/** Answers what's been asked, and lets it all arrive. */
	const answerAll = async () => {
		for (; answered < asked.length; answered++) {
			asked[answered].answer();
		}

		await new Promise((resolve) => setTimeout(resolve, 0));
	};
	/**
	 * Plays so many frames, each answered at once, and says which size of pattern was shown: 0
	 * where the page draws it itself.
	 */
	const run = async (doc: TDoc, from: number, count: number) => {
		const shown: number[] = [];
		const id = standInIdOf(standingPatternsOf(doc)[0]);

		for (let frame = from; frame < from + count; frame++) {
			const played = play(doc, frame);
			const image = played?.pictures.get(id)?.image as unknown as IFakeImage | undefined;
			shown.push(image?.size ?? 0);
			await answerAll();
		}

		return shown;
	};

	return { player, asked, images, play, start, answerAll, run };
};

const sizeAt = (frame: number) => 40 + ((frame % COUNT) / COUNT) * 20;

describe("playing patterns by pictures", () => {
	it("makes none until the page has been too slow, and takes over from a slow one at once", () => {
		const { play, start, asked } = playerWith();
		const light = movingDoc();

		// Nor for one that takes the page all the time there is, but nearly keeps up.
		for (const took of [1, 80, 120]) {
			start(light, took);
			expect(play(light, 0)).toBeNull();
			expect(asked).toHaveLength(0);
		}

		const doc = movingDoc();
		start(doc);
		// The page's own drawing of it, until the first comes.
		expect(play(doc, 0)?.pictures.size).toBe(1);
		expect(asked.length).toBeGreaterThan(0);
	});

	it("leaves a pattern the page nearly keeps up with to it until most of the loop is made", async () => {
		const { play, start, asked, answerAll } = playerWith({ took: 1000 });
		const doc = movingDoc();
		let frame = 0;
		// The page shows three frames of every four.
		start(doc, 130);

		while (frame < COUNT * 4 && play(doc, frame) === null) {
			start(doc, 130);
			await answerAll();
			frame += 1;
		}

		expect(frame).toBeLessThan(COUNT * 4);
		expect(asked.length).toBeGreaterThan(COUNT / 2);
	});

	it("shows each frame at its time once the loop has gone round, and makes none again", async () => {
		const { start, run, asked } = playerWith();
		const doc = movingDoc();
		start(doc);
		await run(doc, 0, COUNT * 2);
		const made = asked.length;
		expect(made).toBe(COUNT);
		const shown = await run(doc, 0, COUNT);

		for (const [frame, size] of shown.entries()) {
			expect(size).toBeCloseTo(sizeAt(frame), 6);
		}

		expect(asked).toHaveLength(made);
	});

	it("keeps what it has when something else in the document is changed, and as an edit is undone", async () => {
		const { start, run, asked } = playerWith();
		const doc = movingDoc();
		start(doc);
		await run(doc, 0, COUNT * 2);
		const made = asked.length;
		await run({ ...doc, shapes: [newShape(), ...doc.shapes] }, 0, COUNT);
		expect(asked).toHaveLength(made);

		const withColor = (one: TDoc, color: string): TDoc => ({
			...one,
			groups: one.groups.map((group) => ({
				...group,
				pattern: group.pattern && { ...group.pattern, colors: [color, "#ffffff"] },
			})),
		});
		await run(withColor(doc, "#ff0000"), 0, COUNT * 2);
		expect(asked.length).toBeGreaterThan(made);
		const both = asked.length;
		await run(doc, 0, COUNT);
		expect(asked).toHaveLength(both);
	});

	it("goes on with the last picture there is while the next is made, the playhead never waiting", async () => {
		const { start, play, answerAll, run } = playerWith();
		const doc = movingDoc();
		start(doc);
		await run(doc, 0, 2);
		const idAt = (frame: number) => [...(play(doc, frame)?.pictures.values() ?? [])][0].id;
		// Further on than any that has been made: more are asked for, but none has come.
		const ids = [14, 15, 16].map(idAt);
		expect(new Set(ids).size).toBe(1);
		await answerAll();
		const [size] = await run(doc, 17, 1);
		// One asked for since, a little late perhaps, but never one of what's to come.
		expect(size).toBeLessThanOrEqual(sizeAt(17));
		expect(size).toBeGreaterThan(sizeAt(12));
	});

	it("packs a loop smaller where it's too large as it is, and then has every frame of it", async () => {
		const { player, start, run, asked } = playerWith({
			fileSizes: [100, 30],
			mostOpen: OPEN_SIZE * 6,
			mostPacked: 1000,
		});
		const doc = movingDoc();
		start(doc);
		await run(doc, 0, COUNT * 4);
		expect(player.size.packed).toBeLessThanOrEqual(1000);
		const before = asked.length;
		const shown = await run(doc, 0, COUNT);
		expect(asked).toHaveLength(before);
		expect(shown).toEqual(shown.map((_, frame) => sizeAt(frame)));
		// As fine as the canvas still.
		expect(asked.every(({ work }) => work.place.scale === 1)).toBe(true);
	});

	it("goes on with the pictures of before, stretched, while the zoom changes", async () => {
		const { player, start, run } = playerWith();
		const doc = movingDoc();
		start(doc, 130);
		await run(doc, 0, COUNT * 4);
		const zoomed = (zoom: number) =>
			player.play({
				doc,
				time: 0,
				isPlaying: true,
				view: [zoom, 0, 0, zoom, 0, 0],
				width: 300,
				height: 200,
			});
		expect(zoomed(1)?.pictures.size).toBe(1);

		for (const zoom of [1.1, 1.3, 2]) {
			expect([...(zoomed(zoom)?.pictures.values() ?? [])][0]).toMatchObject({ scale: 1 });
		}
	});

	it("keeps every second frame, or fourth, of a loop there's no room for", async () => {
		const { player, start, run, asked } = playerWith({
			mostOpen: OPEN_SIZE * 6,
			mostPacked: 700,
		});
		const doc = movingDoc();
		start(doc);
		await run(doc, 0, COUNT * 3);
		// Every fourth, and one from before that was known.
		expect(player.size.packed).toBe(600);
		expect(asked.at(-1)?.work.place.scale).toBeLessThan(1);
		const before = asked.length;
		const shown = await run(doc, 0, COUNT);
		// Those between are made each time round, and packed no more.
		const again = asked.slice(before);
		expect(again.length).toBeGreaterThan(0);
		expect(again.every(({ work }) => !work.packing)).toBe(true);
		expect(shown[8]).toBeCloseTo(sizeAt(8), 6);
	});

	it("has no more open than there's room for, and lets go of every one at the end", async () => {
		const { player, start, run, images } = playerWith({ mostOpen: OPEN_SIZE * 4 });
		const doc = movingDoc();
		start(doc);
		await run(doc, 0, COUNT * 2);
		expect(player.size.open).toBeLessThanOrEqual(OPEN_SIZE * 4);
		expect(images.filter(({ isClosed }) => !isClosed).length).toBeLessThanOrEqual(4);
		player.close();
		expect(images.every(({ isClosed }) => isClosed)).toBe(true);
		expect(player.size).toMatchObject({ open: 0, packed: 0 });
	});

	it("makes the frames of a kind that goes by steps once for each of its steps", async () => {
		const { start, run, asked } = playerWith();
		const steps = PATTERN_KINDS.find(({ id }) => id === "pixelLand")?.flowSteps ?? 0;
		expect(steps).toBeGreaterThan(0);
		const doc = movingDoc("pixelLand", "flowShift", [0, 4 / steps]);
		start(doc);
		await run(doc, 0, COUNT * 2);
		expect(asked).toHaveLength(4);
	});

	it("makes only the frame at the playhead while it's dragged", () => {
		const { start, play, asked } = playerWith();
		const doc = movingDoc();
		start(doc);
		play(doc, 7, false);
		play(doc, 7, false);
		expect(asked.map(({ work }) => (work.pattern as { size: number }).size)).toEqual([sizeAt(7)]);
	});

	it("leaves it to the page where no worker can draw", async () => {
		const { start, play, asked } = playerWith();
		const doc = movingDoc();
		start(doc);
		play(doc, 0);
		asked[0].refuse(new CannotMakeError());
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(play(doc, 1)).toBeNull();
	});
});
