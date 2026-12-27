import type { z } from "zod";

import { clamp, lerp, TAU, type TVec } from "#/lib/math";

import { CHARACTER_WIDTH } from "./characters";
import { newShapeOf } from "./makers";
import { cutBy, NO_STROKE } from "./patternParts";
import type { ShapeSchema, TEdge, TPoint, TShape } from "./schema";
import { surfaceKeyOf } from "./topology";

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
}

export interface IPenText {
	color: string;
	size: number;
	isBold?: boolean;
	align?: "left" | "center" | "right";
	/** Whether it's a reading that changes as it moves, so every digit has its shape in each frame. */
	isLive?: boolean;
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

	const put = ({ points, edges }: IGathered, spots: TVec[], isClosed: boolean) => {
		const first = count;
		for (const [x, y] of spots) {
			points.push({
				id: `p${count}`,
				x: rounded(x),
				y: rounded(y),
				isDot: false,
				cornerRadius: null,
			});
			count++;
		}
		const join = (a: number, b: number) =>
			edges.push({
				id: `e${a}`,
				a: `p${a}`,
				b: `p${b}`,
				handleA: null,
				handleB: null,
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
		{ color, width: wanted, isClosed = false, dash, gap, isRound, glows }: IPenLine,
	) => {
		const width = Math.min(wanted, WIDEST_LINE);
		const key = `${areas} ${color} ${rounded(width)} ${dash ?? 0} ${gap ?? 0} ${isRound ? 1 : 0} ${glows ? 1 : 0}`;
		const into = gathered(key, "Lines", () => ({
			fill: null,
			stroke: {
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
			put(into, run.spots, run.isClosed);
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
	) => {
		areas++;
		const surfaces: TShape["surfaces"] = {};
		const into = gathered(`${areas} area`, name, () => ({
			fill: { kind: "solid", color },
			stroke: NO_STROKE,
			...(holes && { surfaces }),
		}));
		const by = bend;
		outlines.forEach((outline, i) => {
			const bent = by ? shownWhole(outline, by) : outline;
			const left = window ? clipArea(bent, window) : bent;
			if (left.length > 2) {
				const first = into.edges.length;
				put(into, left, true);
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

	/** Type of one width, `y` the middle of its capitals. It's never bent or cut. */
	const text = (
		words: string,
		[x, y]: TVec,
		{ color, size, isBold = false, align = "left", isLive = false }: IPenText,
	) => {
		const step = size * CHARACTER_WIDTH;
		const letters = [...words];
		const start =
			x - (align === "right" ? letters.length : align === "center" ? letters.length / 2 : 0) * step;
		const into = (character: string) =>
			gathered(
				`text ${color} ${rounded(size)} ${isBold ? 1 : 0} ${character}`,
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
						size: Math.max(rounded(size), 0.5),
						color,
					},
				}),
			);
		if (isLive) {
			for (const digit of DIGITS) {
				into(digit);
			}
		}
		letters.forEach((character, i) => {
			if (character !== " ") {
				put({ ...into(character), edges: [] }, [[start + (i + 0.5) * step, y]], false);
			}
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
		/** Lets what's drawn from here on through this window only, bent on its way there. */
		through: (box: IRect | null, by: ((at: TVec) => TVec) | null = null) => {
			window = box;
			bend = by;
		},
		shapes: () =>
			[...all.entries()]
				// Type lies over everything.
				.sort(([a], [b]) => Number(a.startsWith("text")) - Number(b.startsWith("text")))
				.map(([, { name, points, edges, look }]) =>
					newShapeOf({ name, groupId, points, edges, origin, ...look } as Partial<TShape>),
				),
	};
};

export type TPen = ReturnType<typeof makePen>;
export type TPenText = Parameters<TPen["text"]>[2];
