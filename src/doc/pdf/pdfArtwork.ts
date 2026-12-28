import { parseColor, splitAlpha, toHex } from "#/lib/color";
import {
	EMPTY_BOUNDS,
	type IBounds,
	IDENTITY,
	isEmptyBounds,
	multiply,
	scaleOf,
	scaling,
	type TMatrix,
} from "#/lib/math";

import {
	type IDisplayList,
	type IDrawGroup,
	type IDrawItem,
	type IDrawLayer,
	type IPrint,
	MITER_LIMIT,
} from "../display/drawList";
import { reachOfPath } from "../display/reach";
import { recolored } from "../finishes/finishPlates";
import { type TPath, transformPath } from "../geometry/path";
import { GRAIN_TILE } from "../look/grain";
import type { ISpecksPaint, TResolvedPaint } from "../look/paint";
import { SPECK_TILE, speckKey } from "../look/specks";
import type { IPixelPicture } from "../pixels/draw";
import { type TBlend } from "../schema/look";

import { PdfContent } from "./pdfContent";
import { type PdfFile, pdfNumber, refText, type TPdfRef } from "./pdfFile";
import { addShadings, evenAlphaOf, type TPdfGradient } from "./pdfGradients";
import { addPicture, addPixels, addSpecks, GrainPictures, type IPixels } from "./pdfPictures";

/**
 * A display list written into a PDF, as one drawing its pages can show, as many times as they
 * like. Like `doc/svg/svg.ts` it decides nothing about how anything looks, and needs no browser: what
 * PDF has no form for, a blur, it's handed as a picture, and all else stays lines and shapes.
 */

/**
 * How wide the hairline under two surfaces that share an edge is, in the document's px. A screen
 * smooths each surface's edge by itself, which would let what's under them show along it.
 */
const SEAM_WIDTH = 0.6;

/** How PDF names the ways of blending it shares with the canvas: all but Add, which it lacks. */
const BLEND_NAMES: Record<Exclude<TBlend, "add">, string> = {
	normal: "Normal",
	screen: "Screen",
	multiply: "Multiply",
	overlay: "Overlay",
};

/**
 * Add, made of what PDF has: half of what's added laid over half of what's there, and that
 * doubled by dodging it with a grey as strong, which stops at white as adding does. The two are a
 * hair apart, so that readers who count in whole levels, rounding or cutting off, come back to the
 * level they started from where nothing is added, however often that's done.
 */
const ADD_HALF = 0.4999;
const DODGE_GREY = 0.502;

/** How far past what it doubles the black round the dodging grey reaches, in the document's px. */
const DODGE_MARGIN = 4;

/** Marks and circles are drawn one by one from here on, sharing the outline that's the same each time. */
const FEWEST_SHARED = 8;

/** For a drawing used in several places: each cuts it to its own part of the page. */
const EVERYWHERE: IBounds = { minX: -1e6, minY: -1e6, maxX: 1e6, maxY: 1e6 };

/** How many items are written before the page gets a turn. */
const ITEMS_PER_TURN = 64;

/** Pixels, and the box of the document they fill. */
interface IPlacedPixels {
	box: IBounds;
	pixels: IPixels;
}

export interface IPdfArtworkOptions {
	/** How far past the artboard, each way, it's drawn: what a printer's knife may cut into. */
	bleed: number;
	/** A group's glow by itself, blurred but no stronger than it comes, as pixels that fill `box`. */
	drawGlow: (group: IDrawGroup) => IPlacedPixels | null;
	/** Shapes drawn as one that a layer then blurs or puts behind glass, likewise. */
	drawAsPicture: (groups: IDrawGroup[], layer: IDrawLayer) => IPlacedPixels | null;
	/** How many of the printer's dots, or of a screen's, one of the document's px is across. */
	pixelsPerUnit: number;
	/** Lets the page do other things, and stops the export when it's been told to. */
	breathe: () => Promise<void>;
	/** Told how much of the drawing is written, from 0 to 1. */
	onProgress?: (share: number) => void;
}

export interface IWrittenArtwork {
	/** The drawing, in the document's own px from the artboard's corner, down the page. */
	ref: TPdfRef;
	/** Whether anything in it is see-through or blends, which a page then has to say. */
	isSeeThrough: boolean;
	/** How many parts of it had to be pictures. */
	pictureCount: number;
}

/** How something is mixed in with what's under it. */
interface IMix {
	opacity: number;
	blend: TBlend;
	clips?: TPath[];
	/** It's one thing by itself, so it can fade and blend without being drawn apart first. */
	isOne?: boolean;
	/** It's cut off by its masks as one, once it's drawn, and not each thing in it by itself. */
	isWhole?: boolean;
}

/** One coat of paint: what says it, and how see-through it is, which a color can't say. */
interface ICoat {
	say: string;
	alpha: number;
}

/** How a path is painted. */
interface IBrush {
	operator: TPaintOperator;
	/** How far its line reaches from the path. */
	reach: number;
	/** The circles the path is made of, where each can be drawn by itself. */
	circles?: ICircle[] | null;
}

