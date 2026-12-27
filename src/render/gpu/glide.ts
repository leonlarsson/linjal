import type { IDisplayList } from "#/doc/displayList";

import { encodeFrame, newBends } from "./encode";
import { FINDS, type IPackedFrame, packFrame, SHARE, type TValueKinds } from "./packed";

/**
 * The frames between two that were made. Most of what moves keeps its outlines and moves evenly
 * from one frame to the next, so of a loop that can't be made in time only every eighth frame or
 * so is, and those between are worked out from the numbers the graphics card draws (`encode.ts`),
 * for a hundredth of the time: everything goes by the curve through where it is in three frames in
 * a row. How far the middle one lies from halfway between its neighbors is how unevenly it moves.
 * Where that's too far, or a frame has other outlines than the one before, there's nothing between,
 * and each is made.
 */

/** How far from evenly anything may move between two frames, in the document's px. */
const MOST_OFF = 0.5;
/** The same for what's a share (how strong, how far along a gradient). */
const MOST_SHARE_OFF = 0.03;
/**
 * And for a gradient's colors, of 255: a glint that runs along it changes a few places fast, which
 * the curve follows, but most of it has to keep still.
 */
const MOST_BYTE_OFF = 56;
const NOTABLE_BYTE_OFF = 8;
const MOST_NOTABLE = 0.03;

/** A string that may be a color: the only ones that may differ. */
const HEX = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i;

const partsOf = (color: string) =>
	[1, 3, 5, 7].map((at) =>
		at < color.length ? Number.parseInt(color.slice(at, at + 2), 16) : 255,
	);

const colorOfParts = (parts: number[]) =>
	`#${parts.map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`;

/** What holds shares of something in a display list, and what finds a part of it. */
const SHARES = new Set(["opacity", "strength", "offset", "curves"]);
const FINDERS = new Set(["seed"]);

/** What only tells things apart, and is another each time it's made. */
const NAMES = new Set(["shapeId", "drawnWithId"]);

type TNumbers = ArrayLike<number> & { [at: number]: number };

/** How unevenly three numbers in a row go, as how far off halfway would be between two of them. */
const offOf = (a: number, b: number, c: number) => Math.abs(a - 2 * b + c) / 8;

const areEvenBytes = (a: Uint8Array, b: Uint8Array, c: Uint8Array) => {
	if (a.length !== b.length || b.length !== c.length) {
		return false;
	}
	let notable = 0;
	for (let i = 0; i < a.length; i++) {
		const off = offOf(a[i], b[i], c[i]);
		if (off > MOST_BYTE_OFF) {
			return false;
		}
		notable += off > NOTABLE_BYTE_OFF ? 1 : 0;
	}
	return notable <= a.length * MOST_NOTABLE;
};

const isEvenRun = (a: TNumbers, b: TNumbers, c: TNumbers, most: number) => {
	if (a.length !== b.length || b.length !== c.length) {
		return false;
	}
	for (let i = 0; i < a.length; i++) {
		if (a[i] === b[i] && b[i] === c[i]) {
			continue;
		}
		// Written so that what isn't a number is no even run.
		if (!(offOf(a[i], b[i], c[i]) <= most)) {
			return false;
		}
	}
	return true;
};

/** Whether three of a thing, one after another, are alike but for numbers that move evenly. */
const isEven = (a: unknown, b: unknown, c: unknown, name = ""): boolean => {
	if (a === b && b === c) {
		return true;
	}
	if (typeof a === "number" && typeof b === "number" && typeof c === "number") {
		return !FINDERS.has(name) && offOf(a, b, c) <= (SHARES.has(name) ? MOST_SHARE_OFF : MOST_OFF);
	}
	if (typeof a === "string" && typeof b === "string" && typeof c === "string") {
		return (
			HEX.test(a) &&
			HEX.test(b) &&
			HEX.test(c) &&
			isEvenRun(partsOf(a), partsOf(b), partsOf(c), MOST_SHARE_OFF * 255)
		);
	}
	if (!a || !b || !c || typeof a !== "object" || typeof b !== "object" || typeof c !== "object") {
		return false;
	}
	if (ArrayBuffer.isView(a)) {
		const [one, two, three] = [a, b, c] as unknown as TNumbers[];
		return isEvenRun(one, two, three, MOST_OFF);
	}
	const [one, two, three] = [a, b, c] as Record<string, unknown>[];
	const names = Object.keys(one);
	if (names.length !== Object.keys(two).length || names.length !== Object.keys(three).length) {
		return false;
	}
	const isList = Array.isArray(a);
	return names.every(
		(key) => NAMES.has(key) || isEven(one[key], two[key], three[key], isList ? name : key),
	);
};

/** How much of each of three frames is in what lies at `at`, from 0 at the first to 2 at the third. */
type TShares = [number, number, number];
const sharesAt = (at: number): TShares => [
	((at - 1) * (at - 2)) / 2,
	at * (2 - at),
	(at * (at - 1)) / 2,
];

const numbersBetween = <T extends TNumbers>(
	a: T,
	b: T,
	c: T,
	[first, second, third]: TShares,
): T => {
	const made = new (a.constructor as new (length: number) => T)(a.length);
	for (let i = 0; i < a.length; i++) {
		// What stays as it is stays exactly that, whatever it is.
		(made as TNumbers)[i] =
			a[i] === b[i] && b[i] === c[i] ? a[i] : a[i] * first + b[i] * second + c[i] * third;
	}
	return made;
};

