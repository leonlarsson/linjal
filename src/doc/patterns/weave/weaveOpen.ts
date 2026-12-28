import { dot, mod } from "#/lib/math";

import { type TPattern } from "../patternSchema";

import { strandColorsOf } from "./weaveColors";
import { type IFloat } from "./weaveDrafts";
import { type ILay, type IPass, layAt } from "./weaveParts";
import { desktopPxOf, pitchOf, settFor, spunAs, strandsAcross } from "./weavePitch";

interface ICover {
	at: number;
	half: number;
}

/** What's on top of a strand between the places it's covered, which come again every `period`. */
const floatsBetween = (covers: ICover[], period: number, less: number): IFloat[] => {
	const sorted = [...covers].sort((a, b) => a.at - b.at);

	return sorted.flatMap((cover, i) => {
		const next = sorted[i + 1] ?? { ...sorted[0], at: sorted[0].at + period };
		const from = cover.at + cover.half + less;
		const length = next.at - next.half - less - from;

		return length > 0.5 ? [{ from, length }] : [];
	});
};

interface IOpenLay {
	name: string;
	/** Which way it runs, in degrees from the pattern's own angle. */
	turn: number;
	sort: number;
	/** How far its strand `index` lies from the middle. */
	offsetOf: (index: number) => number;
	spacing: number;
	/** The lays whose strands go over it, and which of them: those whose index is `rest` past a multiple of `every`. */
	under: { lay: number; every: number; restOf: (index: number) => number }[];
}

const openLaysOf = (options: TPattern, plan: IOpenLay[], sorts: number, width: number) => {
	const { box, angle, weave, cellGap } = options;
	const pitch = pitchOf(options);
	const placed = plan.map((one) => ({ ...one, ...layAt(box, angle + one.turn) }));

	return placed.map((one, n): ILay => {
		const sett = settFor(weave, one.sort);
		const coloringOf = strandColorsOf(
			options,
			{ sort: one.sort, sorts, layIndex: n, sett },
			{ along: one.alongReach, across: layAt(box, one.turn).acrossReach },
		);

		return {
			name: one.name,
			along: one.along,
			across: one.across,
			sort: one.sort,
			step: pitch * 2,
			unit: pitch,
			desktopPx: desktopPxOf(box),
			lap: 0,
			from: -one.alongReach - pitch * 4,
			to: one.alongReach + pitch * 4,
			strands: strandsAcross(one.acrossReach, one.spacing, (index) => {
				const offset = one.offsetOf(index);
				let period = 0;
				const covers = one.under.map(({ lay, every, restOf }): ICover => {
					const other = placed[lay];
					// How the two cross: along this strand for each px across the other's.
					const slant = dot(other.across, one.along);
					const rest = restOf(index);
					const at = (k: number) =>
						(other.offsetOf(k) - dot(other.across, one.across) * offset) / slant;
					period = Math.abs(at(rest + every) - at(rest));
					const lean = Math.abs(dot(other.along, one.along) / slant);

					return { at: at(rest), half: width / 2 / Math.abs(slant) + (width / 2) * lean };
				});
				const place = { sort: one.sort, layIndex: n, index };
				const { finish, widthShare } = spunAs(options, place, sett?.stripeOf(index));

				return {
					index,
					offset,
					width: width * widthShare,
					...coloringOf(index, one.spacing),
					floats: floatsBetween(
						covers.map((cover) => ({ ...cover, at: mod(cover.at, period) })),
						period,
						weave.tucksUnder ? 0 : pitch * cellGap * 0.5,
					).map((float) => ({ ...float, period, count: Number.POSITIVE_INFINITY })),
					finish,
				};
			}),
		};
	});
};

export const hexagonalOf = (options: TPattern): IPass[] => {
	const pitch = pitchOf(options);
	const spacing = pitch * 2.4;
	// Halfway between strands every way, a hole is in the middle and no three strands meet.
	const offsetOf = (index: number) => (index + 0.5) * spacing;
	const lays = openLaysOf(
		options,
		[0, 1, 2].map((n) => ({
			name: ["Across", "Falling", "Rising"][n],
			turn: n * 120,
			sort: n,
			offsetOf,
			spacing,
			under: [{ lay: (n + 2) % 3, every: 1, restOf: () => 0 }],
		})),
		3,
		(spacing / 3) * (1 - options.cellGap),
	);
	const [first, second, third] = lays;

	return [
		{ lay: first, isFloats: false },
		{ lay: third, isFloats: false },
		{ lay: third, isFloats: true },
		{ lay: second, isFloats: false },
		{ lay: second, isFloats: true },
		{ lay: first, isFloats: true },
	];
};

export const caneOf = (options: TPattern): IPass[] => {
	const pitch = pitchOf(options);
	const repeat = pitch * 4.8;
	const half = pitch * 0.42;
	const pairs = (index: number) =>
		Math.floor(index / 2) * repeat + (mod(index, 2) === 0 ? -half : half);
	const aslant = (index: number) => ((index + 0.5) * repeat) / Math.SQRT2;
	const other = (index: number) => 1 - mod(index, 2);
	const bothOf = (lay: number) => [0, 1].map((side) => ({ lay, every: 2, restOf: () => side }));
	const [down, over, falling, rising] = openLaysOf(
		options,
		[
			{
				name: "Down",
				turn: 90,
				sort: 0,
				offsetOf: pairs,
				spacing: repeat / 2,
				under: [
					{ lay: 1, every: 2, restOf: other },
					{ lay: 2, every: 1, restOf: () => 0 },
				],
			},
			{
				name: "Across",
				turn: 0,
				sort: 0,
				offsetOf: pairs,
				spacing: repeat / 2,
				under: [
					{ lay: 0, every: 2, restOf: other },
					{ lay: 3, every: 1, restOf: () => 0 },
				],
			},
			{
				name: "Falling",
				turn: 45,
				sort: 1,
				offsetOf: aslant,
				spacing: repeat / Math.SQRT2,
				under: bothOf(1),
			},
			{
				name: "Rising",
				turn: -45,
				sort: 1,
				offsetOf: aslant,
				spacing: repeat / Math.SQRT2,
				under: bothOf(0),
			},
		],
		2,
		pitch * 0.76 * (1 - options.cellGap),
	);

	return [
		{ lay: falling, isFloats: false },
		{ lay: rising, isFloats: false },
		{ lay: down, isFloats: false },
		{ lay: over, isFloats: false },
		{ lay: over, isFloats: true },
		{ lay: down, isFloats: true },
		{ lay: falling, isFloats: true },
		{ lay: rising, isFloats: true },
	];
};
