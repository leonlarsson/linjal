import { splitAlpha } from "#/lib/color";
import { isIdentity, round, type TMatrix } from "#/lib/math";

import {
	type IDisplayList,
	type IDrawGroup,
	type IDrawItem,
	type IPrint,
	MITER_LIMIT,
} from "./displayList";
import { GRAIN_TILE, grainDataUrl } from "./grain";
import { conicWedges, type TResolvedPaint } from "./paint";
import { pathToSvg } from "./path";
import type { TBlend } from "./schema";
import { SPECK_TILE, speckUrl } from "./specks";

/**
 * A display list written out as SVG. Nothing here needs a browser, and nothing here decides
 * how anything looks: it only says in SVG what the list already says.
 */

const n = (value: number) => String(round(value, 3));

const escapeText = (text: string) =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const BLEND_CSS: Record<TBlend, string> = {
	normal: "normal",
	add: "plus-lighter",
	screen: "screen",
	multiply: "multiply",
	overlay: "overlay",
};

/** Gathers the gradients, clips and filters the drawing refers to, each written once. */
class Definitions {
	private readonly byText = new Map<string, string>();
	private readonly prefix: string;

	constructor(prefix: string) {
		this.prefix = prefix;
	}

	/** The id of a definition whose inside is `body`, written as `<tag id=… attributes>body</tag>`. */
	add(tag: string, attributes: string, body: string) {
		const text = `${tag}|${attributes}|${body}`;
		const known = this.byText.get(text);
		if (known) {
			return known;
		}
		const id = `${this.prefix}${this.byText.size + 1}`;
		this.byText.set(text, id);
		this.written.push(`<${tag} id="${id}"${attributes ? ` ${attributes}` : ""}>${body}</${tag}>`);
		return id;
	}

	readonly written: string[] = [];
}

const paintAttribute = (
	paint: TResolvedPaint,
	which: "fill" | "stroke",
	definitions: Definitions,
) => {
	if (paint.kind === "solid") {
		const { color, alpha } = splitAlpha(paint.color);
		return `${which}="${color}"${alpha < 1 ? ` ${which}-opacity="${n(alpha)}"` : ""}`;
	}
	if (paint.kind === "grain") {
		// The same tile the canvas repeats, at the same size, smoothed between specks alike.
		const side = n(GRAIN_TILE * paint.size);
		const id = definitions.add(
			"pattern",
			`patternUnits="userSpaceOnUse" width="${side}" height="${side}"`,
			`<image href="${grainDataUrl(paint)}" width="${side}" height="${side}" preserveAspectRatio="none"/>`,
		);
		return `${which}="url(#${id})"`;
	}
	if (paint.kind === "specks") {
		const side = n(SPECK_TILE * paint.size);
		// The picture is written once, however many places it's laid in (grain that lives moves it).
		const image = definitions.add(
			"image",
			`href="${speckUrl(paint)}" width="${SPECK_TILE}" height="${SPECK_TILE}"`,
			"",
		);
		const id = definitions.add(
			"pattern",
			`patternUnits="userSpaceOnUse" x="${n(paint.x)}" y="${n(paint.y)}" width="${side}" height="${side}"`,
			`<use href="#${image}" transform="scale(${n(paint.size)})"/>`,
		);
		return `${which}="url(#${id})"`;
	}
	if (paint.kind === "conic") {
		// Written as wedges in place of the path (`conicToSvg`); as a line's colour, its first.
		const { color } = splitAlpha(paint.stops[0]?.color ?? "#000000");
		return `${which}="${color}"`;
	}
	const stops = [...paint.stops]
		.sort((a, b) => a.offset - b.offset)
		.map((stop) => {
			const { color, alpha } = splitAlpha(stop.color);
			return `<stop offset="${n(stop.offset)}" stop-color="${color}"${alpha < 1 ? ` stop-opacity="${n(alpha)}"` : ""}/>`;
		})
		.join("");
	const id =
		paint.kind === "linear"
			? definitions.add(
					"linearGradient",
					`gradientUnits="userSpaceOnUse" x1="${n(paint.x1)}" y1="${n(paint.y1)}" x2="${n(paint.x2)}" y2="${n(paint.y2)}"`,
					stops,
				)
			: definitions.add(
					"radialGradient",
					`gradientUnits="userSpaceOnUse" cx="${n(paint.cx)}" cy="${n(paint.cy)}" r="${n(paint.r)}"`,
					stops,
				);
	return `${which}="url(#${id})"`;
};

const matrixAttribute = (matrix: TMatrix) =>
	isIdentity(matrix) ? "" : ` transform="matrix(${matrix.map(n).join(" ")})"`;

