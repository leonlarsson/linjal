import type { z } from "zod";

import { surfaceKeyOf } from "#/doc/geometry/topology";
import { newShapeOf } from "#/doc/makers";
import { type ShapeSchema, type TEdge, type TPoint, type TShape } from "#/doc/schema/shape";
import { letterWidth, type TLetterFace } from "#/doc/text/characters";
import { clamp, lerp, TAU, type TVec } from "#/lib/math";

import { cutBy, NO_STROKE } from "./parts";

/**
 * A pen for patterns that are drawings of things rather than tilings: thin lines, areas, dots and
 * small type, each in a color. Everything alike that's drawn after the same area is one shape, so
 * a sheet of twenty instruments is a hundred shapes and not thousands.
 */

/** As wide and as far as a shape's line and glow can be (`StrokeSchema`, `GlowSchema`). */
const WIDEST_LINE = 200;
const WIDEST_GLOW = 2000;

export interface IRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface IPenLine {
	color: string;
	width: number;
	isClosed?: boolean;
	/** Dashes and gaps, as long as this many of its widths. */
	dash?: number;
	/** The space between them, if not as long. */
	gap?: number;
	/** Round ends rather than cut off ones. */
	isRound?: boolean;
	glows?: boolean;
	/** Curved through its spots rather than straight between them. */
	isSmooth?: boolean;
	/** How much of its width it has at each spot, for one that swells and thins. */
	widthShares?: number[];
	/** A stroke worked out elsewhere, in place of its color, width and dashes. */
	stroke?: TShape["stroke"];
}

export interface IPenText {
	color: string;
	size: number;
	isBold?: boolean;
	align?: "left" | "center" | "right";
	/** Whether it's a reading that changes as it moves, so every digit has its shape in each frame. */
	isLive?: boolean;
	/** The face it's set in, where it isn't the typewriter's. */
	face?: TLetterFace;
	/** Room between letters, as a share of its size. */
	spacing?: number;
	/** A color round every letter, so it's read over whatever is under it. */
	halo?: string;
	/** Which way it runs, in degrees, about the place it's put. */
	turn?: number;
}

/** What a shape says of how it looks, with the rest left to the defaults. */
type TLook = Partial<z.input<typeof ShapeSchema>>;

interface IPenOptions {
	groupId: string;
	origin: TVec;
	glow: { strength: number; radius: number };
}

interface IGathered {
	name: string;
	points: TPoint[];
	edges: TEdge[];
	look: TLook;
}

const rounded = (value: number) => Math.round(value * 1000) / 1000 + 0;

/** The part of a straight line inside a box, as shares of the way along it, or null. */
const insideOf = ([ax, ay]: TVec, [bx, by]: TVec, { x, y, width, height }: IRect) => {
	let [from, to] = [0, 1];

	for (const [start, step, least, most] of [
		[ax, bx - ax, x, x + width],
		[ay, by - ay, y, y + height],
	]) {
		if (Math.abs(step) < 1e-9) {
			if (start < least || start > most) {
				return null;
			}

			continue;
		}

		const [one, other] = [(least - start) / step, (most - start) / step];
		from = Math.max(from, Math.min(one, other));
		to = Math.min(to, Math.max(one, other));
	}

	return from <= to ? [from, to] : null;
};

/** What's left of a line in a box: one run of it, several, or none. */
export const clipLine = (spots: TVec[], isClosed: boolean, box: IRect) => {
	const [right, bottom] = [box.x + box.width, box.y + box.height];
	const isIn = ([x, y]: TVec) => x >= box.x && x <= right && y >= box.y && y <= bottom;

	if (spots.every(isIn)) {
		return [{ spots, isClosed }];
	}

	const runs: { spots: TVec[]; isClosed: boolean }[] = [];
	const ends = isClosed ? [...spots, spots[0]] : spots;
	let run: TVec[] = [];
	const put = () => {
		if (run.length > 1) {
			runs.push({ spots: run, isClosed: false });
		}

		run = [];
	};

	for (let i = 1; i < ends.length; i++) {
		const [a, b] = [ends[i - 1], ends[i]];
		const inside = insideOf(a, b, box);

		if (!inside) {
			put();
			continue;
		}

		const at = (share: number): TVec => [lerp(a[0], b[0], share), lerp(a[1], b[1], share)];

		if (run.length === 0) {
			run.push(at(inside[0]));
		}

		run.push(at(inside[1]));

		if (inside[1] < 1) {
			put();
		}
	}

	put();

	return runs;
};

