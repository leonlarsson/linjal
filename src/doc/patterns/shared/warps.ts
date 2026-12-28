import { clamp, degToRad, type IBounds, lerp, TAU, type TVec } from "#/lib/math";

/**
 * Bends of the plane that can lie over each other as they please and never tear or fold it: what
 * Op art's figures are bent by. Each says how fast every place is pushed, and which way; all of
 * them are added up, and each place is carried along for the same while. Places carried by one
 * smooth stream never meet, so whatever two bends do to each other, cells next to each other stay
 * so, and the order they come in means nothing.
 */

/** One bend, as it lies on the page. */
export interface IBend {
	kind: "bulge" | "twirl" | "roll" | "wave";
	at: TVec;
	/** How far it reaches from its middle, in px. */
	reach: number;
	/**
	 * How strong it is: a bulge's middle comes out e to the power of this as large, a twirl's is
	 * turned by this many radians, and a wave swings this many px to either side.
	 */
	strength: number;
	/** How it ends at its rim: 1 at an edge, as a ball does, 2 and more running out like a hill. */
	fall: number;
	/** Which way a roll bends and a wave runs. */
	along: TVec;
	/** How many waves there are across it, and how far they've run, in waves. */
	waves: number;
	run: number;
}

/** A place on the page with how a small step on the sheet comes out there: `[x, y, xu, yu, xv, yv]`. */
export type TBentPlace = [number, number, number, number, number, number];

/** In how many steps a place is carried: fixed, so a bend that grows moves everything smoothly. */
const STEPS = 10;

/** What `pushAt()` fills in: the push there, and how it changes across and down. */
const push = new Float64Array(6);

/**
 * How everything together pushes a place, into `push`; without how that changes where only the
 * place is asked for, which is half the work.
 */
const pushAt = (bends: IBend[], x: number, y: number, isPlaceOnly: boolean) => {
	push.fill(0);

	for (const { kind, at, reach, strength, fall, along, waves, run } of bends) {
		if (strength === 0) {
			continue;
		}

		const dx = (x - at[0]) / reach;
		const dy = (y - at[1]) / reach;

		if (kind === "roll") {
			const off = dx * along[0] + dy * along[1];
			const left = 1 - off * off;

			if (left <= 0) {
				continue;
			}

			const share = left ** fall;
			const speed = strength * reach * off * share;
			push[0] += speed * along[0];
			push[1] += speed * along[1];

			if (isPlaceOnly) {
				continue;
			}

			const change = strength * (share - 2 * fall * off * off * left ** (fall - 1));
			push[2] += change * along[0] * along[0];
			push[3] += change * along[0] * along[1];
			push[4] += change * along[1] * along[0];
			push[5] += change * along[1] * along[1];
			continue;
		}

		const left = 1 - dx * dx - dy * dy;

		if (left <= 0) {
			continue;
		}

		const share = left ** fall;
		// How that share falls away with the distance squared, twice over.
		const slope = isPlaceOnly ? 0 : -2 * fall * left ** (fall - 1);

		if (kind === "bulge") {
			push[0] += strength * reach * dx * share;
			push[1] += strength * reach * dy * share;
			push[2] += strength * (share + slope * dx * dx);
			push[3] += strength * slope * dx * dy;
			push[4] += strength * slope * dx * dy;
			push[5] += strength * (share + slope * dy * dy);
		} else if (kind === "twirl") {
			push[0] -= strength * reach * dy * share;
			push[1] += strength * reach * dx * share;
			push[2] -= strength * slope * dx * dy;
			push[3] -= strength * (share + slope * dy * dy);
			push[4] += strength * (share + slope * dx * dx);
			push[5] += strength * slope * dx * dy;
		} else {
			const turn = Math.PI * waves;
			const phase = (dx * along[0] + dy * along[1]) * turn - run * TAU;
			const swing = strength * Math.sin(phase);
			const rise = (strength * Math.cos(phase) * turn * share) / reach;
			const changeX = rise * along[0] + (swing * slope * dx) / reach;
			const changeY = rise * along[1] + (swing * slope * dy) / reach;
			// It swings across the way it runs.
			push[0] -= swing * share * along[1];
			push[1] += swing * share * along[0];
			push[2] -= changeX * along[1];
			push[3] -= changeY * along[1];
			push[4] += changeX * along[0];
			push[5] += changeY * along[0];
		}
	}
};

/**
 * What a place is carried with: where it is with its two steps, the same a part of a step on, and
 * the four changes a step is made of. Always these same ones, since a tunnel's squares have places
 * carried by the hundred thousand and an array for each change was most of the garbage.
 */
const now = new Float64Array(6);
const on = new Float64Array(6);
const changes = [0, 1, 2, 3].map(() => new Float64Array(6));

/** Fills in how a place and the two steps from it change as everything pushes it, times `by`. */
const fillChange = (
	into: Float64Array,
	bends: IBend[],
	place: Float64Array,
	by: number,
	isPlaceOnly: boolean,
) => {
	pushAt(bends, place[0], place[1], isPlaceOnly);
	into[0] = push[0] * by;
	into[1] = push[1] * by;

	if (isPlaceOnly) {
		return;
	}

	into[2] = (push[2] * place[2] + push[3] * place[3]) * by;
	into[3] = (push[4] * place[2] + push[5] * place[3]) * by;
	into[4] = (push[2] * place[4] + push[3] * place[5]) * by;
	into[5] = (push[4] * place[4] + push[5] * place[5]) * by;
};

