import { clamp, smooth, TAU } from "#/lib/math";
import { cross3 } from "#/lib/vector3";

import {
	cut,
	evenedOver,
	type IForm,
	KEPT,
	KEPT_ROUND,
	reachOf,
	STEP,
	type TDarkAt,
	type TPlace3,
	unit,
} from "./engravedForm";
import { cutTo, HAIR, isCrowdedOut, startCut, type TOnCut } from "./engravingLines";
import { type IHatch, wholeAt, widthAt } from "./hatchFields";
import { FLICK_LENGTH } from "./inkedLines";

/** The line a tube runs along, at a share of its length: its middle there and how thick it is. */
type TCourse = (share: number) => {
	at: TPlace3;
	radius: number;
	/** How much nearer than it lies it counts as, in px, for what's drawn over what. */
	over?: number;
	/** A way off that line which goes with the thing as it turns, for its lines to be told from. */
	out: TPlace3;
};

interface ITube {
	count: number;
	/** The angle its lines have before a hatch turns them (radians). */
	turn?: number;
	isClosed?: boolean;
	isOpen?: boolean;
	repeats?: number;
	isMirrored?: boolean;
}

type TMouth = NonNullable<IForm["mouth"]>;

const acrossOf = ({ facing }: TMouth): [TPlace3, TPlace3] => {
	const aside = unit([facing[1], -facing[0], 1e-9]);

	return [aside, cross3(aside, facing)];
};