const isPlainMix = ({ opacity, blend }: IMix) => opacity >= 1 && blend === "normal";

/** Whether a color covers the page from edge to edge before anything else is drawn, as Add needs. */
const isCoveredFirst = ({ backdrop: [ground] }: IDisplayList) =>
	ground?.fill?.paint.kind === "solid" && isOpaque(ground.fill.paint);

/**
 * Whether something blended with Add is drawn with Screen in a PDF, over something it then shows
 * on a little darker than on the screen (`mix()` below says when: on a see-through page, and
 * inside a group that's mixed by itself).
 */
export const drawsAddAsScreen = (list: IDisplayList) => {
	const isCovered = isCoveredFirst(list);

	return list.groups.some((group, i) => {
		const layers = group.layers ?? [];
		const before = list.groups[i - 1]?.layers ?? [];

		if ([group, ...layers].some(({ opacity }) => opacity <= 0)) {
			return false;
		}

		return [...layers, group].some(({ blend }, depth) => {
			const isShape = depth === layers.length;

			// A layer is asked about once, by the first of what's in it.
			if (blend !== "add" || (!isShape && before[depth]?.id === layers[depth].id)) {
				return false;
			}

			if (depth === 0) {
				return !isCovered && (i > 0 || list.backdrop.length > 0 || !!group.glow);
			}

			const isFirst = layers.slice(0, depth).some(({ id }, at) => before[at]?.id !== id);

			return !isFirst || (isShape && !!group.glow);
		});
	});
};

/** Whether what's drawn as one is a picture in a PDF: blurred, or behind glass. */
const isPicture = ({ blur, glass }: IDrawLayer) => !!blur || !!glass;

/** How many parts of a drawing are pictures in a PDF: each glow, and each layer that has to be one. */
export const picturesIn = ({ groups }: IDisplayList) => {
	const inLayers = groups.flatMap(({ layers = [] }) => {
		const at = layers.findIndex(isPicture);

		return at < 0 || layers.some(({ opacity }) => opacity <= 0) ? [] : [layers[at].id];
	});
	const glowing = groups.filter(
		({ glow, opacity, layers }) => glow && opacity > 0 && !layers?.some(isPicture),
	);

	return new Set(inLayers).size + glowing.length;
};

const isOpaque = (paint: TResolvedPaint) => {
	switch (paint.kind) {
		case "solid":
			return splitAlpha(paint.color).alpha >= 0.999;
		case "specks":
		case "pixels":
			return false;
		case "grain":
			return paint.backgroundColor !== null && splitAlpha(paint.backgroundColor).alpha >= 0.999;
		default:
			return evenAlphaOf(paint) === 1;
	}
};

/** Whether a hairline of an item's own paint goes under it and its neighbors, as on the canvas. */
const hasSeam = (item: IDrawItem) =>
	!!item.fill?.hasSeam && !item.stroke && !item.clip && isOpaque(item.fill.paint);

/** Whether two items are one thing drawn in two places. */
const isSameDrawing = (one: IDrawItem, other: IDrawItem) =>
	one.path === other.path &&
	one.fill === other.fill &&
	one.stroke === other.stroke &&
	one.clip === other.clip;

/**
 * How many items a drawing repeated in several places is made of (a mirror's copies, stamps along
 * a line); all of them when it isn't one.
 */
const itemsPerCopy = (items: IDrawItem[]) => {
	const count = items.findIndex(
		(item, i) => i > 0 && item.matrix !== items[0].matrix && isSameDrawing(item, items[0]),
	);
	const repeats =
		count > 0 &&
		items.length % count === 0 &&
		items.every(
			(item, i) =>
				item.matrix === items[i - (i % count)].matrix && isSameDrawing(item, items[i % count]),
		);

	return repeats ? count : items.length;
};

interface ICircle {
	x: number;
	y: number;
	r: number;
}

/** Fill, fill by the even-odd rule, or draw the line of a path. */
type TPaintOperator = "f" | "f*" | "S";

/** The circles of a path that's nothing but circles; else null. */
const circlesOf = (path: TPath): ICircle[] | null => {
	const circles: ICircle[] = [];

	for (const segment of path) {
		if (segment[0] === "O") {
			circles.push({ x: segment[1], y: segment[2], r: segment[3] });
		} else if (segment[0] === "D" && segment[1] === "circle") {
			const [, , size, spots] = segment;

			for (let i = 0; i < spots.length; i += 2) {
				circles.push({ x: spots[i], y: spots[i + 1], r: size / 2 });
			}
		} else {
			return null;
		}
	}

	return circles;
};

/** What a value from 0 to 1 becomes by a curve. */
const byCurve = (values: number[], value: number) => {
	const at = value * (values.length - 1);
	const below = Math.min(Math.floor(at), values.length - 2);

	return values[below] + (values[below + 1] - values[below]) * (at - below);
};

/**
 * Groups as one print of them has them: moved, and in the colors its curves make of theirs. A file
 * can't be told of the curves in a way every reader follows. What's added to what's under it is
 * lighter by as much as its curve is there, near white where ink darkens paper.
 */
