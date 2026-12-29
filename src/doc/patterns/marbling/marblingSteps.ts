import type { TInkStep } from "#/doc/schema/marbled";
import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { throwAt, throwOfId } from "../shared/shares";

import { dropsOf } from "./marblingDrops";
import type { TInkTouch } from "./marblingSchema";
import { combOf, headingAt, type IBath, petals, styleOfMarbling } from "./marblingStyles";

type TBath = Omit<IBath, "places">;

/** A stylus drawn right across, each time somewhere else. */
const strokesAcross = ({ half, own, time }: TBath, seed: number): TInkStep[] =>
	Array.from({ length: own.strokeCount }, (_, i) => {
		const [side, from, to, bent] = [0, 1, 2, 3].map((k) => throwAt(i, k, seed + 71));
		const [dx, dy] = headingAt(side * TAU);
		const long = Math.hypot(...half) * 1.24;
		const off = (from - 0.5) * 1.1;
		const sway = (bent - 0.5) * 0.4 * (1 + 0.5 * Math.sin(TAU * (time + to)));

		return {
			kind: "stroke",
			places: Array.from({ length: 13 }, (_, k): TVec => {
				const along = (k / 12 - 0.5) * 2 * long;
				const aside = off + Math.sin((k / 12) * Math.PI) * sway;

				return [dx * along - dy * aside, dy * along + dx * aside];
			}),
			reach: 0.028 * own.strokeWidth,
		};
	});

const strewnSwirls = ({ half, own, time }: TBath, seed: number): TInkStep[] =>
	Array.from({ length: own.swirlCount }, (_, i) => {
		const [x, y, large, way] = [0, 1, 2, 3].map((k) => throwAt(i, k, seed + 37));

		return {
			kind: "swirl",
			x: (x * 2 - 1) * half[0],
			y: (y * 2 - 1) * half[1],
			reach: lerp(0.1, 0.3, large) * own.swirlSize,
			turn:
				TAU *
				own.swirlTurn *
				lerp(0.6, 1.3, large) *
				(way < 0.5 ? -1 : 1) *
				(1 + 0.14 * Math.sin(TAU * (time + way))),
		};
	});

const stirring = ({ own, time }: TBath, seed: number): TInkStep[] =>
	own.stir === 0
		? []
		: [0, 1, 2].map((i) => ({
				kind: "ripple",
				turn: throwAt(i, 1, seed + 11) * TAU,
				height: (0.055 * own.stir) / (i + 1) ** 0.7,
				length: (0.9 * own.stirLength) / (1 + i * 0.65),
				shift: throwAt(i, 2, seed + 11) + time * (i % 2 === 0 ? 1 : -1),
			}));

const specksOf = ({ half, own }: TBath, inks: number, seed: number): TInkStep[] =>
	Array.from({ length: own.speckCount }, (_, i) => {
		const [x, y, large, chance] = [0, 1, 2, 3].map((k) => throwAt(i, k, seed + 53));

		return {
			kind: "drop",
			x: (x * 2 - 1) * own.speckSpread * half[0],
			y: (y * 2 - 1) * own.speckSpread * half[1],
			radius: 0.007 * own.speckSize * (0.4 + large * large * 2),
			ink: Math.floor(chance * inks),
			isHollow: false,
		};
	});

/** What a hand does at one place. */
const touched = (touch: TInkTouch, { half, time }: TBath, inks: number): TInkStep[] => {
	const at: TVec = [(touch.x * 2 - 1) * half[0], (touch.y * 2 - 1) * half[1]];
	const { size, strength, parts } = touch;
	const breath = 1 + touch.unrest * Math.sin(TAU * (time + throwOfId(touch.id)));
	const turn = (touch.angle / 360) * TAU;
	const way = headingAt(turn);

	switch (touch.kind) {
		case "swirl":
			return [{ kind: "swirl", x: at[0], y: at[1], reach: size, turn: strength * TAU * breath }];
		case "stroke": {
			const far = strength * breath;

			return [
				{
					kind: "stroke",
					places: [at, [at[0] + way[0] * far, at[1] + way[1] * far]],
					reach: size * 0.2,
				},
			];
		}
		case "comb":
			return [
				{
					kind: "comb",
					turn,
					spacing: size,
					// One of its teeth goes right where it's put.
					offset: way[0] * at[1] - way[1] * at[0],
					pull: strength * 0.6 * breath,
					grip: 3,
					sway: 0,
					swayLength: 1,
					swayShift: 0,
				},
			];
		case "ripple":
			return [
				{
					kind: "ripple",
					turn,
					height: size * 0.25 * strength,
					length: size,
					shift: time - (way[0] * at[1] - way[1] * at[0]) / size,
				},
			];
		default: {
			const isBloom = touch.kind === "bloom";
			const rings = isBloom ? 4 : parts;
			const drops = Array.from(
				{ length: rings },
				(_, ring): TInkStep => ({
					kind: "drop",
					x: at[0],
					y: at[1],
					radius: (size * 0.5) / Math.sqrt(rings),
					ink: (touch.colorShift + ring) % inks,
					isHollow: false,
				}),
			);

			return isBloom ? [...drops, ...petals(at, size * 0.5, parts, turn, strength * 1.6)] : drops;
		}
	}
};