/**
 * A path filled with a conic gradient, which SVG doesn't have: wedges of one colour each,
 * clipped to the path and drawn with crisp edges so no hairline shows between two of them.
 */
const conicToSvg = (
	item: IDrawItem,
	paint: Extract<TResolvedPaint, { kind: "conic" }>,
	definitions: Definitions,
) => {
	const rule = item.fill?.isNonzero ? "nonzero" : "evenodd";
	const id = definitions.add(
		"clipPath",
		"",
		`<path d="${pathToSvg(item.path)}" clip-rule="${rule}"/>`,
	);
	const wedges = conicWedges(paint)
		.map(({ path, color: whole }) => {
			const { color, alpha } = splitAlpha(whole);
			const opacity = alpha < 1 ? ` fill-opacity="${n(alpha)}"` : "";
			return `<path d="${pathToSvg(path)}" fill="${color}"${opacity}/>`;
		})
		.join("");
	const inside = `<g clip-path="url(#${id})" shape-rendering="crispEdges">${wedges}</g>`;
	const clips = item.clip
		? ` clip-path="url(#${definitions.add("clipPath", "", `<path d="${pathToSvg(item.clip)}" clip-rule="evenodd"/>`)})"`
		: "";
	return `<g${clips}${matrixAttribute(item.matrix)}>${inside}</g>`;
};

const itemToSvg = (item: IDrawItem, definitions: Definitions) => {
	if (item.fill?.paint.kind === "conic" && !item.stroke) {
		return conicToSvg(item, item.fill.paint, definitions);
	}
	const attributes: string[] = [`d="${pathToSvg(item.path)}"`];
	if (item.fill) {
		attributes.push(
			paintAttribute(item.fill.paint, "fill", definitions),
			item.fill.isNonzero ? 'fill-rule="nonzero"' : 'fill-rule="evenodd"',
		);
	} else {
		attributes.push('fill="none"');
	}
	if (item.stroke) {
		const { paint, width, cap, join, dash, dashOffset } = item.stroke;
		attributes.push(
			paintAttribute(paint, "stroke", definitions),
			`stroke-width="${n(width)}"`,
			`stroke-linecap="${cap}"`,
			`stroke-linejoin="${join}"`,
		);
		if (join === "miter") {
			attributes.push(`stroke-miterlimit="${MITER_LIMIT}"`);
		}
		if (dash) {
			attributes.push(`stroke-dasharray="${n(dash[0])} ${n(dash[1])}"`);
			if (dashOffset !== 0) {
				attributes.push(`stroke-dashoffset="${n(dashOffset)}"`);
			}
		}
	} else if (item.fill?.hasSeam && item.fill.paint.kind === "solid") {
		// A hairline of the fill's own colour closes the gaps between surfaces that share an edge.
		const { color, alpha } = splitAlpha(item.fill.paint.color);
		if (alpha === 1) {
			attributes.push(`stroke="${color}"`, 'stroke-width="0.4"', 'stroke-linejoin="round"');
		}
	}
	if (item.clip) {
		const id = definitions.add(
			"clipPath",
			"",
			`<path d="${pathToSvg(item.clip)}" clip-rule="evenodd"/>`,
		);
		attributes.push(`clip-path="url(#${id})"`);
	}
	return `<path ${attributes.join(" ")}${matrixAttribute(item.matrix)}/>`;
};

const groupToSvg = (group: IDrawGroup, list: IDisplayList, definitions: Definitions) => {
	const attributes: string[] = [];
	if (group.opacity < 1) {
		attributes.push(`opacity="${n(group.opacity)}"`);
	}
	if (group.blend !== "normal") {
		attributes.push(`style="mix-blend-mode:${BLEND_CSS[group.blend]}"`);
	}
	if (group.glow) {
		const { color, radius, strength } = group.glow;
		const reach = radius * 3;
		const blur = `<feGaussianBlur in="SourceGraphic" stdDeviation="${n(radius / 2)}" result="blur"/>`;
		const tinted = color
			? (() => {
					const { color: flood, alpha } = splitAlpha(color);
					return `<feFlood flood-color="${flood}" flood-opacity="${n(alpha)}"/><feComposite in2="blur" operator="in" result="blur"/>`;
				})()
			: "";
		const strong = `<feComponentTransfer in="blur" result="glow"><feFuncA type="linear" slope="${n(strength)}"/></feComponentTransfer>`;
		const id = definitions.add(
			"filter",
			`filterUnits="userSpaceOnUse" x="${n(-reach)}" y="${n(-reach)}" width="${n(list.width + reach * 2)}" height="${n(list.height + reach * 2)}" color-interpolation-filters="sRGB"`,
			`${blur}${tinted}${strong}<feMerge><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge>`,
		);
		attributes.push(`filter="url(#${id})"`);
	}
	const items = group.items.map((item) => itemToSvg(item, definitions)).join("");
	const drawn = `<g${attributes.length > 0 ? ` ${attributes.join(" ")}` : ""}>${items}</g>`;
	// Masks go around the whole of it, so its glow is cut off with it.
	return (group.clips ?? []).reduce((inside, clip) => {
		const id = definitions.add(
			"clipPath",
			"",
			`<path d="${pathToSvg(clip)}" clip-rule="evenodd"/>`,
		);
		return `<g clip-path="url(#${id})">${inside}</g>`;
	}, drawn);
};