const printedGroups = (groups: IDrawGroup[], { matrix, curves }: IPrint, isInk: boolean) => {
	const made = recolored(groups, (color, isAdded) => {
		const { r, g, b, a } = parseColor(color);
		const [red, green, blue] = [r, g, b].map((channel, i) => {
			const value = channel / 255;

			return isAdded && isInk
				? byCurve(curves[i], 1) - byCurve(curves[i], 1 - value)
				: byCurve(curves[i], value);
		});

		return toHex({ r: red * 255, g: green * 255, b: blue * 255, a });
	});
	// One matrix stays one: that's how a drawing repeated in several places is known.
	const moved = new Map<TMatrix, TMatrix>();
	const move = (from: TMatrix) => {
		const known = moved.get(from) ?? multiply(matrix, from);
		moved.set(from, known);

		return known;
	};
	const cut = (clips?: TPath[]) => clips?.map((clip) => transformPath(clip, matrix));

	return made.map((group) => ({
		...group,
		clips: cut(group.clips),
		layers: group.layers?.map((layer) => ({ ...layer, clips: cut(layer.clips) })),
		items: group.items.map((item) => ({ ...item, matrix: move(item.matrix) })),
	}));
};

/** Whether any two of the circles lie over each other, `extra` added to how far each reaches. */
const doOverlap = (circles: ICircle[], extra: number) => {
	const widest = circles.reduce((most, { r }) => Math.max(most, r + extra), 0) * 2 || 1;
	const cells = new Map<string, ICircle[]>();

	for (const circle of circles) {
		const column = Math.floor(circle.x / widest);
		const row = Math.floor(circle.y / widest);

		for (let i = column - 1; i <= column + 1; i++) {
			for (let j = row - 1; j <= row + 1; j++) {
				for (const other of cells.get(`${i},${j}`) ?? []) {
					const apart = Math.hypot(other.x - circle.x, other.y - circle.y);

					if (apart < other.r + circle.r + extra * 2) {
						return true;
					}
				}
			}
		}

		const key = `${column},${row}`;
		const cell = cells.get(key);

		if (cell) {
			cell.push(circle);
		} else {
			cells.set(key, [circle]);
		}
	}

	return false;
};

/** Takes a pattern up as the paint for what's drawn next. */
const patternText = (content: PdfContent, pattern: TPdfRef, { operator }: IBrush) =>
	`/Pattern ${operator === "S" ? "CS" : "cs"} ${content.nameOf("Pattern", pattern)} ${operator === "S" ? "SCN" : "scn"}`;

/** The box round a path as it's told, with room for its line. */
const boxAround = (path: TPath, { reach }: IBrush): IBounds => {
	const [minX, minY, maxX, maxY] = reachOfPath(path, IDENTITY, reach + 1);

	return { minX, minY, maxX, maxY };
};

/** A gradient with none of its colors see-through. */
const withoutAlpha = (paint: TPdfGradient): TPdfGradient => ({
	...paint,
	stops: paint.stops.map((stop) => ({ ...stop, color: splitAlpha(stop.color).color })),
});

const CAPS = { butt: 0, round: 1, square: 2 };
const JOINS = { miter: 0, round: 1, bevel: 2 };

class ArtworkWriter {
	isSeeThrough = false;
	pictureCount = 0;
	private readonly file: PdfFile;
	private readonly options: IPdfArtworkOptions;
	private readonly colorSpace: TPdfRef;
	private readonly grain: GrainPictures;
	private readonly specks = new Map<string, Promise<TPdfRef>>();
	/** Everything it draws on: the artboard and the bleed round it. */
	private readonly room: IBounds;
	private readonly decimals: number;
	/** The page is covered from edge to edge before anything's drawn on it, so Add can be made. */
	private readonly isCovered: boolean;
	private itemCount = 0;
	private readonly groupCount: number;
	private drawnCount = 0;

	constructor(file: PdfFile, colorSpace: TPdfRef, list: IDisplayList, options: IPdfArtworkOptions) {
		this.file = file;
		this.options = options;
		this.colorSpace = colorSpace;
		this.grain = new GrainPictures(file, options.breathe);
		this.groupCount = list.groups.length;
		const { bleed } = options;
		this.room = {
			minX: -bleed,
			minY: -bleed,
			maxX: list.width + bleed,
			maxY: list.height + bleed,
		};
		// Places to a hundred-thousandth of the longer side: finer than any printer's dots.
		const longest = Math.max(list.width, list.height, 1);
		this.decimals = Math.min(Math.max(Math.ceil(Math.log10(100_000 / longest)), 2), 5);
		this.isCovered = isCoveredFirst(list);
	}

	async draw(list: IDisplayList): Promise<TPdfRef> {
		const content = new PdfContent(this.decimals);
		await this.items(content, list.backdrop);
		await this.run(content, list.groups, 0, this.isCovered);

		return this.finish(content, this.room);
	}

	// ------------------------------------------------------------ drawings of their own