/** A step only so far done. */
const partOf = (step: TInkStep, share: number): TInkStep => {
	switch (step.kind) {
		case "drop":
			return { ...step, radius: step.radius * Math.sqrt(share) };
		case "band":
			return { ...step, width: step.width * share };
		case "comb":
			return { ...step, pull: step.pull * share };
		case "swirl":
			return { ...step, turn: step.turn * share };
		case "ripple":
			return { ...step, height: step.height * share };
		case "stroke": {
			const upTo = share * (step.places.length - 1);
			const whole = Math.floor(upTo);
			const [from, to] = [step.places[whole], step.places[whole + 1]];

			return {
				...step,
				places: [
					...step.places.slice(0, whole + 1),
					[lerp(from[0], to[0], upTo - whole), lerp(from[1], to[1], upTo - whole)],
				],
			};
		}
	}
};

/** How much there is to a step, which is how long it takes beside the others. */
const workOf = (step: TInkStep) => {
	switch (step.kind) {
		case "drop":
			return step.radius;
		case "band":
			return step.width;
		case "swirl":
			return 0.05 + Math.abs(step.turn) * step.reach;
		case "stroke":
			return 0.4;
		default:
			return 1;
	}
};

/** How much of the work the drops are, when there's more to do after them. */
const DROPS_TAKE = 0.5;
/** So many drops grow at once while they fall. */
const FALLING = 14;

const eased = (share: number) => share * share * (3 - 2 * share);

/** A sheet only so far done: each thing begun as those before it come to an end. */
const upTo = (drops: TInkStep[], after: TInkStep[], progress: number): TInkStep[] => {
	if (progress >= 1) {
		return [...drops, ...after];
	}

	const takes = after.length === 0 ? 1 : DROPS_TAKE;
	const done = (steps: TInkStep[], share: number, together: number) => {
		const works = steps.map(workOf);
		const usual = works.reduce((sum, work) => sum + work, 0) / Math.max(works.length, 1);
		const long = usual * together;
		const reached = share * (usual * works.length + long);
		let begins = 0;

		return steps.flatMap((step, i) => {
			// It has as long as the others beside it, and longer the more there is to it.
			const own = clamp((reached - begins) / Math.max(long, works[i]), 0, 1);
			begins += works[i] * Math.min(long / Math.max(long, works[i]), 1);

			return share >= 1 || own === 1 ? [step] : own <= 0 ? [] : [partOf(step, eased(own))];
		});
	};

	return [
		...done(drops, clamp(progress / takes, 0, 1), FALLING),
		...(progress <= takes
			? []
			: done(after, (progress - takes) / (1 - takes), Math.max(after.length / 6, 1.5))),
	];
};

/** Every step of a sheet: the drops, what's drawn through them, and what falls last. */
export const inkStepsOf = (options: TPattern): TInkStep[] => {
	const { box, marbling: own, colors, seed } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const unit = Math.min(width, height);
	const inks = Math.max(colors.length, 1);
	const bath: TBath = {
		half: [width / unit / 2, height / unit / 2],
		own,
		angle: (options.angle / 360) * TAU,
		// Every step goes a whole number of times round, so a whole turn is no turn.
		time: options.flowShift - Math.floor(options.flowShift),
		random: seededRandom(seed),
	};
	const { bands, drops, places } = dropsOf(options, unit, bath);
	const after = [
		// What's drawn through them is drawn where they lie in the end.
		...styleOfMarbling(options.variant).steps({ ...bath, places }),
		...(own.crossPull === 0
			? []
			: [combOf({ ...bath, own: { ...own, pull: own.crossPull } }, 0, 0.13, 0.1, 2.2)]),
		...strokesAcross(bath, seed),
		...strewnSwirls(bath, seed),
		...stirring(bath, seed),
		...specksOf(bath, inks, seed),
		...own.touches.flatMap((touch) => touched(touch, bath, inks)),
	];
	const steps = upTo([...bands, ...drops], after, own.progress);

	return own.hollowShare === 0
		? steps
		: steps.map((step) =>
				step.kind === "drop" && throwAt(step.ink, 5, seed + 19) < own.hollowShare
					? { ...step, isHollow: true }
					: step,
			);
};