const lipOf = (mouth: TMouth) => {
	const { at, radius } = mouth;
	const [a, b] = acrossOf(mouth);
	const count = Math.max(Math.ceil((TAU * radius) / STEP), 24);
	const facings = Array.from({ length: count + 1 }, (_, i): TPlace3 => {
		const [c, s] = [Math.cos((TAU * i) / count), Math.sin((TAU * i) / count)];

		return [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
	});

	return {
		facings,
		places: facings.map(
			([x, y, z]): TPlace3 => [at[0] + x * radius, at[1] + y * radius, at[2] + z * radius + 1],
		),
	};
};

const cutMouth = (mouth: TMouth, hatch: IHatch, darkAt: TDarkAt, onCut: TOnCut) => {
	const { at, facing, radius } = mouth;
	const [a, b] = acrossOf(mouth);
	const count = Math.max(Math.ceil((radius * 0.9) / hatch.spacing), 3);
	const steps = Math.max(Math.ceil((TAU * radius) / STEP), 24);

	for (let line = 0; line < count; line++) {
		const deep = line / count;
		startCut(cut, line);
		const own = radius * (1 - deep * 0.94);

		for (let i = 0; i <= steps; i++) {
			const turn = (TAU * i) / steps;
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			const n: TPlace3 = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
			const [x, y] = [
				at[0] + n[0] * own - facing[0] * deep * radius * 0.5,
				at[1] + n[1] * own - facing[1] * deep * radius * 0.5,
			];
			const z = at[2] - ((x - at[0]) * facing[0] + (y - at[1]) * facing[1]) / facing[2];
			const wall = darkAt(x, y, z, -n[0], -n[1], -n[2]);
			const dark = clamp(wall * 0.55 + 0.25 + deep * 0.6, 0, 1);
			const between = (radius / count) * Math.hypot(n[0], n[1]);
			const width = widthAt(hatch, line, between, dark);
			cutTo(cut, x, y, width, z, turn * own, wholeAt(hatch, dark));
		}

		onCut(cut);
	}
};

/** How far to each side of where it faces the viewer a tube's lines are walked, in radians. */
const SEEN = 2;

/** The largest number that goes into both, or the other where one's 0. */
const sharedBy = (a: number, b: number): number => (b === 0 ? a : sharedBy(b, a % b));

export const wrapped = (value: number, around: number) => {
	if (value > -around && value < around) {
		// What the rest does here, without a remainder, which takes its time.
		const on = value + around;

		if (on < 2 * around) {
			return on < around ? on : on - around;
		}
	}

	return ((value % around) + around) % around;
};

/** How little a tube is still turned to the viewer where its lines end, thinned, at its outline. */
const TURNED_AWAY = 0.07;

const TURNED_AWAY_ON_SHELL = 0.12;

/** A tube along a course, its lines going round it, along it or winding round it at an angle. */
export const tubeForm = (
	course: TCourse,
	{ count, turn = 0, isClosed = false, isOpen = false, repeats = 1, isMirrored = false }: ITube,
): IForm => {
	const all = count + 1;
	const at = new Float64Array(all * 3);
	const radii = new Float64Array(all);
	const ways = new Float64Array(all * 3);
	const growths = new Float64Array(all);
	const alongs = new Float64Array(all);
	/** What a way off its middle line is made of: so much of these by its cosine, its sine, always. */
	const cosines = new Float64Array(all * 3);
	const sines = new Float64Array(all * 3);
	const always = new Float64Array(all * 3);
	/** How far round it faces the viewer, never more than half a turn from the place before. */
	const faces = new Float64Array(all);
	const overs = new Float64Array(all);
	const facings: (number | null)[] = [];
	const outs: TPlace3[] = [];

	for (let i = 0; i < all; i++) {
		const one = course(i / count);
		at.set(one.at, i * 3);
		radii[i] = one.radius;
		overs[i] = one.over ?? 0;
		outs.push(one.out);
	}

	for (let i = 0; i < all; i++) {
		const before = isClosed && i === 0 ? count - 1 : Math.max(i - 1, 0);
		const next = isClosed && i === count ? 1 : Math.min(i + 1, count);
		const step: TPlace3 = [0, 1, 2].map((k) => at[next * 3 + k] - at[before * 3 + k]) as TPlace3;
		const way = unit(step);
		const growth = clamp((radii[next] - radii[before]) / (Math.hypot(...step) || 1e-9), -0.9, 0.9);
		const out = Math.sqrt(1 - growth * growth);
		const own = outs[i];
		const level = own[0] * way[0] + own[1] * way[1] + own[2] * way[2];
		const c = unit([own[0] - way[0] * level, own[1] - way[1] * level, own[2] - way[2] * level]);
		const s = cross3(way, c);
		growths[i] = growth;

		for (let k = 0; k < 3; k++) {
			ways[i * 3 + k] = way[k];
			cosines[i * 3 + k] = c[k] * out;
			sines[i * 3 + k] = s[k] * out;
			always[i * 3 + k] = -way[k] * growth;
		}

		facings.push(Math.hypot(s[2], c[2]) > HAIR ? Math.atan2(s[2], c[2]) : null);

		if (i > 0) {
			const run = Math.hypot(
				at[i * 3] - at[i * 3 - 3],
				at[i * 3 + 1] - at[i * 3 - 2],
				at[i * 3 + 2] - at[i * 3 - 1],
			);
			alongs[i] = alongs[i - 1] + (run * 2) / (radii[i - 1] + radii[i]);
		}
	}

	// Where it runs straight at the viewer it faces them no way at all: there it's as beside it.
	let faced = facings.find((facing) => facing !== null) ?? 0;
	faced = wrapped(faced + HAIR, TAU) - HAIR;

	for (let i = 0; i < all; i++) {
		// Half a turn on is as far one way as the other: always the same one.
		faced += wrapped((facings[i] ?? faced) - faced + Math.PI + HAIR, TAU) - Math.PI - HAIR;
		faces[i] = faced;
	}

	const balls = new Float64Array(all * 4);

	for (let i = 0; i < all; i++) {
		balls.set([at[i * 3], at[i * 3 + 1], at[i * 3 + 2] + overs[i], radii[i]], i * 4);
	}

	const whole = alongs[count];
	let known = 0;
	/**
	 * Which stretch of the course a place along it is in: most often the one asked for last.
	 * One right where two meet is in the second, since the tube runs a little otherwise in each.
	 */
	const stretchAt = (place: number) => {
		const along = place + HAIR;

		if (alongs[known] <= along && along < alongs[known + 1]) {
			return known;
		}

		let [low, high] = [0, count - 1];

		while (low < high) {
			const middle = (low + high + 1) >> 1;

			if (alongs[middle] <= along) {
				low = middle;
			} else {
				high = middle - 1;
			}
		}

		known = low;

		return low;
	};
	const overAt = (along: number) => {
		const i = stretchAt(clamp(along, 0, whole));
		const t = (along - alongs[i]) / (alongs[i + 1] - alongs[i] || 1);

		return overs[i] + (overs[i + 1] - overs[i]) * t;
	};
	let there = { stretch: 0, share: 0, cos: 1, sin: 0 };
	/** How much it's turned to the viewer at a place: `surfaceAt()`'s sixth number alone. */
	const facingAt = (along: number, around: number) => {
		const i = stretchAt(clamp(along, 0, whole));
		const t = (along - alongs[i]) / (alongs[i + 1] - alongs[i] || 1);
		const cos = Math.cos(around);
		const sin = Math.sin(around);
		there.stretch = i;
		there.share = t;
		there.cos = cos;
		there.sin = sin;
		const a = i * 3 + 2;
		const c = cosines[a] + (cosines[a + 3] - cosines[a]) * t;
		const s = sines[a] + (sines[a + 3] - sines[a]) * t;

		return c * cos + s * sin + always[a] + (always[a + 3] - always[a]) * t;
	};
	const surfaceAt = (along: number, around: number, into: Float64Array) => {
		facingAt(along, around);

		return surfaceThere(into);
	};
	/** `surfaceAt()` for the place `facingAt()` was last asked about. */
	const surfaceThere = (into: Float64Array) => {
		const { stretch: i, share: t, cos, sin } = there;
		const long = alongs[i + 1] - alongs[i] || 1;
		const thicker = radii[i + 1] - radii[i];
		const radius = radii[i] + thicker * t;

		for (let k = 0; k < 3; k++) {
			const a = i * 3 + k;
			const byCos = cosines[a + 3] - cosines[a];
			const bySin = sines[a + 3] - sines[a];
			const c = cosines[a] + byCos * t;
			const s = sines[a] + bySin * t;
			const own = c * cos + s * sin + always[a] + (always[a + 3] - always[a]) * t;
			const step = at[a + 3] - at[a];
			into[k] = at[a] + step * t + own * radius;
			into[3 + k] = own;

			if (k < 2) {
				const turned = byCos * cos + bySin * sin + always[a + 3] - always[a];
				into[6 + k] = (step + turned * radius + own * thicker) / long;
				into[8 + k] = (s * cos - c * sin) * radius;
			}
		}

		return radius;
	};
	const place = new Float64Array(10);
	const shadedBy = evenedOver(
		[0, whole],
		[0, TAU],
		(darkAt, along, around, opens, corner) => {
			const before = there;
			there = { ...before };
			surfaceAt(along, around, place);
			there = before;
			const p = place;

			return darkAt(p[0], p[1], p[2], p[3], p[4], p[5], 0, opens, corner);
		},
		repeats,
	);
	const end = count * 3;
	const mouth: IForm["mouth"] = isOpen
		? {
				at: [at[end], at[end + 1], at[end + 2]],
				facing: [ways[end], ways[end + 1], ways[end + 2]],
				radius: radii[count] * Math.sqrt(1 - growths[count] * growths[count]),
			}
		: null;
	// Spread evenly, so each repeat of it throws the same shadow.
	const thrown: number[] = [];
	const shades = Math.ceil(whole / 0.6 / repeats) * repeats;

	for (let i = 0; i < shades + (isClosed ? 0 : 1); i++) {
		const along = (whole * i) / shades;
		const k = stretchAt(along);
		const t = (along - alongs[k]) / (alongs[k + 1] - alongs[k] || 1);

		for (let j = k * 3; j < k * 3 + 3; j++) {
			thrown.push(at[j] * (1 - t) + at[j + 3] * t);
		}

		thrown.push(radii[k] * (1 - t) + radii[k + 1] * t);
	}

	return {
		balls,
		turn,
		reach: reachOf(balls),
		mouth,
		shades: Float64Array.from(thrown),
		edges: () => [
			...(mouth ? [lipOf(mouth)] : []),
			...[-1, 1].map((side) => {
				const found: { places: TPlace3[]; facings: TPlace3[] } = { places: [], facings: [] };
				const steps = count * 2;

				for (let i = 0; i <= steps + (isClosed ? 1 : 0); i++) {
					const along = (whole * (i > steps ? i - steps : i)) / steps;
					const k = stretchAt(along);
					const t = (along - alongs[k]) / (alongs[k + 1] - alongs[k] || 1);
					const deepAt = (of: Float64Array) => of[k * 3 + 2] * (1 - t) + of[k * 3 + 5] * t;
					const [c, s] = [deepAt(cosines), deepAt(sines)];

					if (Math.hypot(c, s) < HAIR) {
						// Straight at the viewer it has no side: the line goes on past there.
						continue;
					}

					const off = Math.acos(clamp(-deepAt(always) / Math.hypot(c, s), -1, 1));
					surfaceAt(along, Math.atan2(s, c) + side * off, place);
					found.places.push([place[0], place[1], place[2] + overAt(along)]);
					found.facings.push([place[3], place[4], place[5]]);
				}

				return found;
			}),
		],
		cut: (hatch, angle, darkAt, onCut) => {
			const darkBy = shadedBy(darkAt);
			let thickest = 0;

			for (const radius of radii) {
				thickest = Math.max(thickest, radius);
			}

			// Along `along * cos + around * sin`, in thicknesses: so an angle on it is one on the page.
			// Both are taken to whole numbers of lines, so where it closes a line meets its own like.
			let apart = hatch.spacing / thickest;
			let cos = Math.cos(angle);
			let sin = Math.sin(angle);
			const isRound = Math.abs(cos) > 0.35;
			const kept = KEPT * repeats;
			let lines = 0;

			if (isClosed && isRound) {
				lines = Math.max(Math.round((whole * Math.abs(cos)) / apart / kept), 1) * kept;
				apart = (whole * Math.abs(cos)) / lines;
			} else if (isClosed) {
				lines = Math.round((whole * Math.abs(cos)) / apart / kept) * kept;
				cos = (Math.sign(cos) * lines * apart) / whole;
			}

			const across = Math.round((TAU * sin) / apart / KEPT_ROUND) * KEPT_ROUND;
			sin = (across * apart) / TAU;
			const norm = cos * cos + sin * sin || 1;
			// What lines are told by comes back after so many, whichever way round it they're met.
			// So nothing changes as it turns, and it looks as it did where it comes to lie as it did.
			const names = sharedBy(lines / repeats, Math.abs(across));
			const isBack = (line: number) => isMirrored && wrapped(line, names) > names / 2;
			const nameOf = (line: number) => {
				const own = names > 0 ? wrapped(line, names) : line;

				return isBack(line) ? names - own : own;
			};
			const ends = isClosed ? TURNED_AWAY : TURNED_AWAY_ON_SHELL;
			const on = new Float64Array(10);
			/** Cuts the line where `facingAt()` was last asked about, `dark` there, or lifts it (-1). */
			const put = (line: number, run: number, dark: number) => {
				const radius = surfaceThere(on);
				const facing = on[5];
				const { stretch, share } = there;
				const over = overs[stretch] + (overs[stretch + 1] - overs[stretch]) * share;
				// Where it falls away steeply, a line a hair off its course isn't under what it's on.
				const steep = hatch.spacing * 0.3 * Math.sqrt(Math.max(1 - facing * facing, 0));
				const lift = Math.min(steep / Math.max(facing, 0.02), radius * (isClosed ? 0.35 : 0.2));
				const depth = on[2] + over + lift;

				if (dark >= 0) {
					const aheadX = on[6];
					const aheadY = on[7];
					const roundX = on[8];
					const roundY = on[9];
					const tx = roundX * cos - aheadX * sin;
					const ty = roundY * cos - aheadY * sin;
					const ox = aheadX * cos + roundX * sin;
					const oy = aheadY * cos + roundY * sin;
					const between =
						((Math.abs(tx * oy - ty * ox) / (Math.sqrt(tx * tx + ty * ty) || 1e-9)) * apart) / norm;

					if (!isCrowdedOut(hatch.spacing, line, between)) {
						// Where it's hardly thicker than its lines are apart, they'd be crumbs.
						const room = smooth((radius / hatch.spacing - 0.5) / 0.6);
						const rounded = (0.3 + 0.7 * smooth((facing - ends) / 0.2)) * room;
						const width = widthAt(hatch, line, between, dark) * rounded;
						cutTo(cut, on[0], on[1], width, depth, run, wholeAt(hatch, dark));

						return width > HAIR;
					}
				}

				cutTo(cut, on[0], on[1], 0, depth, run);

				return false;
			};
			// Of a stretch where a line's lifted only the ends say anything.
			// So the others are only remembered until the next is known: more than half of all places are lifted.
			let isDown = false;
			let hasLifted = false;
			const lifted = new Float64Array(4);
			const add = (line: number, along: number, around: number, run: number) => {
				const isAway = facingAt(along, around) < ends;
				const dark = isAway ? -1 : darkBy(along, wrapped(around, TAU));

				if (!isDown && dark <= hatch.startsAt) {
					hasLifted = true;
					lifted[0] = along;
					lifted[1] = around;
					lifted[2] = run;
					lifted[3] = dark;

					return;
				}

				if (hasLifted) {
					hasLifted = false;
					facingAt(lifted[0], lifted[1]);
					put(line, lifted[2], lifted[3]);
					facingAt(along, around);
				}

				isDown = put(line, run, dark);
			};
			const start = (line: number, flicksRound?: number) => {
				startCut(cut, line, flicksRound);
				isDown = false;
				hasLifted = false;
			};

			if (isRound) {
				const met = new Map<number, number[]>();
				// A hair on, so a line right where it closes is met once, however that's rounded.
				const levelAt = (i: number) => (alongs[i] * cos + faces[i] * sin) / apart + HAIR;

				for (let i = 0; i < count; i++) {
					const [from, to] = [levelAt(i), levelAt(i + 1)];
					const [low, high] = [Math.min(from, to), Math.max(from, to)];

					for (let line = Math.ceil(low); line < high; line++) {
						const t = (line - from) / (to - from);
						const facing = faces[i] + (faces[i + 1] - faces[i]) * t;
						const others = met.get(line) ?? [];

						if (others.some((other) => Math.abs(other - facing) < SEEN)) {
							continue;
						}

						met.set(line, [...others, facing]);
						const radius = radii[i] + (radii[i + 1] - radii[i]) * t;
						const steps = Math.max(Math.ceil((SEEN * 2 * radius) / STEP), 8);
						const name = nameOf(line);
						// Its flicks come out whole round it, so they stay where they are as it turns.
						const flick = FLICK_LENGTH * hatch.spacing;
						const flicksRound = Math.max(Math.round((TAU * radius) / flick), 1);
						start(name, flicksRound);
						const away = ((isBack(line) ? -flick : flick) * flicksRound) / TAU;

						for (let step = 0; step <= steps; step++) {
							const around = facing + SEEN * ((2 * step) / steps - 1);
							const along = (line * apart - around * sin) / cos;

							if (isClosed || (along >= 0 && along <= whole)) {
								// Right where it closes is where it begins, not where it ends.
								const onTube = isClosed ? wrapped(along + HAIR, whole) - HAIR : along;
								add(line, onTube, around, around * away);
							}
						}

						onCut(cut);
					}
				}
			} else {
				for (let line = 0; line < Math.abs(across); line++) {
					start(line);
					let run = 0;
					let along = 0;

					while (along < whole) {
						const radius = radii[stretchAt(along)];
						add(line, along, (line * apart - along * cos) / sin, run);
						run += STEP;
						along += Math.max(STEP / radius, whole / 4000);
					}

					add(line, whole, (line * apart - whole * cos) / sin, run);
					onCut(cut);
				}
			}

			if (mouth && mouth.facing[2] > 0.02) {
				cutMouth(mouth, hatch, darkAt, onCut);
			}
		},
	};
};
