import { clamp, mod } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { middleOf } from "../shared/outlines";

import { wovenWith } from "./weaveAreas";
import { strandColorsOf } from "./weaveColors";
import { draftOf, floatsOf, type IFloat } from "./weaveDrafts";
import { type ILay, type IPass, type IRun, type IStrand, layAt } from "./weaveParts";
import { desktopPxOf, pitchOf, settFor, spunAs, strandsAcross } from "./weavePitch";
import { type ISett, ofStrand, SALT } from "./weaveStripes";

interface IStrandPlace {
	at: number;
	room: number;
	gap: number;
	whole: number;
}

interface IWarping {
	spacing: number;
	/** Whether they're all as far apart, which is what lets a draft's floats come at even steps. */
	isEven: boolean;
	sett: ISett | null;
	gap: number;
	placeOf: (index: number) => IStrandPlace;
}

const warpingOf = ({ cellGap }: TPattern, sett: ISett | null, spacing: number): IWarping => ({
	spacing: spacing * (sett?.meanWidth ?? 1),
	isEven: sett?.isEven ?? true,
	sett,
	gap: spacing * cellGap,
	placeOf: (index) => {
		if (!sett || sett.isEven) {
			const whole = spacing * (1 - cellGap);

			return { at: index * spacing, room: spacing, gap: spacing * cellGap, whole };
		}

		// A wide strand has no more air round it than a usual one, and a fine one less.
		const { widthScale } = sett.stripeOf(index);
		const [room, gap] = [widthScale * spacing, Math.min(widthScale, 1) * spacing * cellGap];

		return { at: sett.placeOf(index) * spacing, room, gap, whole: room - gap };
	},
});

/** The strands of a lay from one side of the picture to the other, and so many more either side. */
const placesAcross = (reach: number, { placeOf }: IWarping, more = 0) => {
	const places: (IStrandPlace & { index: number })[] = [];

	for (const step of [-1, 1]) {
		let past = 0;

		for (let index = step === 1 ? 0 : -1; past <= more; index += step) {
			const place = placeOf(index);
			places.push({ index, ...place });
			past += Math.abs(place.at) > reach + place.room ? 1 : 0;
		}
	}

	return places.sort((a, b) => a.index - b.index);
};

/** How many strands past the picture's edge a float is followed to, so its light lies as it would. */
const FOLLOWED_PAST = 18;

/** The fewest floats at even steps that are drawn as one. */
const LEAST_RUN = 3;

/** How far off its step a float may lie, in px. */
const OFF_STEP = 0.01;

/** Floats gathered into as few runs as they make: those of one length at even steps are one. */
const gathered = (floats: IFloat[]): IRun[] => {
	const byLength = new Map<number, IFloat[]>();

	for (const float of floats) {
		const length = Math.round(float.length * 1e3) / 1e3;
		const alike = byLength.get(length);

		if (alike) {
			alike.push(float);
		} else {
			byLength.set(length, [float]);
		}
	}

	return [...byLength].flatMap(([length, alike]) => {
		const runs: IRun[] = [];
		const isTaken = new Set<number>();

		for (let first = 0; first < alike.length; first++) {
			if (isTaken.has(first)) {
				continue;
			}

			const { from } = alike[first];
			let best: number[] = [first];

			// By the step to each of the next few, since floats of one length may take turns.
			for (let next = first + 1; next < Math.min(first + 5, alike.length); next++) {
				const period = alike[next].from - from;
				const chain = [first];

				for (let i = next; i < alike.length; i++) {
					const off = alike[i].from - (from + period * chain.length);

					if (off > OFF_STEP) {
						break;
					}

					if (off > -OFF_STEP && !isTaken.has(i)) {
						chain.push(i);
					}
				}

				if (chain.length >= LEAST_RUN && chain.length > best.length) {
					best = chain;
				}
			}

			const last = alike[best[best.length - 1]].from;

			for (const i of best) {
				isTaken.add(i);
			}

			runs.push({
				from,
				length,
				period: best.length > 1 ? (last - from) / (best.length - 1) : Number.POSITIVE_INFINITY,
				count: best.length,
			});
		}

		return runs;
	});
};

/** How much wider than usual the strands of a cloth are, down and across together. */
export const widthsOf = (setts: ReturnType<typeof settFor>[]) =>
	setts.reduce((widths, sett) => widths * (sett?.meanWidth ?? 1), 1);

