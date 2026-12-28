import type { TPaintBox } from "./schema";

/**
 * What's painted on a layer, a pixel at a time. A pixel isn't a color but what it's of (a place in the
 * document's list of colors), how light it is, and which way it faces, so the light and the palette
 * can both change after it's painted. Every channel is small whole numbers: a step of undo is a copy.
 */
export interface IPaint {
	width: number;
	height: number;
	/** What each pixel is of, as a place in the document's colors; -1 is nothing. */
	of: Int16Array;
	/** How light, in `SHADE_PARTS` of a shade. */
	shade: Int8Array;
	/** Which way it faces, in eighths: to the right, and down. */
	nx: Int8Array;
	ny: Int8Array;
	/** 1 where it's exactly the color picked, whatever the light. */
	isFixed: Uint8Array;
}

/** How finely a shade is kept: eighths, so a texture's own light and dark survive. */
export const SHADE_PARTS = 8;
export const FACING_PARTS = 8;

export const newPaint = (width: number, height: number): IPaint => {
	const size = width * height;

	return {
		width,
		height,
		of: new Int16Array(size).fill(-1),
		shade: new Int8Array(size),
		nx: new Int8Array(size),
		ny: new Int8Array(size),
		isFixed: new Uint8Array(size),
	};
};

export const copyOfPaint = (paint: IPaint): IPaint => ({
	...paint,
	of: paint.of.slice(),
	shade: paint.shade.slice(),
	nx: paint.nx.slice(),
	ny: paint.ny.slice(),
	isFixed: paint.isFixed.slice(),
});

/** Puts a box of a paint back as another copy of it has it. */
export const restorePaint = (
	paint: IPaint,
	from: IPaint,
	{ left, top, right, bottom }: IPixelBox,
) => {
	for (const channel of ["of", "shade", "nx", "ny", "isFixed"] as const) {
		for (let y = top; y < bottom; y++) {
			const start = y * paint.width + left;
			paint[channel].set(from[channel].subarray(start, start + right - left), start);
		}
	}
};

