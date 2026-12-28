import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { newDoc } from "#/doc/makers";
import { makePattern } from "#/doc/patterns/makePattern";
import { STILL, settingsAt } from "#/doc/patterns/motion/patternMotion";
import { isRepeating } from "#/doc/patterns/shared/repeats";
import { compactSvg, NotCompactError, svgDataUri } from "#/doc/svg/compactSvg";
import { displayListToSvg, type ISvgOptions } from "#/doc/svg/svg";

import { docOfPicture, type IPatternPicture } from "./patternLink";

/** A picture as a rule for a stylesheet, and as the file a shorter rule can point to instead. */
export interface IPatternCss {
	/** `background: …;`, ready to paste into a rule, the picture in it. */
	css: string;
	/** Its length, which is its size in the stylesheet: it's plain letters throughout. */
	bytes: number;
	/** The same picture as a file of its own, and the rule that points to one of this name. */
	svg: string;
	cssFor: (fileName: string) => string;
	/** The part that's laid side by side, in px; the picture's own size when it doesn't repeat. */
	width: number;
	height: number;
}

/**
 * The document whose artboard, laid side by side, is the picture's pattern. A half-drop or a
 * brick is a straight grid too, of tiles twice as wide or tall, which is all CSS and most
 * other things can lay.
 */
export const straightTileOf = (picture: IPatternPicture, time: number) => {
	const { width, height } = picture;
	const settings = settingsAt(picture.settings, picture.motion ?? STILL, time);
	const box = { minX: 0, minY: 0, maxX: width, maxY: height };
	const shown = {
		...box,
		maxX: settings.repeatLayout === "halfDrop" ? width * 2 : width,
		maxY: settings.repeatLayout === "brick" ? height * 2 : height,
	};

	return newDoc({
		width: shown.maxX,
		height: shown.maxY,
		...makePattern({ ...settings, box }, shown),
	});
};

/**
 * The picture as CSS: a `background` that holds it as an SVG. One that repeats is its smallest
 * tile, laid over whatever it's given to; any other covers it, from the middle.
 */
export const patternCss = (
	picture: IPatternPicture,
	time = 0,
	drawGlass?: ISvgOptions["drawGlass"],
): IPatternCss => {
	const repeats = !picture.grid.enabled && isRepeating(picture.settings);
	const doc = repeats ? straightTileOf(picture, time) : docOfPicture(picture);
	const list = buildDisplayList(doc, repeats ? 0 : time);
	const folded = new Set(doc.shapes.filter((shape) => shape.crossing).map((shape) => shape.id));
	const made = (() => {
		try {
			return compactSvg(list, { folded, repeats });
		} catch (error) {
			if (!(error instanceof NotCompactError)) {
				throw error;
			}

			// A glow, a blend or a conic gradient: written as an SVG file has it.
			const svg = displayListToSvg(list, { drawGlass }).replace(/>\s+</g, "><").trim();

			return { svg, backgroundColor: null, width: list.width, height: list.height };
		}
	})();
	const { svg, backgroundColor, width, height } = made;
	const ground = backgroundColor ? `${backgroundColor} ` : "";
	const cssFor = (address: string) =>
		`background: ${ground}url("${address}") ${repeats ? `0 0/${width}px ${height}px` : "center/cover no-repeat"};`;
	const css = cssFor(svgDataUri(svg));
	// On its own the file has its color in it, for whatever else opens it.
	const wholeSvg = backgroundColor
		? svg.replace(
				/^(<svg[^>]*>)/,
				`$1<path fill='${backgroundColor}' d='m0 0h${width}v${height}H0z'/>`,
			)
		: svg;

	return { css, bytes: css.length, svg: wholeSvg, cssFor, width, height };
};