/** What's left of an outline in a box. */
const clipArea = (outline: TVec[], { x, y, width, height }: IRect) =>
	(
		[
			[
				[x, y],
				[-1, 0],
			],
			[
				[x + width, y],
				[1, 0],
			],
			[
				[x, y],
				[0, -1],
			],
			[
				[x, y + height],
				[0, 1],
			],
		] as [TVec, TVec][]
	).reduce((left, [on, normal]) => (left.length > 0 ? cutBy(left, on, normal) : left), outline);

/** A circle, or part of one, as a line of short pieces. Angles are in radians, 0 to the right. */
export const arcOf = (
	[cx, cy]: TVec,
	[radiusX, radiusY]: TVec,
	from = 0,
	to = TAU,
	pieces = clamp(Math.ceil((Math.max(radiusX, radiusY) * Math.abs(to - from)) / 5), 10, 160),
): TVec[] => {
	const isWhole = Math.abs(to - from) >= TAU - 1e-9;

	return Array.from({ length: isWhole ? pieces : pieces + 1 }, (_, i) => {
		const angle = lerp(from, to, i / pieces);

		return [cx + Math.cos(angle) * radiusX, cy + Math.sin(angle) * radiusY];
	});
};

const DIGITS = "0123456789.-";

/** Type lies over everything, and what's round its letters just under all of it. */
const levelOf = (key: string) => (key.startsWith("text") ? 2 : key.startsWith("halo") ? 1 : 0);

/** The cosine and sine of an angle in degrees, rounded to what every browser agrees on. */
const turnedBy = (turn: number) =>
	[Math.cos, Math.sin].map((of) => Math.round(of((turn / 180) * Math.PI) * 1e9) / 1e9);

/** How wide words are set. */
export const textWidth = (
	words: string,
	{ size, face, spacing = 0 }: Pick<IPenText, "size" | "face" | "spacing">,
) =>
	[...words].reduce((sum, one) => sum + (letterWidth(one, face) + spacing) * size, 0) -
	spacing * size;

