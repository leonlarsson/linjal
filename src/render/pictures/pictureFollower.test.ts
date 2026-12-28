import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { startingSettingsOf } from "#/doc/patterns/settings/simple";
import { type IPatternPicture, pictureAcross } from "#/editor/patterns/patternLink";
import { applyMatrix, IDENTITY, invert, multiply, type TMatrix, type TVec } from "#/lib/math";

import { moveBetween, newPictureFollower } from "./pictureFollower";

const PICTURE = { width: 1000, height: 600 };
const start = { ...startingSettingsOf("dither"), size: 10, angle: 0, margin: 0 };

const moved = (to: Partial<typeof start>, by: "middle" | "corner", at: TVec) => {
	const change = moveBetween(start, { ...start, ...to }, PICTURE);
	const move = change?.moves.find((one) => one.about === by)?.move;

	return move && applyMatrix(move, at).map(Math.round);
};

describe("a picture moved to stand in for one with other settings", () => {
	it("is larger about its middle or its corner", () => {
		expect(moved({ size: 20 }, "middle", [500, 300])).toEqual([500, 300]);
		expect(moved({ size: 20 }, "middle", [600, 300])).toEqual([700, 300]);
		expect(moved({ size: 20 }, "corner", [100, 50])).toEqual([200, 100]);
	});

	it("is turned the way its angle goes, and moved as far as its middle", () => {
		expect(moved({ angle: 90 }, "middle", [600, 300])).toEqual([500, 400]);
		expect(moved({ center: [0.6, 0.25] }, "middle", [500, 300])).toEqual([600, 150]);
	});

	it("isn't moved for anything else, nor for two things at once", () => {
		expect(moveBetween(start, { ...start, seed: 7 }, PICTURE)).toBeNull();
		expect(moveBetween(start, { ...start, count: 9 }, PICTURE)).toBeNull();
		expect(moveBetween(start, { ...start, size: 20, angle: 9 }, PICTURE)).toBeNull();
		expect(moveBetween(start, start, PICTURE)).toBeNull();
	});
});

/**
 * As much of a canvas as standing in asks of one, each px a gray: there's none in these tests.
 * What's drawn comes from the px it falls on, so where a thing is seen is where it was put.
 */
const canvasOf = (wide: number, tall: number) => {
	let [width, height] = [wide, tall];
	let px = new Uint8ClampedArray(width * height);
	let matrix: TMatrix = IDENTITY;
	let clips: ((at: TVec) => boolean)[] = [];
	let rect: ((at: TVec) => boolean) | null = null;
	const saved: { matrix: TMatrix; clips: typeof clips }[] = [];
	const canvas = {
		get width() {
			return width;
		},
		set width(to: number) {
			width = to;
			px = new Uint8ClampedArray(width * height);
		},
		get height() {
			return height;
		},
		set height(to: number) {
			height = to;
			px = new Uint8ClampedArray(width * height);
		},
		at: (x: number, y: number) => px[y * width + x],
		paint: (gray: (x: number, y: number) => number) => {
			px = Uint8ClampedArray.from({ length: width * height }, (_, i) =>
				gray(i % width, Math.floor(i / width)),
			);
		},
		getContext: () => ({
			save: () => {
				saved.push({ matrix, clips });
			},
			restore: () => {
				({ matrix, clips } = saved.pop() ?? { matrix: IDENTITY, clips: [] });
			},
			setTransform: (...to: TMatrix) => {
				matrix = to;
			},
			transform: (...by: TMatrix) => {
				matrix = multiply(matrix, by);
			},
			beginPath: () => {
				rect = null;
			},
			rect: (x: number, y: number, wide: number, tall: number) => {
				const back = invert(matrix);
				rect = (at) => {
					const [u, v] = back ? applyMatrix(back, at) : [Number.NaN, Number.NaN];

					return u >= x && v >= y && u <= x + wide && v <= y + tall;
				};
			},
			clip: () => {
				clips = rect ? [...clips, rect] : clips;
			},
			clearRect: () => {
				px.fill(0);
			},
			drawImage: (
				from: ReturnType<typeof canvasOf>,
				x: number,
				y: number,
				wide = from.width,
				tall = from.height,
			) => {
				const back = invert(matrix);
				const next = px.slice();

				for (let i = 0; back && i < px.length; i++) {
					const at: TVec = [(i % width) + 0.5, Math.floor(i / width) + 0.5];
					const [u, v] = applyMatrix(back, at);
					const column = Math.floor(((u - x) / wide) * from.width);
					const row = Math.floor(((v - y) / tall) * from.height);
					const isOn = column >= 0 && row >= 0 && column < from.width && row < from.height;

					if (isOn && clips.every((isIn) => isIn(at))) {
						next[i] = from.at(column, row);
					}
				}

				px = next;
			},
			getImageData: () => ({ data: px.slice() }),
		}),
	};

	return canvas;
};

