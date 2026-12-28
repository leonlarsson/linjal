import { makeGroup, newShapeOf, rectShape } from "#/doc/makers";
import { turnOf } from "#/doc/patterns/pixelLand/pixelTime";
import { type IPatternMade } from "#/doc/patterns/shared/patternMade";
import type { TMarks } from "#/doc/patterns/spectrogram/soundLevels";
import { type TShape, type TTransform } from "#/doc/schema/shape";
import { lerp } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { middleOf } from "../shared/outlines";
import { backdropOf, NO_STROKE } from "../shared/outlinesShape";
import { rampOf } from "../shared/shares";

import {
	cellSizeOf,
	FEWEST_SOUND_ROWS,
	type ICells,
	type IMade,
	type TOptions,
} from "./soundLevels";
import {
	dotsOf,
	MOST_SOUND_RUNS,
	raysOf,
	roundCells,
	roundSound,
	rowsOf,
	runsIn,
	straightCells,
} from "./soundMarks";
import { areaOf, sweepShapes } from "./soundSweep";

/** What the settings that say where every mark is come to; colors, flow and sweeps aren't theirs. */
const keyOf = ({ box, seed, size, variant, spectrogram }: TOptions) =>
	JSON.stringify([box, seed, size, variant, { ...spectrogram, sweeps: null }]);

/** The last few made: one that's moving, a tile beside it and a small picture don't push each other out. */
const LAST_KEPT = 4;

const lastMade = new Map<string, IMade>();

const madeOf = (options: TOptions): IMade => {
	const key = keyOf(options);
	const known = lastMade.get(key);

	if (known) {
		return known;
	}

	const { drawnAs, layout, laneCount, colorSteps: steps } = options.spectrogram;
	const isRound = layout === "round";
	const make = (): IMade => {
		const finest = cellSizeOf(options);
		// How much of its cell a mark fills, from a hairline to more than all of it.
		const sizesOf = (cell: number, least: number, most: number) =>
			Array.from({ length: steps }, (_, i) => cell * lerp(least, most, (i + 1) / steps));

		if (drawnAs === "dots") {
			const marks = dotsOf(options, finest);

			return { marks, goingBy: () => marks, sizes: sizesOf(finest, 0.16, 1.08), isDots: true };
		}

		const isRays = drawnAs === "lines" && isRound;
		/** A sound in cells with no more to draw than there's room for, and how large they are. */
		const fitted = <T extends ICells | ReturnType<typeof roundSound>>(at: (cell: number) => T) => {
			const sound = at(finest);
			const over = runsIn(sound, isRays) / MOST_SOUND_RUNS;

			if (over <= 1) {
				return { sound, cell: finest };
			}

			// With no fewer rows to be had, there are fewer columns alone.
			const isLow = !isRound && sound.rows <= FEWEST_SOUND_ROWS * laneCount;
			const cell = finest * (isLow ? over : Math.sqrt(over));

			return { sound: at(cell), cell };
		};

		if (isRays) {
			const { sound, cell } = fitted((size) => roundSound(options, size));
			const marks = raysOf(sound, steps);

			return { marks, goingBy: () => marks, sizes: sizesOf(cell, 0.1, 0.9), isDots: false };
		}

		const { sound, cell } = fitted((size) => (isRound ? roundCells : straightCells)(options, size));
		const marks = rowsOf(sound, steps);
		let goingBy = isRound ? marks : null;

		return {
			marks,
			goingBy: () => {
				goingBy ??= rowsOf(sound, steps, true);

				return goingBy;
			},
			sizes:
				drawnAs === "lines"
					? sizesOf(cell, 0.1, 0.9)
					: Array.from({ length: steps }, () => sound.cellHeight),
			isDots: false,
		};
	};
	const made = make();
	const oldest = lastMade.keys().next().value;

	if (lastMade.size >= LAST_KEPT && oldest !== undefined) {
		lastMade.delete(oldest);
	}

	lastMade.set(key, made);

	return made;
};

/**
 * The shapes of a sound in a group, one to a step of loudness, the quietest under the rest.
 * The same points and lines go into every one of them, wherever they are, so they're traced once.
 */
const shapesOf = (
	{ sizes, isDots }: Pick<IMade, "sizes" | "isDots">,
	marks: TMarks[],
	{ box, colors }: TOptions,
	groupId: string,
	transform: Partial<TTransform> = {},
): TShape[] =>
	marks.map(({ points, edges }, i) => {
		const color = rampOf(colors, (i + 1) / marks.length);
		// Its thousands of points are known to be right, so they're not looked through one by one.
		const shape = newShapeOf({
			name: `Loudness ${i + 1}`,
			groupId,
			origin: middleOf(box),
			transform,
			fill: null,
			...(isDots
				? {
						stroke: NO_STROKE,
						dots: {
							enabled: true,
							placement: "everyPoint",
							shape: "circle",
							size: sizes[i],
							color,
						},
					}
				: {
						stroke: {
							enabled: true,
							paint: { kind: "solid", color },
							width: sizes[i],
							cap: "butt",
							join: "miter",
						},
					}),
		} as unknown as Partial<TShape>);

		return { ...shape, points, edges };
	});

export const spectrogramIn = (options: TPattern): IPatternMade => {
	const { box, flowShift, spectrogram } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const group = makeGroup("Spectrogram");
	const inside = makeGroup("Sound", { parentId: group.id, isClipped: true });
	const edge = areaOf(rectShape(box.minX, box.minY, width, height), {
		name: "Edge",
		groupId: inside.id,
		fill: null,
	});
	const made = madeOf(options);
	const gone = turnOf(flowShift);
	const marks = gone === 0 ? made.marks : made.goingBy();
	// Gone by, it's followed by itself; round a middle it only turns.
	const places: Partial<TTransform>[] =
		gone === 0
			? [{}]
			: spectrogram.layout === "round"
				? [{ rotation: -gone * 360 }]
				: [{ x: -gone * width }, { x: (1 - gone) * width }];
	const copies = places.map((place) => shapesOf(made, marks, options, inside.id, place));

	return {
		shapes: [
			backdropOf(options, group.id),
			edge,
			// Step by step, so where one copy ends and the next begins each step lies on its own color.
			...marks.flatMap((_, step) => copies.map((copy) => copy[step])),
			...spectrogram.sweeps.flatMap((sweep) => sweepShapes(options, sweep, inside.id)),
		],
		groups: [group, inside],
	};
};