const bytesBetween = (a: Uint8Array, b: Uint8Array, c: Uint8Array, shares: TShares) => {
	const [one, two, three] = [a, b, c].map(({ buffer }) => new Uint8ClampedArray(buffer));
	return new Uint8Array(numbersBetween(one, two, three, shares).buffer);
};

/** What lies between three of a thing, which `isEven()` has said are alike. */
const between = <T>(a: T, b: T, c: T, shares: TShares): T => {
	if (a === b && b === c) {
		return a;
	}
	const [first, second, third] = shares;
	if (typeof a === "number") {
		return (a * first + (b as number) * second + (c as number) * third) as T;
	}
	if (typeof a === "string") {
		if (!HEX.test(a)) {
			return a;
		}
		const [two, three] = [partsOf(b as string), partsOf(c as string)];
		return colorOfParts(
			partsOf(a).map((part, i) =>
				Math.min(Math.max(part * first + two[i] * second + three[i] * third, 0), 255),
			),
		) as T;
	}
	if (ArrayBuffer.isView(a)) {
		return numbersBetween(...([a, b, c] as unknown as [TNumbers, TNumbers, TNumbers]), shares) as T;
	}
	const [two, three] = [b, c] as unknown as Record<string, unknown>[];
	if (Array.isArray(a)) {
		return a.map((one, i) => between(one, two[i], three[i], shares)) as T;
	}
	const made: Record<string, unknown> = {};
	for (const [key, one] of Object.entries(a as Record<string, unknown>)) {
		made[key] = between(one, two[key], three[key], shares);
	}
	return made as T;
};

interface IMade {
	list: IDisplayList;
	frame: IPackedFrame | null;
	kinds: TValueKinds;
}

/** Whether three frames ready for the card are alike but for numbers that move evenly. */
const areEvenFrames = ([a, b, c]: IPackedFrame[], kinds: TValueKinds) => {
	if (a.outline !== b.outline || b.outline !== c.outline) {
		return false;
	}
	for (let i = 0; i < kinds.length; i++) {
		const [one, two, three] = [a.values[i], b.values[i], c.values[i]];
		if (one === two && two === three) {
			continue;
		}
		const most = kinds[i] === FINDS ? 0 : kinds[i] === SHARE ? MOST_SHARE_OFF : MOST_OFF;
		if (kinds[i] === FINDS || !(offOf(one, two, three) <= most)) {
			return false;
		}
	}
	return (
		isEvenRun(a.numbers, b.numbers, c.numbers, MOST_OFF) && areEvenBytes(a.ramps, b.ramps, c.ramps)
	);
};

/** The `every - 1` frames from the second of three frames to the third, or the first to the second. */
const framesBetween = (
	three: [IMade, IMade, IMade],
	from: 0 | 1,
	every: number,
	scale: number,
): IPackedFrame[] | null => {
	const places = Array.from({ length: every - 1 }, (_, i) => sharesAt(from + (i + 1) / every));
	const [a, b, c] = three.map(({ frame }) => frame);
	if (!a || !b || !c) {
		return null;
	}
	if (areEvenFrames([a, b, c], three[0].kinds)) {
		return places.map((shares) => ({
			...a,
			numbers: numbersBetween(a.numbers, b.numbers, c.numbers, shares),
			values: numbersBetween(a.values, b.values, c.values, shares),
			ramps: bytesBetween(a.ramps, b.ramps, c.ramps, shares),
		}));
	}
	// Dashes that run along a line come out as other numbers each time: those go by the list.
	const [listA, listB, listC] = three.map(({ list }) => list);
	if (!isEven(listA, listB, listC)) {
		return null;
	}
	const frames: IPackedFrame[] = [];
	for (const shares of places) {
		const frame = encodeFrame(between(listA, listB, listC, shares), scale);
		if (!frame) {
			return null;
		}
		frames.push(packFrame(frame).packed);
	}
	return frames;
};

/** What to make of a loop's frame that's one of a row, `every` apart. */
export interface IGlide {
	every: number;
	isFirst: boolean;
	isLast: boolean;
}

/** The frames between two of a row, by how many of them back the first is; null if there are none. */
export interface IGlided {
	back: number;
	frames: IPackedFrame[] | null;
}

/** Follows a row of frames as they're made, and gives those between once three say how it moves. */
export const newGlider = () => {
	let made: IMade[] = [];
	let bends = newBends();
	return (list: IDisplayList, scale: number, { every, isFirst, isLast }: IGlide) => {
		if (isFirst) {
			made = [];
			bends = newBends();
		}
		const encoded = encodeFrame(list, scale, bends);
		const { packed: frame, kinds } = encoded
			? packFrame(encoded)
			: { packed: null, kinds: new Uint8Array() };
		made = [...made.slice(-2), { list, frame, kinds }];
		const glided: IGlided[] = [];
		if (made.length === 3) {
			const three = made as [IMade, IMade, IMade];
			glided.push({ back: 2, frames: framesBetween(three, 0, every, scale) });
			if (isLast) {
				glided.push({ back: 1, frames: framesBetween(three, 1, every, scale) });
			}
		}
		return { frame, glided };
	};
};