	/** What's been drawn, as an object others can show; `isApart` when it's mixed before it is. */
	private finish(content: PdfContent, box: IBounds, isApart = false) {
		const n = (value: number) => pdfNumber(value, this.decimals + 1);

		if (isApart) {
			this.isSeeThrough = true;
		}

		return this.file.addStream(
			`/Type/XObject/Subtype/Form/BBox[${n(box.minX)} ${n(box.minY)} ${n(box.maxX)} ${n(box.maxY)}]${isApart ? "/Group<</S/Transparency/CS/DeviceRGB/I true/K false>>" : ""}/Resources ${refText(this.file.add(content.resources(this.colorSpace)))}`,
			content.text,
		);
	}

	private async drawing(
		draw: (content: PdfContent) => Promise<void> | void,
		box = this.room,
		isApart = false,
	) {
		const content = new PdfContent(this.decimals);
		await draw(content);

		return content.isEmpty ? null : this.finish(content, box, isApart);
	}

	/** The box items reach, no larger than `within`: what's mixed by itself is kept that small. */
	private boxOf(items: IDrawItem[], within: IBounds): IBounds | null {
		let { minX, minY, maxX, maxY } = EMPTY_BOUNDS;

		for (const item of items) {
			// A sharp corner reaches past its line by as much as the miter limit lets it.
			const { width, join } = item.stroke ?? { width: 1, join: "round" };
			const pad = (join === "miter" ? MITER_LIMIT / 2 : 1) * width * scaleOf(item.matrix) + 1;
			const reach = reachOfPath(item.clip ?? item.path, item.matrix, pad);
			minX = Math.min(minX, reach[0]);
			minY = Math.min(minY, reach[1]);
			maxX = Math.max(maxX, reach[2]);
			maxY = Math.max(maxY, reach[3]);
		}

		const box = {
			minX: Math.max(minX, within.minX),
			minY: Math.max(minY, within.minY),
			maxX: Math.min(maxX, within.maxX),
			maxY: Math.min(maxY, within.maxY),
		};

		return isEmptyBounds(box) ? null : box;
	}

	/** Says a setting that has no operator of its own: how see-through, how it blends, its mask. */
	private look(content: PdfContent, kind: string, entries: string) {
		content.set(kind, `${content.nameOf("ExtGState", this.file.add(`<<${entries}>>`))} gs`);
	}

	/**
	 * How see-through what's drawn next is. Nothing is said while everything's solid, so a drawing
	 * with nothing see-through in it has nothing of the kind a printer would have to flatten.
	 */
	private fade(content: PdfContent, alpha: number, which: "ca" | "CA") {
		if (alpha < 0.9995) {
			this.isSeeThrough = true;
		}

		if (alpha < 0.9995 || content.hasSaid(which)) {
			this.look(content, which, `/${which} ${pdfNumber(alpha, 4)}`);
		}
	}

	// ------------------------------------------------------------ mixing

	/** Draws something faded and blended as one thing, inside its masks. */
	private async mix(
		content: PdfContent,
		mix: IMix,
		draw: (content: PdfContent, opacity: number) => Promise<void> | void,
		box: IBounds,
		isCovered: boolean,
	) {
		const { opacity, blend, clips = [], isOne, isWhole } = mix;
		const clipped = (onto: PdfContent) => {
			for (const clip of clips) {
				onto.clip(clip);
			}
		};

		if (blend === "add" && isCovered) {
			await this.add(content, mix, draw, box, clipped);

			return;
		}

		if (isPlainMix(mix) && clips.length === 0) {
			await draw(content, 1);

			return;
		}

		content.save();
		clipped(content);

		if (blend !== "normal") {
			this.isSeeThrough = true;
			// On nothing at all there's nothing to add to: Screen leaves such a place as Add would,
			// and is the nearest there is where it's half there.
			this.look(content, "BM", `/BM/${BLEND_NAMES[blend === "add" ? "screen" : blend]}`);
		}

		if ((isPlainMix(mix) && !isWhole) || isOne) {
			await draw(content, opacity);
		} else {
			const apart = await this.drawing((inner) => draw(inner, 1), box, true);

			if (apart) {
				this.fade(content, opacity, "ca");
				content.write(`${content.nameOf("XObject", apart)} Do`);
			}
		}

		content.restore();
	}