export const makePen = ({ groupId, origin, glow }: IPenOptions) => {
	const all = new Map<string, IGathered>();
	let areas = 0;
	let count = 0;
	/** Where drawing is let through, and how what's drawn is bent on its way. */
	let window: IRect | null = null;
	let bend: ((at: TVec) => TVec) | null = null;

	const gathered = (key: string, name: string, look: () => TLook) => {
		const known = all.get(key);

		if (known) {
			return known;
		}

		const made = { name, points: [], edges: [], look: look() };
		all.set(key, made);

		return made;
	};

	const put = (
		{ points, edges }: IGathered,
		spots: TVec[],
		isClosed: boolean,
		{ isSmooth, widthShares }: Pick<IPenLine, "isSmooth" | "widthShares"> = {},
	) => {
		const first = count;

		for (const [i, [x, y]] of spots.entries()) {
			points.push({
				id: `p${count}`,
				x: rounded(x),
				y: rounded(y),
				isDot: false,
				cornerRadius: null,
				...(widthShares && { widthShare: rounded(widthShares[i] ?? 1) }),
			});
			count++;
		}

		const handleAt = (i: number, next: number, way: 1 | -1): TVec | null => {
			if (!isSmooth) {
				return null;
			}

			const last = spots.length - 1;
			const [before, after] = isClosed
				? [spots[i === 0 ? last : i - 1], spots[i === last ? 0 : i + 1]]
				: [spots[Math.max(i - 1, 0)], spots[Math.min(i + 1, last)]];
			const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
			const [ex, ey] = [spots[next][0] - spots[i][0], spots[next][1] - spots[i][1]];
			const by = (Math.sqrt(ex * ex + ey * ey) / 3 / (Math.sqrt(dx * dx + dy * dy) || 1)) * way;

			return [rounded(dx * by), rounded(dy * by)];
		};
		const join = (a: number, b: number) =>
			edges.push({
				id: `e${a}`,
				a: `p${a}`,
				b: `p${b}`,
				handleA: handleAt(a - first, b - first, 1),
				handleB: handleAt(b - first, a - first, -1),
				color: null,
				width: null,
				isHidden: false,
			});

		for (let i = first; i < count - 1; i++) {
			join(i, i + 1);
		}

		if (isClosed && spots.length > 2) {
			join(count - 1, first);
		}
	};

	/** A line bent and cut to the window, in as many pieces as a bend needs to show. */
	const shownOf = (spots: TVec[], isClosed: boolean) => {
		let bent = spots;
		const by = bend;

		if (by) {
			bent = [];
			const ends = isClosed ? [...spots, spots[0]] : spots;

			for (let i = 0; i < ends.length - 1; i++) {
				const [[ax, ay], [bx, by_]] = [ends[i], ends[i + 1]];
				const pieces = clamp(Math.ceil(Math.hypot(bx - ax, by_ - ay) / 7), 1, 200);

				for (let j = 0; j < pieces; j++) {
					bent.push(by([lerp(ax, bx, j / pieces), lerp(ay, by_, j / pieces)]));
				}
			}

			if (!isClosed && ends.length > 0) {
				bent.push(by(ends[ends.length - 1]));
			}
		}

		return window ? clipLine(bent, isClosed, window) : [{ spots: bent, isClosed }];
	};

	const line = (
		spots: TVec[],
		{
			color,
			width: wanted,
			isClosed = false,
			dash,
			gap,
			isRound,
			glows,
			isSmooth,
			widthShares,
			stroke,
		}: IPenLine,
	) => {
		const width = Math.min(wanted, WIDEST_LINE);
		const key = `${areas} ${color} ${rounded(width)} ${dash ?? 0} ${gap ?? 0} ${isRound ? 1 : 0} ${glows ? 1 : 0}`;
		const into = gathered(key, "Lines", () => ({
			fill: null,
			stroke: stroke ?? {
				enabled: true,
				paint: { kind: "solid", color },
				width: rounded(width),
				cap: isRound ? "round" : "butt",
				join: "round",
				...(dash && { dashLength: rounded(dash * width) }),
				...(gap && { dashGap: rounded(gap * width) }),
			},
			...(glows &&
				glow.strength > 0 && {
					glow: {
						enabled: true,
						strength: glow.strength,
						radius: Math.min(glow.radius, WIDEST_GLOW),
						color,
					},
				}),
		}));

		for (const run of shownOf(spots, isClosed)) {
			put(into, run.spots, run.isClosed, { isSmooth, widthShares });
		}
	};

	/**
	 * Areas of one color, which mustn't cross each other. With `holes`, those outlines (by their
	 * place in the list) are holes in the ones round them.
	 */
	const area = (
		outlines: TVec[][],
		color: string,
		name = "Area",
		holes: ReadonlySet<number> | null = null,
		{ isSmooth, line: round }: { isSmooth?: boolean; line?: { color: string; width: number } } = {},
	) => {
		areas++;
		const surfaces: TShape["surfaces"] = {};
		const into = gathered(`${areas} area`, name, () => ({
			fill: { kind: "solid", color },
			stroke: round
				? {
						enabled: true,
						paint: { kind: "solid", color: round.color },
						width: rounded(round.width),
						join: "round",
					}
				: NO_STROKE,
			...(holes && { surfaces }),
		}));
		const by = bend;
		outlines.forEach((outline, i) => {
			const bent = by ? shownWhole(outline, by) : outline;
			const left = window ? clipArea(bent, window) : bent;

			if (left.length > 2) {
				const first = into.edges.length;
				put(into, left, true, { isSmooth });

				if (holes?.has(i)) {
					surfaces[surfaceKeyOf(into.edges.slice(first).map(({ id }) => id))] = null;
				}
			}
		});
	};
	const shownWhole = (outline: TVec[], by: (at: TVec) => TVec) =>
		outline.flatMap(([ax, ay], i) => {
			const [bx, by_] = outline[(i + 1) % outline.length];
			const pieces = clamp(Math.ceil(Math.hypot(bx - ax, by_ - ay) / 7), 1, 200);

			return Array.from({ length: pieces }, (_, j) =>
				by([lerp(ax, bx, j / pieces), lerp(ay, by_, j / pieces)]),
			);
		});

	const isShown = ([x, y]: TVec, reach = 0) =>
		!window ||
		(x >= window.x + reach &&
			x <= window.x + window.width - reach &&
			y >= window.y + reach &&
			y <= window.y + window.height - reach);

	/**
	 * Round dots (or other marks), each with a size of its own from 0 to 1: `most` across at 1.
	 * They come in as many sizes as `steps`, every one a shape, so a moving picture keeps them all.
	 */
	const dots = (
		spots: { at: TVec; share: number }[],
		{
			color,
			most,
			steps = 1,
			shape = "circle",
			glows = false,
		}: {
			color: string;
			most: number;
			steps?: number;
			shape?: TShape["dots"]["shape"];
			glows?: boolean;
		},
	) => {
		const sizes = Array.from({ length: steps }, (_, step) => {
			const size = Math.max(rounded((most * (step + 1)) / steps), 0.5);

			return gathered(`${areas} dots ${color} ${size} ${shape} ${glows ? 1 : 0}`, "Dots", () => ({
				fill: null,
				stroke: NO_STROKE,
				dots: {
					enabled: true,
					placement: "everyPoint",
					shape,
					size,
					color,
				},
				...(glows &&
					glow.strength > 0 && {
						glow: {
							enabled: true,
							strength: glow.strength,
							radius: Math.min(glow.radius, WIDEST_GLOW),
							color,
						},
					}),
			}));
		});

		for (const { at, share } of spots) {
			const step = Math.round(share * steps) - 1;
			const bent = bend ? bend(at) : at;

			if (step >= 0 && isShown(bent, (most * share) / 2)) {
				put({ ...sizes[Math.min(step, steps - 1)], edges: [] }, [bent], false);
			}
		}
	};

	/** The shape that holds one character in one style, made the first time it's asked for. */
	const letterOf = (
		character: string,
		{ color, size, isBold, face, turn = 0 }: IPenText,
		level = "text",
	) =>
		gathered(
			`${level} ${color} ${rounded(size)} ${isBold ? 1 : 0} ${face ? `${face} ` : ""}${turn ? `${turn} ` : ""}${character}`,
			`Type ${character}`,
			() => ({
				fill: null,
				stroke: NO_STROKE,
				dots: {
					enabled: true,
					placement: "everyPoint",
					shape: "character",
					character,
					...(isBold && { isBold }),
					...(face && { face }),
					size: Math.max(rounded(size), 0.5),
					color,
				},
				...(turn && { transform: { rotation: turn } }),
			}),
		);

	/**
	 * Asks for every character that words in a style may come to hold as it moves, so each is a
	 * shape all the way through, whatever's written at the moment.
	 */
	const ready = (style: IPenText, characters = DIGITS) => {
		for (const character of characters) {
			letterOf(character, style);

			if (style.halo) {
				letterOf(character, { ...style, color: style.halo }, "halo");
			}
		}
	};

	/** Type, `y` the middle of its capitals. It's never bent or cut. */
	const text = (
		words: string,
		[x, y]: TVec,
		{
			color,
			size,
			isBold = false,
			align = "left",
			isLive = false,
			face,
			spacing = 0,
			halo,
			turn = 0,
		}: IPenText,
	) => {
		const letters = [...words];
		const steps = letters.map((character) => (letterWidth(character, face) + spacing) * size);
		const wide = steps.reduce((sum, step) => sum + step, 0) - spacing * size;
		const start = x - (align === "right" ? wide : align === "center" ? wide / 2 : 0);
		const into = (character: string, ink: string, level?: string) =>
			letterOf(character, { color: ink, size, isBold, face, turn }, level);

		if (isLive) {
			ready({ color, size, isBold, face, turn, halo });
		}

		// A shape that's turned is turned about the pattern's middle: its letters are put where
		// that brings them to theirs.
		const [cos, sin] = turn ? turnedBy(turn) : [1, 0];
		const placed = (along: number, off: number): TVec => {
			if (!turn) {
				return [along, y + off];
			}

			const [dx, dy] = [x - origin[0], y - origin[1]];

			return [origin[0] + dx * cos + dy * sin + along - x, origin[1] - dx * sin + dy * cos + off];
		};
		let along = start;
		letters.forEach((character, i) => {
			if (character !== " ") {
				const middle = along + letterWidth(character, face) * size * 0.5;

				if (halo) {
					const by = size * 0.085;
					put(
						{ ...into(character, halo, "halo"), edges: [] },
						[
							placed(middle - by, -by),
							placed(middle + by, -by),
							placed(middle - by, by),
							placed(middle + by, by),
						],
						false,
					);
				}

				put({ ...into(character, color), edges: [] }, [placed(middle, 0)], false);
			}

			along += steps[i];
		});
	};

	return {
		line,
		/** What's drawn from here on lies over all that's been drawn. */
		lift: () => {
			areas++;
		},
		area,
		dots,
		text,
		ready,
		/** Lets what's drawn from here on through this window only, bent on its way there. */
		through: (box: IRect | null, by: ((at: TVec) => TVec) | null = null) => {
			window = box;
			bend = by;
		},
		shapes: () =>
			[...all.entries()]
				// Type lies over everything.
				.sort(([a], [b]) => levelOf(a) - levelOf(b))
				.map(([, { name, points, edges, look }]) =>
					newShapeOf({ name, groupId, points, edges, origin, ...look } as Partial<TShape>),
				),
	};
};

export type TPen = ReturnType<typeof makePen>;
export type TPenText = Parameters<TPen["text"]>[2];
