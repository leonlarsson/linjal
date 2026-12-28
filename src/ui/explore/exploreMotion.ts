import type { ISize } from "#/doc/artboard";

/**
 * Where everything on Explore's walls is while it moves between two of them, worked out from how
 * far along it is (0 on the wall it leaves, 1 on the one it comes to). Going in is as if
 * the wall came closer: the pattern gone to grows to the middle, the others pass by at the edges, and
 * its own six come out from behind it. Going out is the same
 * backwards. Nothing here is drawn or measured, only counted.
 */

/** Where something is: its middle, and how wide it is. */
export interface IPlace {
	x: number;
	y: number;
	width: number;
}

export interface IPose extends IPlace {
	opacity: number;
}

/** A wall's places, as the page lays them out. */
export interface IWallPlaces {
	room: ISize;
	/** How wide a picture is beside its height. */
	shape: number;
	middle: IPlace;
	six: IPlace[];
}

/**
 * What it's on the way to: one of the six, the pattern in the middle closer up (`fill`), or another
 * wall that this one's pictures aren't on (`swap`).
 */
export type TAim = { kind: "six"; place: number } | { kind: "fill" } | { kind: "swap" };

export interface IWallPoses {
	middle: IPose;
	six: IPose[];
	/** The six of the wall it's coming to; none on the way to a closer look. */
	next: IPose[];
	/** The middle of that wall, where it isn't one of these pictures. */
	swapped: IPose | null;
}

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

/** From 0 to 1 between two moments, slow at both. */
const between = (t: number, from: number, to: number) => {
	const share = clamp((t - from) / (to - from));

	return share * share * (3 - 2 * share);
};

/** The picture in the middle across the whole window, a little of it past two of its edges. */
export const fillOf = ({ room, shape }: IWallPlaces): IPlace => ({
	x: room.width / 2,
	y: room.height / 2,
	width: Math.max(room.width, room.height * shape),
});

/** On the way from one place to another, zoomed evenly: every bit of the way it grows by as much again. */
export const zoomedBetween = (from: IPlace, to: IPlace, t: number): IPlace => {
	const whole = to.width / from.width;
	const scale = whole ** t;
	const share = Math.abs(whole - 1) < 1e-6 ? t : (scale - 1) / (whole - 1);

	return {
		x: from.x + (to.x - from.x) * share,
		y: from.y + (to.y - from.y) * share,
		width: from.width * scale,
	};
};

/**
 * How much closer it comes on the way to one of the six than where it ends. On a wide wall they're
 * nearly as large as the one in the middle, and without this going in would be only a slide.
 */
const SWELL = 0.32;
/** How much further off than the zoom alone takes them those left behind go, so they clear the room. */
const PASSING = 0.45;
/**
 * How far out the six of the next wall start, beside where they end. Small ones are tucked in behind
 * the one they're round. Large ones would lie over each other there, so they close in from outside.
 */
const STARTS_OUT = { small: 0.5, large: 1.16 };
/** How much larger a wall that's swapped for another gets as it goes. */
const SWAP_ZOOM = 2;

/** How nearly as large as the middle one the six are: 1 for as large, 0 for half that or less. */
const largenessOf = ({ middle, six }: IWallPlaces) => clamp(2 - middle.width / six[0].width);