	/**
	 * Adds something to what's there (`ADD_HALF` says how), within its box. It's drawn on black
	 * first, which adds nothing; and the grey that doubles lies on black too, which dodges nothing,
	 * so along the box's own edge, half covered, the two undo each other.
	 */
	private async add(
		content: PdfContent,
		{ opacity, isOne }: IMix,
		draw: (content: PdfContent, opacity: number) => Promise<void> | void,
		box: IBounds,
		clipped: (onto: PdfContent) => void,
	) {
		const rect = (margin: number) =>
			`${pdfNumber(box.minX - margin, 2)} ${pdfNumber(box.minY - margin, 2)} ${pdfNumber(box.maxX - box.minX + margin * 2, 2)} ${pdfNumber(box.maxY - box.minY + margin * 2, 2)} re f`;
		const around = {
			minX: box.minX - DODGE_MARGIN,
			minY: box.minY - DODGE_MARGIN,
			maxX: box.maxX + DODGE_MARGIN,
			maxY: box.maxY + DODGE_MARGIN,
		};
		const onBlack = await this.drawing(
			async (inner) => {
				inner.write(`0 0 0 rg ${rect(0)}`);
				inner.save();
				inner.write(`${rect(0).replace("f", "W n")}`);
				clipped(inner);
				const apart =
					opacity >= 1 || isOne ? null : await this.drawing((own) => draw(own, 1), box, true);

				if (apart) {
					this.fade(inner, opacity, "ca");
					inner.write(`${inner.nameOf("XObject", apart)} Do`);
				} else {
					await draw(inner, opacity);
				}

				inner.restore();
			},
			around,
			true,
		);
		const grey = await this.drawing(
			(inner) => {
				inner.write(`0 0 0 rg ${rect(DODGE_MARGIN)}`);
				inner.write(`${DODGE_GREY} ${DODGE_GREY} ${DODGE_GREY} rg ${rect(0)}`);
			},
			around,
			true,
		);

		if (!onBlack || !grey) {
			return;
		}

		content.save();
		this.fade(content, ADD_HALF, "ca");
		content.write(`${content.nameOf("XObject", onBlack)} Do`);
		this.fade(content, 1, "ca");
		this.look(content, "BM", "/BM/ColorDodge");
		content.write(`${content.nameOf("XObject", grey)} Do`);
		content.restore();
	}

	/**
	 * Shapes in order. Neighbors that share a group drawn as one (`layers[depth]`) are drawn apart
	 * together first, as on the canvas; those behind the same masks go behind them together.
	 */
	private async run(content: PdfContent, groups: IDrawGroup[], depth: number, isCovered: boolean) {
		let at = 0;

		while (at < groups.length) {
			const layer = groups[at].layers?.[depth];
			let end = at + 1;

			if (layer) {
				while (end < groups.length && groups[end].layers?.[depth]?.id === layer.id) {
					end += 1;
				}

				const together = groups.slice(at, end);

				if (layer.opacity > 0 && isPicture(layer)) {
					await this.asPicture(content, together, depth, isCovered);
				} else if (layer.opacity > 0 && layer.prints) {
					for (const print of layer.prints) {
						const printed = printedGroups(together, print, layer.blend === "multiply");
						await this.mix(
							content,
							layer,
							(inner) => this.run(inner, printed, depth + 1, false),
							this.room,
							isCovered,
						);
					}
				} else if (layer.opacity > 0) {
					await this.mix(
						content,
						{ ...layer, isWhole: !!layer.clips },
						(inner) => this.run(inner, together, depth + 1, false),
						this.room,
						isCovered,
					);
				}

				at = end;
				continue;
			}

			const { clips } = groups[at];
			// Add masks what it adds, not where: a mask's smoothed edge would show.
			const isMaskedApart = groups[at].blend === "add" && isCovered;

			if (!clips || isMaskedApart) {
				await this.group(content, groups[at], clips, isCovered);
				at = end;
				continue;
			}

			while (
				end < groups.length &&
				!groups[end].layers?.[depth] &&
				groups[end].blend !== "add" &&
				groups[end].clips?.length === clips.length &&
				groups[end].clips?.every((clip, i) => clip === clips[i])
			) {
				end += 1;
			}

			content.save();

			for (const clip of clips) {
				content.clip(clip);
			}

			for (const group of groups.slice(at, end)) {
				await this.group(content, group, undefined, isCovered);
			}

			content.restore();
			at = end;
		}
	}

	private async group(
		content: PdfContent,
		group: IDrawGroup,
		clips: TPath[] | undefined,
		isCovered: boolean,
	) {
		this.drawnCount += 1;
		this.options.onProgress?.(Math.min(this.drawnCount / this.groupCount, 1));
		const { opacity, blend, glow, items } = group;

		if (opacity <= 0) {
			return;
		}

		if (glow) {
			await this.glow(content, group, glow, clips, isCovered);
		}

		const [only] = items;
		const isOne = items.length === 1 && !!only.fill && !only.fill.hasSeam && !only.stroke;
		const box = isPlainMix(group) ? this.room : this.boxOf(items, this.room);

		if (box) {
			await this.mix(
				content,
				{ opacity, blend, clips, isOne },
				(inner, alpha) => this.items(inner, items, alpha),
				box,
				isCovered,
			);
		}
	}

	/** A glow, under what glows: a picture, laid as many times over as it's strong. */
	private async glow(
		content: PdfContent,
		group: IDrawGroup,
		glow: NonNullable<IDrawGroup["glow"]>,
		clips: TPath[] | undefined,
		isCovered: boolean,
	) {
		const drawn = this.options.drawGlow(group);
		await this.options.breathe();

		if (!drawn) {
			return;
		}

		const picture = await addPicture(this.file, drawn.pixels, glow.color, this.options.breathe);

		for (let left = glow.strength * group.opacity; left > 0.01; left -= 1) {
			await this.mix(
				content,
				{ opacity: Math.min(left, 1), blend: group.blend, clips, isOne: true },
				(inner, alpha) => this.picture(inner, picture, drawn.box, alpha),
				drawn.box,
				isCovered,
			);
		}

		this.pictureCount += 1;
	}

