import type { TPaint, TShape } from "./schema";

/**
 * Which shape is which when a pattern is made again: one keeps the id of the shape it takes the
 * place of, however many come or go beside it, so what's selected or keyframed stays so.
 */

/** Past this many pairs to weigh against each other, shapes are told apart by their names alone. */
const MOST_PAIRS = 1_000_000;

const colorOf = (paint: TPaint | null) =>
	paint?.kind === "solid" ? paint.color : (paint?.kind ?? "none");

/** What tells shapes of one name apart: the colors they're drawn in. */
const colorsOf = ({ fill, stroke, dots }: TShape) =>
	[
		colorOf(fill),
		stroke.enabled ? colorOf(stroke.paint) : "none",
		dots.enabled ? dots.color : "none",
	].join(" ");

const widthOf = ({ stroke }: TShape) => (stroke.enabled ? stroke.width : 0);

/** How alike two shapes are, 0 where one can't be the other. */
const likenessIn = (old: TShape[], fresh: TShape[], isRecolored: boolean) => {
	const looksOf = (shapes: TShape[]) =>
		shapes.map((shape) => ({
			name: shape.name,
			colors: isRecolored ? "" : colorsOf(shape),
			width: widthOf(shape),
		}));
	const [before, now] = [looksOf(old), looksOf(fresh)];
	return (i: number, j: number) => {
		const [one, other] = [before[i], now[j]];
		return one.name === other.name
			? 4 + (one.colors === other.colors ? 2 : 0) + (one.width === other.width ? 1 : 0)
			: 0;
	};
};

/** The nth of a name is the nth of that name: quick, whatever comes and goes. */
const pairedByName = (old: TShape[], fresh: TShape[]) => {
	const placesOf = new Map<string, number[]>();
	for (const [i, { name }] of old.entries()) {
		const places = placesOf.get(name) ?? [];
		places.push(i);
		placesOf.set(name, places);
	}
	const taken = new Map<string, number>();
	return fresh.map(({ name }) => {
		const nth = taken.get(name) ?? 0;
		taken.set(name, nth + 1);
		return placesOf.get(name)?.[nth] ?? null;
	});
};

/**
 * For each shape just made, the place among the old ones of the one it is now; null for one that
 * wasn't there. They keep their order, bottom to top, so it's found as two texts are compared: with
 * the most that's alike in both, and the rest come or gone. `isRecolored` says that the colors have
 * moved, and so tell nothing.
 */
export const pairedPlaces = (
	old: TShape[],
	fresh: TShape[],
	isRecolored: boolean,
): (number | null)[] => {
	if (old.length === fresh.length && old.every(({ name }, i) => name === fresh[i].name)) {
		return fresh.map((_, i) => i);
	}
	const [rows, columns] = [old.length, fresh.length];
	if (rows * columns > MOST_PAIRS) {
		return pairedByName(old, fresh);
	}
	const likeness = likenessIn(old, fresh, isRecolored);
	// The best there is from each pair of places on, to the end of both.
	const wide = columns + 1;
	const best = new Int32Array((rows + 1) * wide);
	for (let i = rows - 1; i >= 0; i--) {
		for (let j = columns - 1; j >= 0; j--) {
			const alike = likeness(i, j);
			const paired = alike > 0 ? alike + best[(i + 1) * wide + j + 1] : 0;
			best[i * wide + j] = Math.max(paired, best[(i + 1) * wide + j], best[i * wide + j + 1]);
		}
	}
	const places = new Array<number | null>(columns).fill(null);
	for (let i = 0, j = 0; i < rows && j < columns; ) {
		const alike = likeness(i, j);
		const here = best[i * wide + j];
		if (alike > 0 && here === alike + best[(i + 1) * wide + j + 1]) {
			places[j] = i;
			i++;
			j++;
		} else if (here === best[i * wide + j + 1]) {
			j++;
		} else {
			i++;
		}
	}
	return places;
};

const wordOf = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/**
 * Ids for what a pattern's group gets that wasn't there. Each is made of its name and of how many of
 * that name are up to it, so the same settings give the same ones every time, and what's there at
 * two moments has one id at both, whatever its color is by then.
 */
export const newIdsIn = (groupId: string, taken: Iterable<string>) => {
	const used = new Set(taken);
	const counts = new Map<string, number>();
	/** Asked of each in turn, whether or not it needs one, so that it counts those before it. */
	return (name: string, keptId: string | null): string => {
		const nth = (counts.get(name) ?? 0) + 1;
		counts.set(name, nth);
		if (keptId !== null) {
			return keptId;
		}
		const start = `${groupId}-${wordOf(name)}-${nth}`;
		let id = start;
		for (let again = 2; used.has(id); again++) {
			id = `${start}-${again}`;
		}
		used.add(id);
		return id;
	};
};
