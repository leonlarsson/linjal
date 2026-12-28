/** Finding an SVG in text that came from somewhere else. */

const DRAWN = /^<(path|g|rect|circle|ellipse|polygon|polyline|line|defs|use)\b/i;

/**
 * The SVG in a piece of text.
 * SVG written inside HTML often leaves out the namespace a reader of SVG needs, so it's put in.
 * Null when the text holds no SVG.
 */
export const svgInText = (text: string): string | null => {
	const from = text.search(/<svg[\s>]/i);

	if (from >= 0) {
		const to = text.toLowerCase().lastIndexOf("</svg>");

		if (to < from) {
			return null;
		}

		const svg = text.slice(from, to + "</svg>".length);
		const open = svg.slice(0, svg.indexOf(">"));

		return /\sxmlns\s*=/.test(open)
			? svg
			: svg.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
	}

	const trimmed = text.trim();

	return DRAWN.test(trimmed) ? `<svg xmlns="http://www.w3.org/2000/svg">${trimmed}</svg>` : null;
};