	/** Groups drawn as one that's blurred or behind glass: a picture too, mixed in as their layer says. */
	private async asPicture(
		content: PdfContent,
		groups: IDrawGroup[],
		depth: number,
		isCovered: boolean,
	) {
		const [layer] = (groups[0].layers ?? []).slice(depth);
		const inside = groups.map((group) => ({ ...group, layers: group.layers?.slice(depth + 1) }));
		const drawn = this.options.drawAsPicture(inside, layer);
		this.drawnCount += groups.length;
		await this.options.breathe();

		if (!drawn) {
			return;
		}

		const picture = await addPicture(this.file, drawn.pixels, null, this.options.breathe);
		await this.mix(
			content,
			{ ...layer, isOne: true },
			(inner, alpha) => this.picture(inner, picture, drawn.box, alpha),
			drawn.box,
			isCovered,
		);
		this.pictureCount += 1;
	}

	/** Lays a picture across a box. */
	private picture(content: PdfContent, picture: TPdfRef, box: IBounds, alpha: number) {
		const { minX, minY, maxX, maxY } = box;
		this.isSeeThrough = true;
		content.save();
		this.fade(content, alpha, "ca");
		// A picture's bottom row is at 0, so it's turned over to stand upright here.
		content.concat([maxX - minX, 0, 0, minY - maxY, minX, maxY]);
		content.write(`${content.nameOf("XObject", picture)} Do`);
		content.restore();
	}

	// ------------------------------------------------------------ items

	/**
	 * Items in order, with hairlines of their own paint under a run of surfaces that share edges,
	 * as the canvas draws them. A drawing repeated in several places is written once.
	 */
	private async items(content: PdfContent, items: IDrawItem[], opacity = 1): Promise<void> {
		const count = items.length > 1 ? itemsPerCopy(items) : items.length;

		if (count < items.length) {
			const own = items.slice(0, count).map((item) => ({ ...item, matrix: IDENTITY }));
			const length = own.reduce(
				(sum, { path, clip }) => sum + path.length + (clip?.length ?? 0),
				0,
			);

			if (length * (items.length / count - 1) > 24) {
				const box = this.boxOf(own, EVERYWHERE);
				const once = box && (await this.drawing((inner) => this.items(inner, own, opacity), box));

				for (let at = 0; once && at < items.length; at += count) {
					content.save();
					content.concat(items[at].matrix);
					content.write(`${content.nameOf("XObject", once)} Do`);
					content.restore();
				}

				return;
			}
		}

		// What's open: the matrix and clip the last item was drawn in, kept while the next has the same.
		let open: IDrawItem | null = null;
		const leave = () => {
			if (open && (open.clip || open.matrix !== IDENTITY)) {
				content.restore();
			}

			open = null;
		};
		const enter = (item: IDrawItem) => {
			if (open && open.matrix === item.matrix && open.clip === item.clip) {
				return;
			}

			leave();
			open = item;

			if (item.clip || item.matrix !== IDENTITY) {
				content.save();
				content.concat(item.matrix);

				if (item.clip) {
					content.clip(item.clip);
				}
			}
		};
		const rest = async () => {
			this.itemCount += 1;

			if (this.itemCount % ITEMS_PER_TURN === 0) {
				await this.options.breathe();
			}
		};

		for (let at = 0; at < items.length; ) {
			let end = at;

			while (end < items.length && hasSeam(items[end])) {
				end++;
			}

			for (const item of items.slice(at, end)) {
				enter(item);
				await this.seam(content, item);
				await rest();
			}

			for (const item of items.slice(at, Math.max(end, at + 1))) {
				enter(item);
				await this.item(content, item, opacity);
				await rest();
			}

			at = Math.max(end, at + 1);
		}

		leave();
	}

	/** An item's outline as a hairline of its own paint. */
	private async seam(content: PdfContent, item: IDrawItem) {
		if (item.fill) {
			const scale = scaleOf(item.matrix) || 1;
			content.set("w", `${content.n(SEAM_WIDTH / scale)} w`);
			content.set("J", "0 J");
			content.set("j", "1 j");
			content.set("d", "[] 0 d");
			await this.coat(content, item.path, item.fill.paint, 1, { operator: "S", reach: 1 });
		}
	}

	private async item(content: PdfContent, { path, fill, stroke }: IDrawItem, opacity: number) {
		if (path.length === 0) {
			return;
		}

		if (fill) {
			const operator = fill.isNonzero ? "f" : "f*";
			const circles = this.sharedCircles(content, path, fill.paint, opacity, operator);
			await this.coat(content, path, fill.paint, opacity, { operator, reach: 0, circles });
		}

		if (stroke && stroke.width > 0) {
			const { width, cap, join, dash, dashOffset } = stroke;
			content.set("w", `${content.n(width)} w`);
			content.set("J", `${CAPS[cap]} J`);
			content.set("j", `${JOINS[join]} j`);

			if (join === "miter") {
				content.set("M", `${MITER_LIMIT} M`);
			}

			const total = dash ? dash[0] + dash[1] : 0;
			content.set(
				"d",
				dash && total > 0
					? `[${content.n(dash[0])} ${content.n(dash[1])}] ${content.n(((dashOffset % total) + total) % total)} d`
					: "[] 0 d",
			);
			const circles = dash
				? null
				: this.sharedCircles(content, path, stroke.paint, opacity, "S", width / 2);
			const reach = width * (join === "miter" ? MITER_LIMIT / 2 : 1);
			await this.coat(content, path, stroke.paint, opacity, { operator: "S", reach, circles });
		}
	}

