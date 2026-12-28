import { splitAlpha } from "#/lib/color";
import { isIdentity, round, type TMatrix } from "#/lib/math";

import {
	type IDisplayList,
	type IDrawGroup,
	type IDrawItem,
	type IDrawLayer,
	type IPrint,
	MITER_LIMIT,
} from "../display/drawList";
import { pathToSvg } from "../geometry/path";
import { GRAIN_TILE, grainDataUrl } from "../look/grain";
import { conicWedges, type TResolvedPaint, wedgesOfLine } from "../look/paint";
import { SPECK_TILE, speckUrl } from "../look/specks";
import { withFlatPixels } from "../pixels/flat";
import { type TBlend } from "../schema/look";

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

	if (paint.kind === "pixels") {
		// Written as lines before it gets here (`withFlatPixels()`).
		return `${which}="none"`;
	}

	if (paint.kind === "conic") {
		// Written as wedges in place of the path or the line (`conicToSvg`); of both at once, its first.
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
 * A path filled or drawn with a conic gradient, which SVG doesn't have: wedges of one colour each,
 * clipped to the path (or masked by its line) and drawn with crisp edges so no hairline shows
 * between two of them.
 */
const conicToSvg = (
	item: IDrawItem,
	given: Extract<TResolvedPaint, { kind: "conic" }>,
	definitions: Definitions,
) => {
	const rule = item.fill?.isNonzero ? "nonzero" : "evenodd";
	const { stroke } = item;
	// The paint reaches as far as the path, and a line of it further, by its width.
	const paint = stroke ? { ...given, far: given.far + stroke.width } : given;
	const dash = stroke?.dash
		? ` stroke-dasharray="${n(stroke.dash[0])} ${n(stroke.dash[1])}" stroke-dashoffset="${n(stroke.dashOffset)}"`
		: "";
	const far = n(paint.far * 2);
	const within = stroke
		? `mask="url(#${definitions.add(
				"mask",
				`maskUnits="userSpaceOnUse" x="${n(paint.cx - paint.far)}" y="${n(paint.cy - paint.far)}" width="${far}" height="${far}"`,
				`<path d="${pathToSvg(item.path)}" fill="none" stroke="#fff" stroke-width="${n(stroke.width)}" stroke-linecap="${stroke.cap}" stroke-linejoin="${stroke.join}"${dash}/>`,
			)})"`
		: `clip-path="url(#${definitions.add(
				"clipPath",
				"",
				`<path d="${pathToSvg(item.path)}" clip-rule="${rule}"/>`,
			)})"`;
	const wedges = conicWedges(paint, stroke ? wedgesOfLine(item.path, paint) : undefined)
		// What shows nothing isn't written: light round a rim is mostly dark.
		.filter(({ color }) => splitAlpha(color).alpha >= 0.004)
		.map(({ path, color: whole }) => {
			const { color, alpha } = splitAlpha(whole);
			const opacity = alpha < 1 ? ` fill-opacity="${n(alpha)}"` : "";

			return `<path d="${pathToSvg(path)}" fill="${color}"${opacity}/>`;
		})
		.join("");
	const inside = `<g ${within}><g shape-rendering="crispEdges">${wedges}</g></g>`;
	const clips = item.clip
		? ` clip-path="url(#${definitions.add("clipPath", "", `<path d="${pathToSvg(item.clip)}" clip-rule="evenodd"/>`)})"`
		: "";

	return `<g${clips}${matrixAttribute(item.matrix)}>${inside}</g>`;
};

const itemToSvg = (item: IDrawItem, definitions: Definitions) => {
	const crisp = item.isCrisp ? ' shape-rendering="crispEdges"' : "";

	if (item.fill?.paint.kind === "conic" && !item.stroke) {
		return conicToSvg(item, item.fill.paint, definitions);
	}

	if (item.stroke?.paint.kind === "conic" && !item.fill) {
		return conicToSvg(item, item.stroke.paint, definitions);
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

	return `<path ${attributes.join(" ")}${crisp}${matrixAttribute(item.matrix)}/>`;
};

const groupToSvg = (group: IDrawGroup, list: IDisplayList, definitions: Definitions) => {
	const attributes: string[] = [];

	// A shape that glows fades in its filter, below.
	if (group.opacity < 1 && !group.glow) {
		attributes.push(`opacity="${n(group.opacity)}"`);
	}

	// It's the outermost group that blends: a mask around one leaves it nothing to blend with.
	const blend = group.blend === "normal" ? "" : ` style="mix-blend-mode:${BLEND_CSS[group.blend]}"`;
	const clips = group.clips ?? [];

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
		// As the canvas draws it: the glow as many times over as it's strong, then the shape over it,
		// each as see-through as the shape. Fading the two as one would show less of both.
		const faded = (from: string, share: number, name: string) =>
			`<feComponentTransfer in="${from}" result="${name}"><feFuncA type="linear" slope="${n(share)}"/></feComponentTransfer>`;
		const layers: string[] = [];

		for (let left = strength * group.opacity; left > 0.01; left -= 1) {
			layers.push(faded("blur", Math.min(left, 1), `glow${layers.length}`));
		}

		const own = group.opacity < 1 ? faded("SourceGraphic", group.opacity, "own") : "";
		const merged = [...layers.map((_, i) => `glow${i}`), own ? "own" : "SourceGraphic"]
			.map((name) => `<feMergeNode in="${name}"/>`)
			.join("");
		const id = definitions.add(
			"filter",
			`filterUnits="userSpaceOnUse" x="${n(-reach)}" y="${n(-reach)}" width="${n(list.width + reach * 2)}" height="${n(list.height + reach * 2)}" color-interpolation-filters="sRGB"`,
			`${blur}${tinted}${layers.join("")}${own}<feMerge>${merged}</feMerge>`,
		);
		attributes.push(`filter="url(#${id})"`);
	}

	const items = group.items.map((item) => itemToSvg(item, definitions)).join("");
	const own = attributes.length > 0 ? ` ${attributes.join(" ")}` : "";
	const drawn = `<g${own}${clips.length === 0 ? blend : ""}>${items}</g>`;

	// Masks go around the whole of it, so its glow is cut off with it.
	return clips.reduce((inside, clip, i) => {
		const id = definitions.add(
			"clipPath",
			"",
			`<path d="${pathToSvg(clip)}" clip-rule="evenodd"/>`,
		);

		return `<g clip-path="url(#${id})"${i === clips.length - 1 ? blend : ""}>${inside}</g>`;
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

/** What's behind glass as a picture, for the whole document; null where none can be drawn. */
type TGlassDrawer = (
	groups: IDrawGroup[],
	layer: IDrawLayer,
	size: { width: number; height: number },
) => string | null;

interface IDrawnInSvg extends IDisplayList {
	drawGlass?: TGlassDrawer;
}

/**
 * What's behind glass. SVG can only say it by drawing everything there again for each strip of
 * each rib, which no program gets through, so it's the one thing that's put in as a picture.
 */
const glassToSvg = (
	groups: IDrawGroup[],
	layer: IDrawLayer,
	{ drawGlass, width, height }: IDrawnInSvg,
	depth: number,
) => {
	const inside = groups.map((group) => ({ ...group, layers: group.layers?.slice(depth + 1) }));
	const href = drawGlass?.(inside, layer, { width, height });

	return href
		? `<image href="${href}" width="${n(width)}" height="${n(height)}" preserveAspectRatio="none"/>`
		: null;
};

/**
 * The shapes in order, as parts. Neighbours that share a group drawn as one (`layers[depth]`)
 * are one part: a `<g>` that fades and blends everything in it together.
 */
const partsOf = (
	groups: IDrawGroup[],
	list: IDrawnInSvg,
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

		const together = groups.slice(at, end);
		const inside =
			(layer.glass && glassToSvg(together, layer, list, depth)) ??
			partsOf(together, list, definitions, depth + 1).join("");
		// Its clip is on the very group that blends: one around it would leave it nothing to blend with.
		const cuts = (layer.clips ?? []).map((clip) => {
			const id = definitions.add(
				"clipPath",
				"",
				`<path d="${pathToSvg(clip)}" clip-rule="evenodd"/>`,
			);

			return ` clip-path="url(#${id})"`;
		});
		// Browsers clip each shape of a group by itself, which shows a hairline of what's behind the
		// top one along the clip, but for a group that fades: that's drawn whole, and clipped once.
		const isOnlyCut =
			layer.opacity >= 1 && layer.blend === "normal" && !layer.blur && cuts.length > 0;
		const attributes = [
			isOnlyCut ? ' opacity="0.999"' : "",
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

const frameToSvg = (list: IDrawnInSvg, definitions: Definitions) =>
	[
		...list.backdrop.map((item) => itemToSvg(item, definitions)),
		...partsOf(list.groups, list, definitions),
	].join("");

/** How wide an SVG says it is on paper, or cut out of something; its height follows. */
export interface ISvgWidth {
	length: number;
	unit: "mm" | "cm" | "in";
}

export interface ISvgOptions {
	/** The picture's size in pixels is the document's times this. */
	scale?: number;
	/** A real width, in place of a size in pixels. */
	width?: ISvgWidth;
	title?: string;
	/** Draws what's behind glass; without it the glass is left out. */
	drawGlass?: TGlassDrawer;
}

const wrap = (
	list: IDisplayList,
	definitions: Definitions,
	body: string,
	{ scale = 1, width, title }: ISvgOptions,
) => {
	const times = width ? width.length / list.width : scale;
	const unit = width?.unit ?? "";

	return [
		`<svg xmlns="http://www.w3.org/2000/svg" width="${n(list.width * times)}${unit}" height="${n(list.height * times)}${unit}" viewBox="0 0 ${n(list.width)} ${n(list.height)}">`,
		title ? `<title>${escapeText(title)}</title>` : "",
		definitions.written.length > 0 ? `<defs>${definitions.written.join("")}</defs>` : "",
		// What reaches past the artboard is cut off, as in every other export.
		`<svg width="${n(list.width)}" height="${n(list.height)}" overflow="hidden">${body}</svg>`,
		"</svg>",
	].join("");
};

/** One moment of a document as an SVG picture. */
export const displayListToSvg = (drawn: IDisplayList, options: ISvgOptions = {}) => {
	const list = {
		...drawn,
		groups: withFlatPixels(drawn.groups),
		drawGlass: options.drawGlass,
	};
	const definitions = new Definitions("d");
	const body = frameToSvg(list, definitions);

	return wrap(list, definitions, body, options);
};