export const clothOf = (options: TPattern): IPass[] => {
	const { box, angle, variant, weave, seed, cellGap } = options;
	const setts = [settFor(weave, 0), settFor(weave, 1)];
	const pitch = pitchOf(options, widthsOf(setts));
	const draft = draftOf(variant, weave);
	const warpings = [pitch, pitch * weave.weftScale].map((spacing, n) =>
		warpingOf(options, setts[n], spacing),
	);
	const waysOf = (n: number) => layAt(box, angle + (n === 0 ? 90 : 0));
	const [down, over] = [waysOf(0), waysOf(1)];
	const middle = middleOf(box);
	// Every float comes again as the draft does, unless there's more than one or strands lie unevenly.
	const isEven = weave.areas.length === 0 && warpings.every((one) => one.isEven);
	const isWarpOver = isEven
		? null
		: wovenWith(draft, weave.areas, {
				pitch,
				toEdge: (across, along) => {
					const x = middle[0] + over.along[0] * across + down.along[0] * along;
					const y = middle[1] + over.along[1] * across + down.along[1] * along;

					return Math.min(x - box.minX, box.maxX - x, y - box.minY, box.maxY - y);
				},
			});
	/** The strands of a lay that are crossed, a few more of them than are seen. */
	const crossed = isEven
		? []
		: warpings.map((one, n) =>
				placesAcross((n === 0 ? down : over).acrossReach, one, FOLLOWED_PAST),
			);
	/** Where strand `index` of a lay, `at` px from the middle, is on top, followed crossing by crossing. */
	const followed = (n: number, index: number, at: number, width: number, reach: number): IRun[] => {
		const others = crossed[1 - n];
		const isOver = ({ index: other, at: along }: (typeof others)[number]) =>
			n === 0 ? !!isWarpOver?.(index, other, at, along) : !isWarpOver?.(other, index, along, at);
		const floats: IFloat[] = [];
		const { along, across } = n === 0 ? down : over;
		const side = n === 0 ? -at : at;
		const seen = [0, 1].reduce(
			([low, high], axis) => {
				const start = middle[axis] + across[axis] * side;
				const [least, most] = axis === 0 ? [box.minX, box.maxX] : [box.minY, box.maxY];

				if (Math.abs(along[axis]) < 1e-9) {
					return [low, high];
				}

				const ends = [least - width - start, most + width - start].map((one) => one / along[axis]);

				return [Math.max(low, Math.min(...ends)), Math.min(high, Math.max(...ends))];
			},
			[-reach * 2, reach * 2],
		);
		let first = -1;

		for (let k = 0; k <= others.length; k++) {
			const isOn = k < others.length && isOver(others[k]);

			if (isOn) {
				first = first < 0 ? k : first;
				continue;
			}

			if (first < 0) {
				continue;
			}

			const [start, end] = [others[first], others[k - 1]];

			if (first === 0 && k === others.length) {
				return [{ from: 0, length: 1, period: 1, count: Number.POSITIVE_INFINITY }];
			}

			const [before, after] = weave.tucksUnder
				? [others[first - 1]?.gap ?? 0, others[k]?.gap ?? 0]
				: [-start.gap, -end.gap];
			const from = start.at - start.room / 2 - before / 2;
			const to = end.at + end.room / 2 + after / 2;
			first = -1;

			if (to > seen[0] && from < seen[1]) {
				floats.push({ from, length: to - from });
			}
		}

		return gathered(floats);
	};
	const [warp, weft] = [0, 1].map((n): ILay => {
		const isWarp = n === 0;
		const { along, across, alongReach, acrossReach } = isWarp ? down : over;
		const [own, other] = isWarp ? warpings : [warpings[1], warpings[0]];
		const step = other.spacing;
		const [count, repeat] = isWarp ? [draft.columns, draft.rows] : [draft.rows, draft.columns];
		const out = (step * cellGap * (weave.tucksUnder ? 1 : -1)) / 2;
		const drafted = Array.from({ length: isEven ? count : 0 }, (_, i) =>
			floatsOf(repeat, (j) => (isWarp ? draft.isWarpOver(i, j) : !draft.isWarpOver(j, i))).map(
				({ from, length }): IRun => ({
					...(length === repeat
						? { from: 0, length: repeat * step }
						: { from: (from - 0.5) * step - out, length: length * step + out * 2 }),
					period: repeat * step,
					count: Number.POSITIVE_INFINITY,
				}),
			),
		);
		const coloringOf = strandColorsOf(
			options,
			{ sort: n, sorts: 2, layIndex: n, sett: own.sett },
			// By the cloth as it lies unturned, so it turns as one, its colors with it.
			{ along: alongReach, across: layAt(box, isWarp ? 90 : 0).acrossReach },
		);

		return {
			name: isWarp ? "Warp" : "Weft",
			along,
			// The warp runs down, so the next of its strands is to its right, not its left.
			across: isWarp ? [-across[0] + 0, -across[1] + 0] : across,
			sort: n,
			step,
			unit: step,
			desktopPx: desktopPxOf(box),
			lap: weave.tucksUnder ? other.gap : 0,
			from: -alongReach - step,
			to: alongReach + step,
			strands: (own.isEven
				? strandsAcross(acrossReach, own.spacing, (index) => ({ index, ...own.placeOf(index) }))
				: placesAcross(acrossReach, own)
			).map(({ index, at, room, gap, whole }): IStrand => {
				const place = { sort: n, layIndex: n, index };
				const { finish, widthShare } = spunAs(options, place, own.sett?.stripeOf(index));
				const width = whole * widthShare;
				const aside = (ofStrand(seed, SALT.place + n, index) - 0.5) * (whole - width) * 0.8;

				return {
					index,
					offset: at + aside,
					// Strands that all but touch lap a hair, so nothing shows between them.
					width: width + (width === whole ? clamp(0.7 - gap, 0, 0.7) : 0),
					...coloringOf(index, own.spacing),
					floats: isEven ? drafted[mod(index, count)] : followed(n, index, at, room, alongReach),
					finish,
				};
			}),
		};
	});

	return [
		{ lay: warp, isFloats: false },
		{ lay: weft, isFloats: false },
		{ lay: weft, isFloats: true },
		{ lay: warp, isFloats: true },
	];
};