	/**
	 * The circles of a path where each can be drawn by itself: the outline is then the same every
	 * time, which packs to a few bytes a dot. Not where two lie over each other and that shows, nor
	 * where they blend: for each thing that does, some readers draw all that's under it again.
	 */
	private sharedCircles(
		content: PdfContent,
		path: TPath,
		paint: TResolvedPaint,
		opacity: number,
		operator: TPaintOperator,
		extra = 0,
	): ICircle[] | null {
		const circles = path[0][0] === "O" || path[0][0] === "D" ? circlesOf(path) : null;

		if (!circles || circles.length < FEWEST_SHARED || content.hasSaid("BM")) {
			return null;
		}

		// Lines are as wide on a large circle as on a small one, so only ones of a size share.
		if (operator === "S" && circles.some(({ r }) => r !== circles[0].r)) {
			return null;
		}

		// By the even-odd rule (`f*`) two circles leave a hole where they meet.
		const canOverlap = operator !== "f*" && opacity >= 1 && isOpaque(paint);

		return canOverlap || !doOverlap(circles, extra) ? circles : null;
	}

	/** Paints a path, in as many coats as its paint takes. */
	private async coat(
		content: PdfContent,
		path: TPath,
		paint: TResolvedPaint,
		opacity: number,
		brush: IBrush,
	) {
		if (paint.kind === "solid") {
			this.layOn(content, path, this.solid(paint.color, brush), opacity, brush);

			return;
		}

		if (paint.kind === "specks") {
			const specks = await this.speckPattern(paint, content.matrix);
			const { alpha } = splitAlpha(paint.color);
			const say = patternText(content, specks, brush);
			this.layOn(content, path, { say, alpha }, opacity, brush);

			return;
		}

		if (paint.kind === "pixels") {
			const { picture, x, y, width, height, isWhole } = paint;
			const known =
				this.pixelPictures.get(picture) ?? addPixels(this.file, picture, this.options.breathe);
			this.pixelPictures.set(picture, known);
			content.save();

			if (!isWhole) {
				content.clip(path);
			}

			const box = { minX: x, minY: y, maxX: x + width, maxY: y + height };
			this.picture(content, await known, box, opacity);
			content.restore();

			return;
		}

		if (paint.kind !== "grain") {
			await this.gradientCoat(content, path, paint, opacity, brush);

			return;
		}

		if (paint.backgroundColor) {
			this.layOn(content, path, this.solid(paint.backgroundColor, brush), opacity, brush);
		}

		const specks = await this.grainPattern(paint, content.matrix);
		const alpha = splitAlpha(paint.color).alpha * paint.strength;
		this.layOn(content, path, { say: patternText(content, specks, brush), alpha }, opacity, brush);
	}

	private async gradientCoat(
		content: PdfContent,
		path: TPath,
		paint: TPdfGradient,
		opacity: number,
		brush: IBrush,
	) {
		if (paint.kind === "linear" && paint.x1 === paint.x2 && paint.y1 === paint.y2) {
			// A line with no length has no colors along it, and the canvas draws nothing.
			return;
		}

		const even = evenAlphaOf(paint);
		const alpha = (even ?? 1) * opacity;
		const shadings = await addShadings(this.file, paint, "color");

		if (even === null) {
			content.save();
			await this.maskBy(content, paint, path, brush);
		}

		// One drawn in parts, or in triangles, which some readers lay a little over each other, is
		// drawn whole before it's faded: where two meet would show in it otherwise.
		const isInParts = paint.kind === "conic" || shadings.length > 1;

		if (isInParts && (even === null || alpha < 0.9995)) {
			const whole = await this.drawing(
				(inner) => this.gradientCoat(inner, path, withoutAlpha(paint), 1, brush),
				boxAround(path, brush),
				true,
			);

			if (whole && alpha > 0.0005) {
				this.fade(content, alpha, "ca");
				content.write(`${content.nameOf("XObject", whole)} Do`);
			}
		} else {
			// A pattern is laid from where the drawing began, whatever has moved it since.
			const matrix = content.matrix.map((part) => pdfNumber(part, 6)).join(" ");

			for (const shading of shadings) {
				const pattern = this.file.add(
					`<</PatternType 2/Matrix[${matrix}]/Shading ${refText(shading)}>>`,
				);
				const say = patternText(content, pattern, brush);
				this.layOn(content, path, { say, alpha: 1 }, alpha, brush);
			}
		}

		if (even === null) {
			content.restore();
		}
	}

