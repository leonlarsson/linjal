import { add, cross, distance, dot, lerpVec, scale, sub, type TVec } from "#/lib/math";

import { ACCENTS, type ILetter, LETTERS } from "./gradientLetters";
import type { IRibbonStroke } from "./gradientRibbons";
import type { TGradientRibbon } from "./gradientSchema";

/** How far letters lean, how far apart words are, and how large a small letter is at the most. */
const LEAN = 0.16;
const SPACE = 0.7;
const MOST_HIGH = 0.17;
/** Half of how wide the ribbon is, against its own width and the size of a letter. */
const THICKNESS = 0.68;
const MOST_THICK = 0.3;
/** How far to each side of it a pen goes round where it turns back. */
const A_TURN = 0.07;
/** How many places are written between two of a letter. */
const FINE = 4;

const placesOf = (way: string) =>
	way.split(" ").map((place) => place.split(",").map(Number) as TVec);

/** A letter as a small one, with what stands over it. */
const letterOf = (sign: string): ILetter | null => {
	const [plain, ...accents] = sign.normalize("NFD");
	const letter = LETTERS[plain];

	if (!letter || accents.length === 0) {
		return letter ?? null;
	}

	const over = accents.flatMap((accent) => ACCENTS[accent] ?? []);
	const middle = letter.wide * 0.46;

	return {
		...letter,
		// An accent takes the place of a dot.
		after: over.map((way) =>
			placesOf(way)
				.map(([x, y]) => `${x + middle},${y + 1}`)
				.join(" "),
		),
	};
};

/** What a pen does to write something, on a line that starts at 0. */
const goesOf = (text: string) => {
	const goes: TVec[][] = [];
	let after: TVec[][] = [];
	let word: TVec[] = [];
	let at = 0;
	const lift = () => {
		goes.push(...(word.length > 0 ? [word] : []), ...after);
		word = [];
		after = [];
	};

	for (const sign of text.toLowerCase().normalize("NFC")) {
		const letter = letterOf(sign);

		if (!letter || letter.isAlone) {
			lift();
		}

		if (!letter) {
			at += SPACE;
			continue;
		}

		const own = (way: string) => placesOf(way).map(([x, y]): TVec => [x + at, y]);
		const isFirst = word.length === 0 && !letter.isAlone;
		word.push(...(isFirst ? [[at, 0.04] as TVec] : []), ...own(letter.way));
		after.push(...(letter.after ?? []).map(own));
		at += letter.wide;

		if (letter.isAlone) {
			lift();
		}
	}

	lift();

	return { goes, wide: at };
};

/** Whether a ribbon writes something: with none of the letters there are, it's a plain one. */
export const writes = ({ text }: Pick<TGradientRibbon, "text">) =>
	[...text.toLowerCase().normalize("NFC")].some((sign) => letterOf(sign) !== null);

/** Where a pen turns right back it goes round a little, or a ribbon would fold there. */
const turnedRound = (places: TVec[]) =>
	places.flatMap((place, i): TVec[] => {
		const [before, after] = [places[i - 1], places[i + 1]];

		if (!before || !after) {
			return [place];
		}

		const [come, go] = [sub(place, before), sub(after, place)];
		const [long, on] = [distance(before, place), distance(place, after)];

		if (dot(come, go) > -0.6 * long * on) {
			return [place];
		}

		const [x, y] = scale(come, A_TURN / long);
		const aside: TVec = cross(come, go) < 0 ? [y, -x] : [-y, x];
		const back = sub(place, [x, y]);

		return [sub(back, aside), place, add(back, aside)];
	});

/** A curve through places, a few between each two. */
const curved = (places: TVec[]) =>
	places.flatMap((place, i): TVec[] => {
		const next = places[i + 1];

		if (!next) {
			return [place];
		}

		const [before, after] = [places[i - 1] ?? place, places[i + 2] ?? next];

		return Array.from({ length: FINE }, (_, k) => {
			const t = k / FINE;

			return [0, 1].map(
				(axis) =>
					place[axis] +
					(t *
						(next[axis] -
							before[axis] +
							t *
								(2 * before[axis] -
									5 * place[axis] +
									4 * next[axis] -
									after[axis] +
									t * (3 * place[axis] - before[axis] - 3 * next[axis] + after[axis])))) /
						2,
			) as TVec;
		});
	});

/** What a ribbon writes, and how large and where on its way: as large as there's room for, in the middle of it. */
const laidOut = ({ text, path, isClosed }: TGradientRibbon) => {
	const { goes, wide } = goesOf(text);
	const line = isClosed ? [...path, path[0]] : path;
	const far = [0];

	for (const [i, place] of line.slice(1).entries()) {
		far.push(far[i] + distance(line[i], place));
	}

	const long = far[far.length - 1];
	const size = Math.min(1 / Math.max(wide, 0.1), MOST_HIGH) * long;
	// What leans reaches farther on than it began.
	const from = (long - (wide + LEAN) * size) / 2;

	return { goes, size, from, line, far };
};

/** How large a small letter is of what a ribbon writes, or 0 for a plain one. */
export const letterSizeOf = (ribbon: TGradientRibbon) =>
	writes(ribbon) ? laidOut(ribbon).size : 0;

/** What's written, as the strokes a pen makes along the way. */
const written = (ribbon: TGradientRibbon): Omit<IRibbonStroke, "of">[] => {
	const { goes, size, from, line, far } = laidOut(ribbon);
	const on = (length: number) => {
		const next = far.findIndex((one) => one >= length);
		const i = Math.max((next < 0 ? far.length : next) - 1, 0);
		const last = Math.min(i, line.length - 2);

		return lerpVec(
			line[last],
			line[last + 1],
			(length - far[last]) / Math.max(far[last + 1] - far[last], 1e-6),
		);
	};
	const reach = Math.max(size * 0.5, 0.02);

	return goes.map((go) => ({
		path: curved(turnedRound(go)).map(([x, y]): TVec => {
			const at = from + (x + LEAN * y) * size;
			// It stands on the line as that goes round there, not at one place of it.
			const [before, after] = [on(at - reach), on(at + reach)];
			const step = Math.max(distance(before, after), 1e-6);
			const [wayX, wayY] = [(after[0] - before[0]) / step, (after[1] - before[1]) / step];
			const [ownX, ownY] = on(at);

			return [ownX - wayY * y * size, ownY + wayX * y * size];
		}),
		isClosed: false,
		width: Math.min(ribbon.width * THICKNESS, MOST_THICK) * size,
		isFine: true,
	}));
};

/** The strokes ribbons are drawn in: one for each, or as many as a pen takes for what it writes. */
export const strokesOf = (ribbons: TGradientRibbon[]): IRibbonStroke[] =>
	ribbons.flatMap((ribbon, of) =>
		(writes(ribbon) ? written(ribbon) : [{ ...ribbon, isFine: false }]).map(
			({ path, isClosed, width, isFine }) => ({
				path,
				isClosed,
				width,
				isFine,
				of,
			}),
		),
	);
