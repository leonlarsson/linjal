import type { TPaint } from "../schema/paint";
import type { TShape } from "../schema/shape";

const MOST_PAIRS = 1_000_000;

const colorOf = (paint: TPaint | null) =>
	paint?.kind === "solid" ? paint.color : (paint?.kind ?? "none");

const colorsOf = ({ fill, stroke, dots }: TShape) =>
	[
		colorOf(fill),
		stroke.enabled ? colorOf(stroke.paint) : "none",
		dots.enabled ? dots.color : "none",
	].join(" ");

const widthOf = ({ stroke }: TShape) => (stroke.enabled ? stroke.width : 0);

const dotSizesOf = (shapes: TShape[]) =>
	new Set(shapes.flatMap(({ dots }) => (dots.enabled ? [dots.size.toFixed(2)] : [])));

/** A shape's name, with its dots' size where that tells it from others of its name. */
export const callingBySize = (old: TShape[], fresh: TShape[]) => {
	const [before, now] = [dotSizesOf(old), dotSizesOf(fresh)];
	const kept = [...now].filter((size) => before.has(size)).length;
	const isTelling = kept > 1 && kept * 2 > Math.min(before.size, now.size);

	return ({ name, dots }: TShape) =>
		isTelling && dots.enabled ? `${name} ${dots.size.toFixed(2)}` : name;
};

/** How alike two shapes are, 0 where one can't be the other. */
const likenessIn = (old: TShape[], fresh: TShape[], isRecolored: boolean) => {
	const nameOf = callingBySize(old, fresh);
	const looksOf = (shapes: TShape[]) =>
		shapes.map((shape) => ({
			name: nameOf(shape),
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
 * For each shape just made, the place among the old ones of the one it is now.
 * Null for one that wasn't there.
 */
export const pairedPlaces = (
	old: TShape[],
	fresh: TShape[],
	isRecolored: boolean,
): (number | null)[] => {
	const nameOf = callingBySize(old, fresh);

	if (old.length === fresh.length && old.every((shape, i) => nameOf(shape) === nameOf(fresh[i]))) {
		return fresh.map((_, i) => i);
	}

	const placeOf = new Map(old.map((shape, i) => [nameOf(shape), i]));

	// Each called something of its own, and the same ones in another order: one went behind another.
	if (
		placeOf.size === old.length &&
		new Set(fresh.map(nameOf)).size === old.length &&
		old.length === fresh.length &&
		fresh.every((shape) => placeOf.has(nameOf(shape)))
	) {
		return fresh.map((shape) => placeOf.get(nameOf(shape)) ?? null);
	}

	const [rows, columns] = [old.length, fresh.length];

	if (rows * columns > MOST_PAIRS) {
		return pairedByName(old, fresh);
	}

	const likeness = likenessIn(old, fresh, isRecolored);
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

const POINTS_ASKED = 5;

/**
 * What a shape's outline looks like, wherever the shape has been put and whatever it's called.
 * The sheet its finishes are on is as large as its backdrop, and never is it.
 */
const outlineOf = ({ points, edges, finish }: TShape) => {
	const asked = Math.min(POINTS_ASKED, points.length);
	const offsets = Array.from({ length: asked }, (_, i) => {
		const { x, y } = points[Math.floor((i * points.length) / asked)];

		return `${(x - points[0].x).toFixed(1)} ${(y - points[0].y).toFixed(1)}`;
	});

	return [finish ? "finish" : "", points.length, edges.length, ...offsets].join();
};

/**
 * For each shape a pattern holds in a document, its place among those its settings make.
 * Null for one that isn't of them.
 * Told by their outlines.
 */
export const placesAsMade = (shapes: TShape[], made: TShape[]): (number | null)[] => {
	const outlines = shapes.map(outlineOf);
	const placesOf = new Map<string, number[]>();
	const places = shapes.map((): number | null => null);

	for (const [at, shape] of made.entries()) {
		const outline = outlineOf(shape);

		if (outlines[at] === outline) {
			places[at] = at;
		} else {
			placesOf.set(outline, [...(placesOf.get(outline) ?? []), at]);
		}
	}

	for (const [i, outline] of outlines.entries()) {
		places[i] ??= placesOf.get(outline)?.shift() ?? null;
	}

	const taken = new Set(places);

	for (const i of places.keys()) {
		const next = (places[i - 1] ?? -1) + 1;

		if (places[i] === null && next < made.length && !taken.has(next)) {
			places[i] = next;
			taken.add(next);
		}
	}

	return places;
};

const wordOf = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** Ids for what a pattern's group gets that wasn't there. */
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