	/** One coat of paint, filling the path or along its line. */
	private layOn(
		content: PdfContent,
		path: TPath,
		{ say, alpha }: ICoat,
		opacity: number,
		{ operator, circles }: IBrush,
	) {
		const isStroke = operator === "S";

		if (alpha * opacity <= 0.0005) {
			return;
		}

		this.fade(content, alpha * opacity, isStroke ? "CA" : "ca");
		content.set(isStroke ? "stroke" : "fill", say);

		if (!circles) {
			content.path(path);
			content.write(operator);

			return;
		}

		const n = (value: number) => content.n(value);

		for (const { x, y, r } of circles) {
			content.write(
				isStroke ? `q 1 0 0 1 ${n(x)} ${n(y)} cm` : `q ${n(r)} 0 0 ${n(r)} ${n(x)} ${n(y)} cm`,
			);
			content.circle(isStroke ? r : 1);
			content.write(`${operator} Q`);
		}
	}

	private solid(whole: string, { operator }: IBrush): ICoat {
		const { color, alpha } = splitAlpha(whole);
		const parts = [1, 3, 5].map((at) =>
			pdfNumber(Number.parseInt(color.slice(at, at + 2), 16) / 255, 4),
		);

		return { say: `${parts.join(" ")} ${operator === "S" ? "RG" : "rg"}`, alpha };
	}

	/** What a gradient's see-through stops let show, from where the content is drawing now. */
	private async maskBy(content: PdfContent, paint: TPdfGradient, path: TPath, brush: IBrush) {
		const { minX, minY, maxX, maxY } = boxAround(path, brush);
		const n = (value: number) => pdfNumber(value, 2);
		const all = `${n(minX)} ${n(minY)} ${n(maxX - minX)} ${n(maxY - minY)} re f`;
		const shadings = await addShadings(this.file, paint, "alpha");
		const named = shadings.map(
			(shading, i) => `/P${i}<</PatternType 2/Shading ${refText(shading)}>>`,
		);
		const mask = await this.file.addStream(
			`/Type/XObject/Subtype/Form/BBox[${n(minX)} ${n(minY)} ${n(maxX)} ${n(maxY)}]/Group<</S/Transparency/CS/DeviceRGB/I true>>/Resources<</Pattern<<${named.join("")}>>>>`,
			`/Pattern cs ${shadings.map((_, i) => `/P${i} scn ${all}`).join("\n")}`,
		);
		this.isSeeThrough = true;
		this.look(content, "SMask", `/SMask<</S/Luminosity/G ${refText(mask)}/BC[0 0 0]>>`);
	}

	private readonly pixelPictures = new Map<IPixelPicture, Promise<TPdfRef>>();
	private readonly tilePatterns = new Map<string, Promise<TPdfRef>>();

	/** A square tile laid side by side across the page, `side` of its own places through `matrix`. */
	private tilePattern(key: string, side: number, matrix: TMatrix, make: () => Promise<TPdfRef>) {
		const laid = matrix.map((part) => pdfNumber(part, 6)).join(" ");
		const known = this.tilePatterns.get(`${key}|${laid}`);

		if (known) {
			return known;
		}

		const made = make().then((tile) => {
			this.isSeeThrough = true;

			return this.file.addStream(
				`/Type/Pattern/PatternType 1/PaintType 1/TilingType 1/BBox[0 0 ${side} ${side}]/XStep ${side}/YStep ${side}/Matrix[${laid}]/Resources<</XObject<</X${tile} ${refText(tile)}>>>>`,
				`${side} 0 0 -${side} 0 ${side} cm /X${tile} Do`,
			);
		});
		this.tilePatterns.set(`${key}|${laid}`, made);

		return made;
	}

	/** Specks of grain, as the canvas repeats the same tile. */
	private grainPattern(paint: Extract<TResolvedPaint, { kind: "grain" }>, matrix: TMatrix) {
		return this.tilePattern(
			`${paint.color.slice(0, 7)}|${paint.seed}`,
			GRAIN_TILE,
			multiply(matrix, scaling(paint.size, paint.size)),
			() => this.grain.of(paint, scaleOf(matrix) * this.options.pixelsPerUnit),
		);
	}

	/** The specks of a finish, finer where a place of their tile is several dots across. */
	private speckPattern(paint: ISpecksPaint, matrix: TMatrix) {
		const { size, x, y } = paint;
		const detail = size * scaleOf(matrix) * this.options.pixelsPerUnit > 2 ? 2 : 1;
		const key = `${speckKey(paint)}|${detail}`;

		return this.tilePattern(key, SPECK_TILE, multiply(matrix, [size, 0, 0, size, x, y]), () => {
			const made = this.specks.get(key) ?? addSpecks(this.file, paint, detail);
			this.specks.set(key, made);

			return made;
		});
	}
}

/** Writes one moment of a document into a PDF. `colorSpace` is the file's sRGB. */
export const addArtwork = async (
	file: PdfFile,
	colorSpace: TPdfRef,
	list: IDisplayList,
	options: IPdfArtworkOptions,
): Promise<IWrittenArtwork> => {
	const writer = new ArtworkWriter(file, colorSpace, list, options);
	const ref = await writer.draw(list);

	return { ref, isSeeThrough: writer.isSeeThrough, pictureCount: writer.pictureCount };
};
