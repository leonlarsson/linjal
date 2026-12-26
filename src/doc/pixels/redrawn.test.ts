import { afterEach, expect, it } from "vitest";

import type { IBlockImage, TBlockLook } from "./blockKit";
import { buildBlocksWith, loadBlocks } from "./blockLoader";
import { drawPixels, pictureOf } from "./draw";
import { imageToShow } from "./placed";
import { newPixels, type TPixels, type TPlacedBlock } from "./schema";

const placedAs = (id: string, block: string, x: number, rest = {}): TPlacedBlock => ({
	id,
	block,
	version: "",
	seed: 3,
	size: 1,
	isFlipped: false,
	x,
	y: 80,
	sets: {},
	...rest,
});

/** Each list of blocks on a layer of its own. */
const withBlocks = (pixels: TPixels, ...lists: TPlacedBlock[][]): TPixels => ({
	...pixels,
	layers: lists.map((blocks, i) => ({
		id: `blocks-${i}`,
		name: "Blocks",
		kind: "blocks",
		isHidden: false,
		isLocked: false,
		blocks,
	})) as never,
});

afterEach(() => buildBlocksWith(null));

it("draws only the box round what changed, and gets the picture it would draw whole", async () => {
	await loadBlocks();
	const pixels = newPixels(160, 100);
	const lamp = placedAs("lamp", "street-lamp", 50);
	const tree = placedAs("tree", "oak", 110);
	const steps = [
		[tree, lamp],
		[tree, { ...lamp, x: 62 }],
		[
			{ ...tree, size: 0.6 },
			{ ...lamp, x: 62 },
		],
		[
			{ ...tree, x: 158 },
			{ ...lamp, x: 62 },
		],
	];
	let last = pictureOf(withBlocks(pixels, steps[0]));
	for (const step of steps.slice(1)) {
		const next = withBlocks(pixels, step);
		const picture = pictureOf(next);
		expect(picture.since?.picture).toBe(last);
		expect(picture.at).toEqual(drawPixels(next).at);
		last = picture;
	}
});

it("keeps what lies under a block that changes, until that changes too", async () => {
	await loadBlocks();
	const pixels = newPixels(160, 100);
	const [far, near] = [placedAs("far", "oak", 60), placedAs("near", "oak", 80, { seed: 5 })];
	const steps = [
		[far, near],
		[far, { ...near, x: 84 }],
		[far, { ...near, x: 70 }],
		[
			{ ...far, x: 66 },
			{ ...near, x: 70 },
		],
		[
			{ ...far, x: 66 },
			{ ...near, x: 75 },
		],
	].map(([behind, before]) => withBlocks(pixels, [behind], [before], [placedAs("top", "oak", 90)]));
	for (const step of steps) {
		expect(pictureOf(step).at).toEqual(drawPixels(step).at);
	}
});

it("never turns a block back to an angle asked for before the one it shows", async () => {
	await loadBlocks();
	const asked: { look: TBlockLook; done: (image: IBlockImage) => void }[] = [];
	buildBlocksWith((look) => new Promise((done) => asked.push({ look, done })));
	const image = (): IBlockImage =>
		({
			width: 200,
			height: 100,
			footX: 100,
			footY: 99,
			of: new Int16Array(20_000).fill(1),
			shade: new Float32Array(20_000),
			nx: new Float32Array(20_000),
			ny: new Float32Array(20_000),
			glows: new Uint8Array(20_000),
		}) as unknown as IBlockImage;
	const at = (turn: number) => placedAs("home", "timber-house", 50, { sets: { turn } });
	const finish = async (place: number) => {
		const made = image();
		asked[place].done(made);
		await new Promise((resolve) => setTimeout(resolve, 0));
		return made;
	};
	imageToShow(at(0));
	const first = await finish(0);
	expect(imageToShow(at(0))).toBe(first);
	imageToShow(at(40));
	imageToShow(at(80));
	const later = await finish(2);
	expect(imageToShow(at(80))).toBe(later);
	await finish(1);
	expect(imageToShow(at(80))).toBe(later);
	// Back where it was, which is there still, and something late from the way there.
	imageToShow(at(120));
	expect(imageToShow(at(0))).toBe(first);
	await finish(asked.length - 1);
	expect(imageToShow(at(0))).toBe(first);
	expect(imageToShow(at(3))).toBe(first);
});