/** `other` is the wall it's swapped for, whose pictures may be of another shape. */
export const posesAt = (
	places: IWallPlaces,
	aim: TAim | null,
	t: number,
	other = places,
): IWallPoses => {
	const { middle, six } = places;
	const here: IPose = { ...middle, opacity: 1 };

	if (!aim) {
		return {
			middle: here,
			six: six.map((one) => ({ ...one, opacity: 1 })),
			next: [],
			swapped: null,
		};
	}

	const from = aim.kind === "six" ? six[aim.place] : middle;
	const to =
		aim.kind === "fill"
			? fillOf(places)
			: aim.kind === "six"
				? middle
				: { ...middle, width: middle.width * SWAP_ZOOM };
	const straight = zoomedBetween(from, to, t);
	const swell =
		aim.kind === "six" ? SWELL * largenessOf(places) * Math.sin(Math.PI * clamp(t)) ** 2 : 0;
	const now = { ...straight, width: straight.width * (1 + swell) };
	const scale = now.width / from.width;
	const passed = 1 + PASSING * between(t, 0, 1);
	const isFilling = aim.kind === "fill";
	const gone = isFilling ? between(t, 0.35, 0.95) : between(t, 0.12, 0.58);
	/** One left behind: as far from the one gone to as the zoom puts it, and further. */
	const leftBehind = (one: IPlace): IPose => ({
		x: now.x + (one.x - from.x) * scale * passed,
		y: now.y + (one.y - from.y) * scale * passed,
		width: one.width * scale,
		opacity: 1 - gone,
	});
	const isSwap = aim.kind === "swap";
	/** What the wall it's coming to is round, and how large that is beside what it'll be. */
	const { middle: nextMiddle, six: nextSix } = isSwap ? other : places;
	const round = isSwap ? nextMiddle : now;
	const share = isSwap ? 0.7 + 0.3 * between(t, 0, 1) : now.width / middle.width;
	const start =
		STARTS_OUT.small + (STARTS_OUT.large - STARTS_OUT.small) * largenessOf(isSwap ? other : places);
	const out = start + (1 - start) * between(t, 0.35, 1);

	return {
		// The very picture that's going into stays whole all the way.
		middle: isFilling
			? { ...now, opacity: 1 }
			: isSwap
				? { ...middle, opacity: 1 - between(t, 0.7, 1) }
				: leftBehind(middle),
		six: six.map((one, place) =>
			aim.kind === "six" && place === aim.place ? { ...now, opacity: 1 } : leftBehind(one),
		),
		next: isFilling
			? []
			: nextSix.map((one) => ({
					x: round.x + (one.x - nextMiddle.x) * share * out,
					y: round.y + (one.y - nextMiddle.y) * share * out,
					width: one.width * share,
					opacity: between(t, 0.48, 0.9),
				})),
		swapped: isSwap ? { ...nextMiddle, opacity: between(t, 0.1, 0.7) } : null,
	};
};

/** Which of a wall's pictures a place in the room is at: the one it's on, or the nearest. */
export const nearestTo = (
	{ middle, six, shape }: IWallPlaces,
	x: number,
	y: number,
	isThere: (place: number) => boolean,
): TAim => {
	const awayFrom = (one: IPlace) =>
		Math.hypot(
			Math.max(Math.abs(x - one.x) - one.width / 2, 0),
			Math.max(Math.abs(y - one.y) - one.width / shape / 2, 0),
		);
	let nearest: TAim = { kind: "fill" };
	let least = awayFrom(middle);

	for (const [place, one] of six.entries()) {
		const away = awayFrom(one);

		if (away < least && isThere(place)) {
			nearest = { kind: "six", place };
			least = away;
		}
	}

	return nearest;
};

/** The least a drag has to go the way of one of the six to take hold of it: within about 50°. */
const SAME_WAY = 0.64;

/**
 * What a drag of the wall brings to the middle: the picture on the side it's dragged away from, and
 * how much of the way there it has come. Null when there's none on that side.
 */
export const draggedTo = (
	{ middle, six }: IWallPlaces,
	dx: number,
	dy: number,
	isThere: (place: number) => boolean,
): { place: number; share: number } | null => {
	const length = Math.hypot(dx, dy);
	let best: { place: number; share: number } | null = null;
	let closest = SAME_WAY;

	for (const [place, one] of six.entries()) {
		const [x, y] = [one.x - middle.x, one.y - middle.y];
		const away = Math.hypot(x, y);
		const along = -(dx * x + dy * y) / Math.max(away * length, 1e-6);

		if (isThere(place) && along > closest) {
			closest = along;
			best = { place, share: Math.min((along * length) / away, 1) };
		}
	}

	return best;
};

/** The picture an arrow key goes to from another: the nearest that way, or none. */
export const nextThatWay = (
	places: IPlace[],
	from: number,
	way: "left" | "right" | "up" | "down",
	isThere: (index: number) => boolean,
): number | null => {
	const [wayX, wayY] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[way];
	let best: number | null = null;
	let least = Number.POSITIVE_INFINITY;

	for (const [index, one] of places.entries()) {
		const [x, y] = [one.x - places[from].x, one.y - places[from].y];
		const along = x * wayX + y * wayY;
		const aside = Math.abs(x * wayY) + Math.abs(y * wayX);

		// Further aside than along is another way's.
		if (index !== from && isThere(index) && along > 1 && aside <= along * 1.6) {
			const away = along + aside * 2;

			if (away < least) {
				least = away;
				best = index;
			}
		}
	}

	return best;
};