/** Puts `on` as far along a change as `by` says, from `now`. */
const goOn = (change: Float64Array, by: number) => {
	for (let i = 0; i < 6; i++) {
		on[i] = now[i] + change[i] * by;
	}
};

/** Whether anything bends the plane at a place. Where nothing does, nothing ever comes. */
const isBentAt = (bends: IBend[], x: number, y: number) =>
	bends.some(({ kind, at, reach, along, strength }) => {
		// A tunnel's twirl is there without a twist too, and pushes nothing.
		if (strength === 0) {
			return false;
		}

		const dx = x - at[0];
		const dy = y - at[1];

		return kind === "roll"
			? Math.abs(dx * along[0] + dy * along[1]) < reach
			: dx * dx + dy * dy < reach * reach;
	});

/** Carries a place of the flat sheet to where it comes to lie, into `now`. */
const carry = (bends: IBend[], x: number, y: number, isBack: boolean, isPlaceOnly: boolean) => {
	now.set([x, y, 1, 0, 0, 1]);
	const [first, second, third, fourth] = changes;

	if (isPlaceOnly) {
		// What the last place left there of its steps.
		for (const one of changes) {
			one.fill(0);
		}
	}

	const by = (isBack ? -1 : 1) / STEPS;

	for (let step = 0; step < STEPS; step++) {
		fillChange(first, bends, now, by, isPlaceOnly);
		goOn(first, 0.5);
		fillChange(second, bends, on, by, isPlaceOnly);
		goOn(second, 0.5);
		fillChange(third, bends, on, by, isPlaceOnly);
		goOn(third, 1);
		fillChange(fourth, bends, on, by, isPlaceOnly);

		for (let i = 0; i < 6; i++) {
			now[i] =
				now[i] +
				first[i] * (1 / 6) +
				second[i] * (1 / 3) +
				third[i] * (1 / 3) +
				fourth[i] * (1 / 6);
		}
	}
};

/** Where a place of the flat sheet comes to lie, with what becomes of a step across and one down. */
export const bentPlace = (bends: IBend[], x: number, y: number): TBentPlace => {
	if (!isBentAt(bends, x, y)) {
		return [x, y, 1, 0, 0, 1];
	}

	carry(bends, x, y, false, false);

	return [now[0], now[1], now[2], now[3], now[4], now[5]];
};

/** Where it comes to lie alone, or, with `isBack`, which place of the sheet comes to lie there. */
export const bentTo = (bends: IBend[], x: number, y: number, isBack = false): TVec => {
	if (!isBentAt(bends, x, y)) {
		return [x, y];
	}

	carry(bends, x, y, isBack, true);

	return [now[0], now[1]];
};

/** Along how many places a side of the box is followed back to the sheet. */
const PLACES_ASIDE = 48;

/**
 * The part of the flat sheet that shows in a box, turned by `turn` round `middle`: as nothing
 * tears, what's inside the box is what's inside its outline followed back.
 */
export const sheetShown = (bends: IBend[], box: IBounds, middle: TVec, turn: number): IBounds => {
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const shown: IBounds = {
		minX: Number.POSITIVE_INFINITY,
		minY: Number.POSITIVE_INFINITY,
		maxX: Number.NEGATIVE_INFINITY,
		maxY: Number.NEGATIVE_INFINITY,
	};
	const follow = (x: number, y: number) => {
		const [sx, sy] = bentTo(bends, x, y, true);
		const [dx, dy] = [sx - middle[0], sy - middle[1]];
		const [u, v] = [dx * cos + dy * sin, dy * cos - dx * sin];
		shown.minX = Math.min(shown.minX, u);
		shown.minY = Math.min(shown.minY, v);
		shown.maxX = Math.max(shown.maxX, u);
		shown.maxY = Math.max(shown.maxY, v);
	};

	for (let i = 0; i <= PLACES_ASIDE; i++) {
		const [x, y] = [
			lerp(box.minX, box.maxX, i / PLACES_ASIDE),
			lerp(box.minY, box.maxY, i / PLACES_ASIDE),
		];
		follow(x, box.minY);
		follow(x, box.maxY);
		follow(box.minX, y);
		follow(box.maxX, y);
	}

	return shown;
};

/** The way something points at an angle in degrees: 0 to the right, 90 down. */
export const wayOf = (angle: number): TVec => [
	Math.cos(degToRad(angle)),
	Math.sin(degToRad(angle)),
];

/** How near a place is to a bend's middle, from 1 there to 0 at its rim. */
export const nearnessTo = ({ kind, at, reach, along }: IBend, [x, y]: TVec) => {
	const [dx, dy] = [(x - at[0]) / reach, (y - at[1]) / reach];
	const out = kind === "roll" ? Math.abs(dx * along[0] + dy * along[1]) : Math.hypot(dx, dy);

	return clamp(1 - out, 0, 1);
};

/** How much of a bend's push there is at a place: all of it in its middle, none past its rim. */
export const holdOf = ({ kind, at, reach, along, fall }: IBend, [x, y]: TVec) => {
	const [dx, dy] = [(x - at[0]) / reach, (y - at[1]) / reach];
	const off = kind === "roll" ? dx * along[0] + dy * along[1] : Math.hypot(dx, dy);

	return Math.max(1 - off * off, 0) ** fall;
};
