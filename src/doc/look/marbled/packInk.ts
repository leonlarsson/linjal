import type { TInkStep, TMarbledPaint } from "#/doc/schema/marbled";
import { parseColor } from "#/lib/color";
import { TAU, type TVec } from "#/lib/math";

/**
 * A marbled sheet as numbers, eight to a step, the last step first.
 * A place on the sheet is taken back through them, one after the other, to the drop it came from.
 * The graphics card (`render/canvas/marbledShader.ts`) and `inkAt.ts` both read this.
 */
export const INK_NUMBERS = 8;

export const INK_STEP = {
	drop: 0,
	comb: 1,
	swirl: 2,
	ripple: 3,
	push: 4,
	passOver: 5,
	band: 6,
} as const;

/** How blunt a stylus is, as a share of its reach: the ink nearest it goes along whole. */
export const BLUNT = 0.35;
/** How far off the ink still feels it, in reaches: it fades to nothing there, so nothing beyond is worked out. */
export const FELT = 5;
/** What a push without an end would still come to there, which is taken off all of it. */
export const LEFT_AT_END = Math.exp(BLUNT - FELT);
/** A stylus pushes this often along its way, in reaches, so ink flows round it rather than jumping. */
const PUSH_EVERY = 0.35;
const MOST_PUSHES = 90;

interface IPacked {
	numbers: Float32Array;
	count: number;
}

const colorNumbers = (color: string) => {
	const { r, g, b, a } = parseColor(color);

	return [r / 255, g / 255, b / 255, a];
};

const swayOf = (
	turn: number,
	height: number,
	length: number,
	shift: number,
): number[] | undefined =>
	height === 0
		? undefined
		: [
				INK_STEP.ripple,
				Math.cos(turn),
				Math.sin(turn),
				height,
				length,
				shift - Math.floor(shift),
				0,
				0,
			];

const pushesOf = ({ places, reach }: Extract<TInkStep, { kind: "stroke" }>): number[][] => {
	const pushes: number[][] = [];

	for (let i = 1; i < places.length; i++) {
		const [[ax, ay], [bx, by]] = [places[i - 1], places[i]];
		const long = Math.hypot(bx - ax, by - ay);

		if (long < 1e-9) {
			continue;
		}

		const count = Math.min(Math.ceil(long / (reach * PUSH_EVERY)), MOST_PUSHES);

		for (let k = 0; k < count; k++) {
			const share = (k + 0.5) / count;
			const [x, y] = [ax + (bx - ax) * share, ay + (by - ay) * share];
			pushes.push([
				INK_STEP.push,
				x,
				y,
				reach,
				(bx - ax) / long,
				(by - ay) / long,
				-long / count,
				0,
			]);
		}
	}

	return pushes.reverse();
};

/** So many pushes that most places feel none of are passed over by those, in one look. */
const PASSED_TOGETHER = 6;

const passedOver = (pushes: number[][]): number[][] => {
	const made: number[][] = [];

	for (let i = 0; i < pushes.length; i += PASSED_TOGETHER) {
		const some = pushes.slice(i, i + PASSED_TOGETHER);
		const [x, y] = [1, 2].map((k) => some.reduce((sum, one) => sum + one[k], 0) / some.length);
		const moved = some.reduce((sum, one) => sum + Math.abs(one[6]), 0);
		const far = Math.max(...some.map((one) => Math.hypot(one[1] - x, one[2] - y)));
		made.push([INK_STEP.passOver, x, y, far + moved + some[0][3] * FELT, some.length, 0, 0, 0]);
		made.push(...some);
	}

	return made;
};

/** What takes a place back through a step. */
const undoing = (step: TInkStep, inks: number[][]): (number[] | undefined)[] => {
	switch (step.kind) {
		case "drop":
			return [
				[
					INK_STEP.drop,
					step.x,
					step.y,
					// A hollow one says so by its sign.
					step.isHollow ? -step.radius : step.radius,
					...inks[step.ink % inks.length],
				],
			];
		case "band":
			// Which way is across it takes one number, so there's room for its color.
			return [
				[INK_STEP.band, step.turn, step.offset, step.width / 2, ...inks[step.ink % inks.length]],
			];
		case "swirl":
			return [[INK_STEP.swirl, step.x, step.y, step.reach, -step.turn, 0, 0, 0]];
		case "ripple":
			return [swayOf(step.turn, -step.height, step.length, step.shift)];
		case "stroke":
			return passedOver(pushesOf(step));
		case "comb": {
			// One that sways is a straight one, drawn while everything else sways the other way.
			const across = step.turn - TAU / 4;

			return [
				swayOf(across, step.sway, step.swayLength, step.swayShift),
				[
					INK_STEP.comb,
					Math.cos(step.turn),
					Math.sin(step.turn),
					step.spacing,
					step.offset,
					-step.pull,
					step.grip,
					0,
				],
				swayOf(across, -step.sway, step.swayLength, step.swayShift),
			];
		}
	}
};

const packedSteps = new WeakMap<object, IPacked>();

export const packInk = (paint: Pick<TMarbledPaint, "steps" | "colors">): IPacked => {
	const known = packedSteps.get(paint);

	if (known) {
		return known;
	}

	const inks = paint.colors.map(colorNumbers);
	const rows = [...paint.steps].reverse().flatMap((step) => undoing(step, inks));
	const numbers = Float32Array.from(rows.flatMap((row) => row ?? []));
	const made = { numbers, count: numbers.length / INK_NUMBERS };
	packedSteps.set(paint, made);

	return made;
};

/** The sheet's own numbers, which the graphics card and `inkAt()` take alike. */
export const sheetOf = ({ look, sheetSize, waterColor }: TMarbledPaint) => {
	const half: TVec = [sheetSize[0] / 2, sheetSize[1] / 2];
	const isOver = (side: "sides" | "ends") => look.mirror === side || look.mirror === "four";

	return {
		half,
		water: colorNumbers(waterColor),
		folds: [isOver("sides") ? 1 : 0, isOver("ends") ? 1 : 0],
		slices: [look.sliced * half[0] * 0.5, look.sliced === 0 ? 0 : look.sliceCount],
		bleed: look.bleed ** 1.5 * 0.09,
		rim: [look.rimStrength, 0.0015 + look.rimWidth ** 1.6 * 0.09],
		relief: [look.relief, 0.0015 + look.reliefWidth ** 1.6 * 0.12],
		light: [Math.cos(look.lightTurn), Math.sin(look.lightTurn)],
		thinning: look.thinning,
		uneven: [look.unevenness, look.patchSize],
		seed: look.seed % 65536,
	};
};

export type TInkSheet = ReturnType<typeof sheetOf>;