/** A box of the picture, in its pixels; `right` and `bottom` are past its last ones. */
export interface IPixelBox {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** How large the boxes a paint is kept in are: a stroke writes those it touched. */
const BOX_SIDE = 128;

/** Every channel of a pixel as one number. */
const LOOK_STEP = 256;
const lookNumber = (paint: IPaint, i: number) =>
	(((paint.of[i] * LOOK_STEP + paint.shade[i] + 128) * LOOK_STEP + paint.nx[i] + 128) * LOOK_STEP +
		paint.ny[i] +
		128) *
		2 +
	paint.isFixed[i];

const lookOf = (paint: IPaint, i: number, of: number) => {
	const look = [of, paint.shade[i], paint.nx[i], paint.ny[i], paint.isFixed[i]];

	while (look.length > 1 && look.at(-1) === 0) {
		look.pop();
	}

	return look;
};

const base64Of = (bytes: readonly number[]) => {
	let text = "";

	for (let i = 0; i < bytes.length; i += 4096) {
		text += String.fromCharCode(...bytes.slice(i, i + 4096));
	}

	return btoa(text);
};

/**
 * What a box's pixels are written as, one after another: whole numbers whose two lowest bits say
 * which of these it is. The fourth is spare.
 */
const ONE = 0;
const RUN = 1;
const AGAIN = 2;

/** How many bytes a whole number takes, seven bits to each. */
const bytesFor = (whole: number) => (whole < 128 ? 1 : whole < 16384 ? 2 : whole < 2097152 ? 3 : 4);

/** How many pixels have to be alike before it's looked into whether they've been before. */
const LEAST_ALIKE = 3;
/** How many earlier places are tried for each pixel: more makes hardly smaller boxes. */
const MOST_TRIED = 24;

/**
 * The fewest bytes a row of looks can be written in: from its end back to its start, the cheapest of
 * one pixel, a run of the same, and what's been before, for each pixel of it. Gives, for the ones a
 * token begins at, how many pixels it takes and how far back they've been (0 for a run).
 */
const shortestOf = (looks: Int32Array, costs: Uint8Array) => {
	const size = looks.length;
	/** The last place before each that begins alike. */
	const earlier = new Int32Array(size).fill(-1);
	const latest = new Map<number, number>();
	const most = costs.length + 1;

	for (let i = 0; i + LEAST_ALIKE <= size; i++) {
		// Up to 128 × 128 different looks, three of them: it stays a whole number a float can hold.
		const start = ((looks[i] + 1) * most + looks[i + 1] + 1) * most + looks[i + 2] + 1;
		earlier[i] = latest.get(start) ?? -1;
		latest.set(start, i);
	}

	const cost = new Int32Array(size + 1);
	const lengths = new Uint16Array(size);
	const distances = new Uint16Array(size);
	/** For each distance, where it was last seen to be alike and for how long from there. */
	const alikeAt = new Int32Array(size + 1).fill(-1);
	const alikeFor = new Int32Array(size + 1);
	let run = 0;

	for (let i = size - 1; i >= 0; i--) {
		run = i + 1 < size && looks[i] === looks[i + 1] ? run + 1 : 1;
		const one = looks[i] < 0 ? 1 : costs[looks[i]];
		let best = one + cost[i + 1];
		let length = 1;
		let distance = 0;

		if (run > 1) {
			const all = one + bytesFor(run - 1) + cost[i + run];

			if (all <= best) {
				best = all;
				length = run;
			}
		}

		// Well inside a run there's nothing to find that the run itself isn't.
		const isInside = run > 8 && i > 0 && looks[i - 1] === looks[i];

		for (
			let from = isInside ? -1 : earlier[i], tried = 0;
			from >= 0 && tried < MOST_TRIED;
			tried++
		) {
			const back = i - from;
			let alike = alikeAt[back] === i + 1 ? alikeFor[back] + 1 : 0;

			if (alike === 0) {
				alike = LEAST_ALIKE;

				while (i + alike < size && looks[from + alike] === looks[i + alike]) {
					alike += 1;
				}
			}

			alikeAt[back] = i;
			alikeFor[back] = alike;
			const all = bytesFor(alike * 4) + bytesFor(back) + cost[i + alike];

			if (all < best) {
				best = all;
				length = alike;
				distance = back;
			}

			from = earlier[from];
		}

		cost[i] = best;
		lengths[i] = length;
		distances[i] = distance;
	}

	return { lengths, distances };
};

/** Places from the most counted to the least, those counted alike in the order they came. */
const rankOf = (counts: Uint32Array) => {
	const order = Array.from(counts, (_, i) => i).sort((a, b) => counts[b] - counts[a] || a - b);
	const ranks = new Uint32Array(counts.length);
	order.forEach((look, i) => {
		ranks[look] = i;
	});

	return { order, ranks };
};

const packedBox = (
	paint: IPaint,
	{ left, top, right, bottom }: IPixelBox,
	colorIds: readonly string[],
): TPaintBox | null => {
	const [width, height] = [right - left, bottom - top];
	/** Every pixel's look, numbered as they're met; -1 for an empty one. */
	const row = new Int32Array(width * height).fill(-1);
	const numbers = new Map<number, number>();
	/** One place each look is found. */
	const places: number[] = [];
	const starts: number[] = [];

	for (let i = 0; i < row.length; i++) {
		const at = (top + Math.floor(i / width)) * paint.width + left + (i % width);

		if (paint.of[at] < 0) {
			continue;
		}

		const key = lookNumber(paint, at);
		let number = numbers.get(key);

		if (number === undefined) {
			number = places.length;
			numbers.set(key, number);
			places.push(at);
			starts.push(0);
		}

		row[i] = number;

		if (i === 0 || row[i - 1] !== number) {
			starts[number] += 1;
		}
	}

	if (places.length === 0) {
		return null;
	}

	const costs = Uint8Array.from(rankOf(Uint32Array.from(starts)).ranks, (rank) =>
		bytesFor((rank + 1) * 4),
	);
	const { lengths, distances } = shortestOf(row, costs);
	// The most written first: their numbers take one byte.
	const counts = new Uint32Array(places.length);

	for (let i = 0; i < row.length; i += lengths[i]) {
		if (distances[i] === 0 && row[i] >= 0) {
			counts[row[i]] += 1;
		}
	}

	const { order, ranks } = rankOf(counts);
	const bytes: number[] = [];
	const say = (whole: number) => {
		let left = whole;

		while (left > 127) {
			bytes.push((left & 127) | 128);
			left >>>= 7;
		}

		bytes.push(left);
	};

	for (let i = 0; i < row.length; i += lengths[i]) {
		const look = row[i] < 0 ? 0 : ranks[row[i]] + 1;

		if (distances[i] > 0) {
			say(lengths[i] * 4 + AGAIN);
			say(distances[i]);
		} else if (lengths[i] > 1) {
			say(look * 4 + RUN);
			say(lengths[i] - 1);
		} else {
			say(look * 4 + ONE);
		}
	}

	const used = [...new Set(places.map((at) => paint.of[at]))].sort((a, b) => a - b);

	return {
		x: left,
		y: top,
		width,
		height,
		colors: used.map((of) => colorIds[of] ?? ""),
		looks: order.map((look) => lookOf(paint, places[look], used.indexOf(paint.of[places[look]]))),
		pixels: base64Of(bytes),
	};
};

const isSameBox = (one: TPaintBox, other: TPaintBox) =>
	one === other ||
	(one.pixels === other.pixels &&
		one.colors.join() === other.colors.join() &&
		one.looks.length === other.looks.length &&
		one.looks.every((look, i) => look.join() === other.looks[i].join()));

/**
 * A paint as it's kept. With what was kept before it and the box that has changed since, only the
 * boxes that touches are written again.
 */
export const packedPaint = (
	paint: IPaint,
	colorIds: readonly string[],
	since?: { kept: readonly TPaintBox[]; changed: IPixelBox },
): TPaintBox[] => {
	// Boxes someone else wrote may lie anywhere: then all of it is written afresh.
	const isOurs = (since?.kept ?? []).every(
		({ x, y, width, height }) =>
			x % BOX_SIDE === 0 &&
			y % BOX_SIDE === 0 &&
			x + width === Math.min(x + BOX_SIDE, paint.width) &&
			y + height === Math.min(y + BOX_SIDE, paint.height),
	);
	const kept = new Map((since?.kept ?? []).map((box) => [`${box.x},${box.y}`, box]));
	const boxes: TPaintBox[] = [];

	for (let top = 0; top < paint.height; top += BOX_SIDE) {
		for (let left = 0; left < paint.width; left += BOX_SIDE) {
			const box = {
				left,
				top,
				right: Math.min(left + BOX_SIDE, paint.width),
				bottom: Math.min(top + BOX_SIDE, paint.height),
			};
			const isTouched =
				!since ||
				!isOurs ||
				(since.changed.left < box.right &&
					since.changed.right > box.left &&
					since.changed.top < box.bottom &&
					since.changed.bottom > box.top);
			const last = kept.get(`${left},${top}`);
			const one = isTouched ? packedBox(paint, box, colorIds) : last;

			if (one) {
				// Come out as it was, it's the one there was, so undo holds it once.
				boxes.push(last && isSameBox(one, last) ? last : one);
			}
		}
	}

	return boxes;
};

const bytesIn = (text: string) => {
	try {
		return atob(text);
	} catch {
		// Not base64: a box with nothing in it, rather than a document that can't be drawn.
		return "";
	}
};

/**
 * What each pixel of a box is: its look's place counted from 1, 0 for an empty one. What can't be read
 * (a token of a kind this version doesn't know, a look or a distance there is none of, or too few of
 * them) leaves the rest of the box empty, and `isWhole` says so.
 */
export const looksIn = ({ width, height, looks, pixels }: TPaintBox) => {
	const row = new Uint32Array(width * height);
	const bytes = bytesIn(pixels);
	let next = 0;
	/** The next whole number; -1 where there's none, or one too large to be meant. */
	const read = () => {
		let value = 0;

		for (let shift = 0; next < bytes.length && shift < 28; shift += 7) {
			const byte = bytes.charCodeAt(next++);
			value |= (byte & 127) << shift;

			if (byte < 128) {
				return value;
			}
		}

		return -1;
	};
	let i = 0;

	while (i < row.length) {
		const said = read();
		const [kind, what] = [said & 3, said >> 2];

		if (said >= 0 && (kind === ONE || kind === RUN) && what <= looks.length) {
			const more = kind === RUN ? read() : 0;

			if (more < 0) {
				break;
			}

			row.fill(what, i, i + 1 + more);
			i += 1 + more;
		} else if (said >= 0 && kind === AGAIN && what > 0) {
			const back = read();

			if (back < 1 || back > i) {
				break;
			}

			// One at a time: it may reach into what it's writing.
			for (const until = Math.min(i + what, row.length); i < until; i++) {
				row[i] = row[i - back];
			}
		} else {
			break;
		}
	}

	return { row, isWhole: i >= row.length };
};

/** A kept paint, on a sheet of the picture's size. */
export const unpackedPaint = (
	boxes: readonly TPaintBox[],
	width: number,
	height: number,
	colorIds: readonly string[],
): IPaint => {
	const paint = newPaint(width, height);
	const placeOf = new Map(colorIds.map((id, i) => [id, i]));

	for (const box of boxes) {
		const places = box.colors.map((id) => placeOf.get(id) ?? -1);
		const { row } = looksIn(box);

		for (let i = 0; i < row.length; i++) {
			const look = row[i] > 0 ? box.looks[row[i] - 1] : null;
			const of = look ? (places[look[0]] ?? -1) : -1;
			const x = box.x + (i % box.width);
			const y = box.y + Math.floor(i / box.width);

			if (look && of >= 0 && x >= 0 && y >= 0 && x < width && y < height) {
				const at = y * width + x;
				paint.of[at] = of;
				paint.shade[at] = look[1] ?? 0;
				paint.nx[at] = look[2] ?? 0;
				paint.ny[at] = look[3] ?? 0;
				paint.isFixed[at] = look[4] ? 1 : 0;
			}
		}
	}

	return paint;
};

/** Whether any of a kept paint is exactly the color it was painted in, whatever the light. */
export const hasFixed = (boxes: readonly TPaintBox[]) =>
	boxes.some(({ looks }) => looks.some((look) => look[4]));

/** A kept paint that the light changes all of. By daylight, plain colors look as they did. */
export const litPaint = (boxes: readonly TPaintBox[]): TPaintBox[] =>
	boxes.map((box) =>
		hasFixed([box])
			? { ...box, looks: box.looks.map((look) => (look[4] ? look.slice(0, 4) : look)) }
			: box,
	);