/** What blurs a group drawn as one: by half its `blur`, as a glow's radius is. */
const blurFilter = (blur: number, list: IDisplayList, definitions: Definitions) => {
	const reach = blur * 2;
	return definitions.add(
		"filter",
		`filterUnits="userSpaceOnUse" x="${n(-reach)}" y="${n(-reach)}" width="${n(list.width + reach * 2)}" height="${n(list.height + reach * 2)}" color-interpolation-filters="sRGB"`,
		`<feGaussianBlur stdDeviation="${n(blur / 2)}"/>`,
	);
};

/** What brings a print's colors out: a curve each for red, green and blue. */
const curvesFilter = ({ curves }: IPrint, list: IDisplayList, definitions: Definitions) => {
	const funcs = curves.map(
		(values, i) => `<feFunc${"RGB"[i]} type="table" tableValues="${values.map(n).join(" ")}"/>`,
	);
	// A tenth of the picture past its edges, for what's printed out of place.
	return definitions.add(
		"filter",
		`filterUnits="userSpaceOnUse" x="${n(-list.width * 0.1)}" y="${n(-list.height * 0.1)}" width="${n(list.width * 1.2)}" height="${n(list.height * 1.2)}" color-interpolation-filters="sRGB"`,
		`<feComponentTransfer>${funcs.join("")}</feComponentTransfer>`,
	);
};

/**
 * The shapes in order, as parts. Neighbours that share a group drawn as one (`layers[depth]`)
 * are one part: a `<g>` that fades and blends everything in it together.
 */
const partsOf = (
	groups: IDrawGroup[],
	list: IDisplayList,
	definitions: Definitions,
	depth = 0,
): string[] => {
	const parts: string[] = [];
	let at = 0;
	while (at < groups.length) {
		const layer = groups[at].layers?.[depth];
		if (!layer) {
			parts.push(groupToSvg(groups[at], list, definitions));
			at += 1;
			continue;
		}
		let end = at + 1;
		while (end < groups.length && groups[end].layers?.[depth]?.id === layer.id) {
			end += 1;
		}
		const inside = partsOf(groups.slice(at, end), list, definitions, depth + 1).join("");
		// Its clip is on the very group that blends: one around it would leave it nothing to blend with.
		const cuts = (layer.clips ?? []).map((clip) => {
			const id = definitions.add(
				"clipPath",
				"",
				`<path d="${pathToSvg(clip)}" clip-rule="evenodd"/>`,
			);
			return ` clip-path="url(#${id})"`;
		});
		const attributes = [
			layer.opacity < 1 ? ` opacity="${n(layer.opacity)}"` : "",
			// A group that blends is kept apart from the page first, so only the whole of it blends.
			layer.blend !== "normal"
				? ` style="mix-blend-mode:${BLEND_CSS[layer.blend]};isolation:isolate"`
				: "",
			layer.blur ? ` filter="url(#${blurFilter(layer.blur, list, definitions)})"` : "",
			...cuts.slice(0, 1),
		].join("");
		const cutBy = (drawn: string) =>
			cuts.slice(1).reduce((within, by) => `<g${by}>${within}</g>`, drawn);
		if (layer.prints) {
			// The picture is written once, and each print of it refers to that.
			const picture = definitions.add("g", "", inside);
			for (const print of layer.prints) {
				const filter = curvesFilter(print, list, definitions);
				const printed = `<use href="#${picture}" filter="url(#${filter})"${matrixAttribute(print.matrix)}/>`;
				parts.push(`<g${attributes}>${cutBy(printed)}</g>`);
			}
		} else {
			parts.push(`<g${attributes}>${cutBy(inside)}</g>`);
		}
		at = end;
	}
	return parts;
};

const frameToSvg = (list: IDisplayList, definitions: Definitions) =>
	[
		...list.backdrop.map((item) => itemToSvg(item, definitions)),
		...partsOf(list.groups, list, definitions),
	].join("");

/** How wide an SVG says it is on paper, or cut out of something; its height follows. */
export interface ISvgWidth {
	length: number;
	unit: "mm" | "cm" | "in";
}