describe("a slow pattern dragged larger", () => {
	const margin = 20;
	const whole = { width: 200, height: 120 };
	const placing = { x: 0, y: 0, scale: 1 };
	const pictureAt = (size: number): IPatternPicture =>
		pictureAcross({ ...start, margin, size }, whole);
	/** A disk twice as wide as its size, inside a white margin with a border drawn in it. */
	const drawnAt =
		(size: number) =>
		(x: number, y: number): number => {
			const fromEdge = Math.min(x, y, whole.width - 1 - x, whole.height - 1 - y);

			if (fromEdge < margin) {
				return fromEdge === 10 ? 0 : 255;
			}

			return Math.hypot(x - 99.5, y - 59.5) < size ? 200 : 60;
		};
	/** Every frame of a drag from one size to another, each real picture come 200 ms after it was asked for. */
	const framesOf = (from: number, to: number) => {
		const follower = newPictureFollower();
		const shown = canvasOf(whole.width, whole.height);
		const asked = Array.from({ length: 49 }, (_, i) => pictureAt(from + ((to - from) * i) / 48));
		let drawn = asked[0];
		shown.paint(drawnAt(from));

		return asked.map((picture, i) => {
			// One at a time, as they're drawn: the next is begun when the last has come.
			const come = asked[Math.max(Math.floor((i - 1) / 12) * 12, 0)];

			if (come !== drawn) {
				drawn = come;
				shown.paint(drawnAt(come.settings.size));
			}

			follower.follow(
				{ canvas: shown as unknown as HTMLCanvasElement, picture, drawn, whole, placing },
				1000 + i * 17,
			);
			const frame = shown.at;
			let wide = 0;

			while (frame(100 + wide, 60) === 200) {
				wide++;
			}

			const isFramed = Array.from(
				{ length: whole.width * whole.height },
				(_, at) => [at % whole.width, Math.floor(at / whole.width)] as const,
			).every(([x, y]) => {
				const isInFrame = Math.min(x, y, whole.width - 1 - x, whole.height - 1 - y) < margin;
				const isOfFrame = frame(x, y) === drawnAt(from)(x, y);

				return isInFrame ? isOfFrame : [60, 200].includes(frame(x, y));
			});

			return { size: picture.settings.size, real: drawn.settings.size, wide, isFramed };
		});
	};

	beforeAll(() => {
		vi.stubGlobal("document", { createElement: () => canvasOf(300, 150) });
	});
	afterAll(() => {
		vi.unstubAllGlobals();
	});

	it("never steps back, and is ahead of what's drawn once that has shown it can be", () => {
		const frames = framesOf(10, 34);

		for (let i = 1; i < frames.length; i++) {
			expect(frames[i].wide, `frame ${i}`).toBeGreaterThanOrEqual(frames[i - 1].wide);
		}

		const last = frames.slice(-10);
		expect(last.every(({ wide, real }) => wide > real + 1)).toBe(true);
		expect(last.every(({ wide, size }) => Math.abs(wide - size) <= 1)).toBe(true);
	});

	it("leaves its margin and what's drawn in it where they are", () => {
		expect(framesOf(10, 34).every(({ isFramed }) => isFramed)).toBe(true);
		const smaller = framesOf(34, 10);
		expect(smaller.every(({ isFramed }) => isFramed)).toBe(true);
		expect(smaller.at(-1)?.wide).toBeLessThan((smaller.at(-1)?.real ?? 0) - 1);
	});
});