interface ISvgOptions {
	/** The picture's size in pixels is the document's times this. */
	scale?: number;
	/** A real width, in place of a size in pixels. */
	width?: ISvgWidth;
	title?: string;
}

const wrap = (
	list: IDisplayList,
	definitions: Definitions,
	body: string,
	{ scale = 1, width, title }: ISvgOptions,
	style = "",
) => {
	const times = width ? width.length / list.width : scale;
	const unit = width?.unit ?? "";
	return [
		`<svg xmlns="http://www.w3.org/2000/svg" width="${n(list.width * times)}${unit}" height="${n(list.height * times)}${unit}" viewBox="0 0 ${n(list.width)} ${n(list.height)}">`,
		title ? `<title>${escapeText(title)}</title>` : "",
		style ? `<style>${style}</style>` : "",
		definitions.written.length > 0 ? `<defs>${definitions.written.join("")}</defs>` : "",
		// What reaches past the artboard is cut off, as in every other export.
		`<svg width="${n(list.width)}" height="${n(list.height)}" overflow="hidden">${body}</svg>`,
		"</svg>",
	].join("");
};

/** One moment of a document as an SVG picture. */
export const displayListToSvg = (list: IDisplayList, options: ISvgOptions = {}) => {
	const definitions = new Definitions("d");
	const body = frameToSvg(list, definitions);
	return wrap(list, definitions, body, options);
};

interface IAnimatedSvgOptions extends ISvgOptions {
	/** Stops on its last frame, which is then the very end of the animation, instead of repeating. */
	playsOnce?: boolean;
}

/**
 * How long a frame stays after the next one is up, in seconds. The next is drawn over it, so it
 * isn't seen; without it, rounding could leave a moment with no frame at all, which is a flash.
 */
const FRAME_OVERLAP = 0.00002;

/**
 * An animation as one SVG that plays by itself, in a browser or an `<img>`: every frame is
 * drawn once and CSS shows them one at a time. It plays exactly what the editor shows,
 * whatever moves, at the cost of a file that grows with the number of frames. The frames are
 * handed in one at a time, so a page can do other things between them.
 */
export const startAnimatedSvg = (
	count: number,
	duration: number,
	{ playsOnce = false, ...options }: IAnimatedSvgOptions = {},
) => {
	const frameLength = duration / (playsOnce ? Math.max(count - 1, 1) : count);
	const definitions = new Definitions("d");
	let first: IDisplayList | null = null;
	// Each frame as its parts, in drawing order: the backdrop's, then one per shape.
	const parts: string[][] = [];
	// A part that looks the same in several frames (a shape that isn't moving) is written
	// once and referred to, which is most of what keeps a long loop's file small.
	const uses = new Map<string, number>();
	const add = (frame: IDisplayList) => {
		first ??= frame;
		const drawn = [
			...frame.backdrop.map((item) => itemToSvg(item, definitions)),
			...partsOf(frame.groups, frame, definitions),
		];
		for (const part of drawn) {
			uses.set(part, (uses.get(part) ?? 0) + 1);
		}
		parts.push(drawn);
	};
	const finish = () => {
		if (!first) {
			return "";
		}
		const shared = new Definitions("s");
		const body = parts
			.map((frame, i) => {
				const inside = frame
					.map((part) =>
						(uses.get(part) ?? 0) > 1 && part.length > 40
							? `<use href="#${shared.add("g", "", part)}"/>`
							: part,
					)
					.join("");
				const isLast = playsOnce && i === count - 1;
				return `<g class="${isLast ? "f l" : "f"}" style="animation-delay:${round(i * frameLength, 5)}s">${inside}</g>`;
			})
			.join("");
		definitions.written.push(...shared.written);
		const shown = Math.min(((frameLength + FRAME_OVERLAP) / duration) * 100, 100);
		const style = [
			`.f{visibility:hidden;animation:f ${round(duration, 5)}s step-end ${playsOnce ? "1" : "infinite"}}`,
			`@keyframes f{0%{visibility:visible}${round(shown, 6)}%{visibility:hidden}}`,
			// Played once, the last frame comes up and stays.
			playsOnce
				? ".l{animation-name:l;animation-fill-mode:forwards}@keyframes l{0%,100%{visibility:visible}}"
				: "",
		].join("");
		return wrap(first, definitions, body, options, style);
	};
	return { add, finish };
};

/** `startAnimatedSvg()` with every frame at once. */
export const framesToAnimatedSvg = (
	frames: IDisplayList[],
	duration: number,
	options: IAnimatedSvgOptions = {},
) => {
	const svg = startAnimatedSvg(frames.length, duration, options);
	for (const frame of frames) {
		svg.add(frame);
	}
	return svg.finish();
};
