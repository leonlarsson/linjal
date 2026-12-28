import type { TVec } from "#/lib/math";

import { lineOfShape } from "../display/followers";
import { newShape } from "../makers";
import { type TPaint } from "../schema/paint";
import { type TShape } from "../schema/shape";
import { fillByRule, type ISubpath, networkOfSubpaths, transformSubpath } from "../svg/svgPath";
import { measurePath, sizedCurves, startOnPath } from "../text/textOnPath";

import { LETTERING } from "./lettering";
import { letterOutlines, NO_STROKE } from "./streetKit";

/** The app's fonts the baked lettering was taken from, by the name a text gives its font. */
const BAKED = { grotesk: "grotesk", anton: "poster" } as const;

interface ITextOnLineOptions {
	content: string;
	fontId: keyof typeof BAKED;
	/** The height of the font's em box. */
	size: number;
	letterSpacing?: number;
	fill: TPaint;
	look?: Partial<Omit<TShape, "id" | "points" | "edges" | "text" | "fill">>;
}

/**
 * A text set along a line, made without its font: the letters come from the baked lettering
 * (capitals and digits), and the text says where each stands on the line, so it rides the line
 * as it moves and is a text like any other once it's opened in the editor.
 */
export const textOnLine = (
	line: TShape,
	{ content, fontId, size, letterSpacing = 0, fill, look = {} }: ITextOnLineOptions,
): TShape => {
	const font = BAKED[fontId];
	const baked = LETTERING[font];
	const scale = size / 100;
	const height = baked.capHeight * scale;
	const chain = lineOfShape(line);
	const curves = sizedCurves(chain?.curves ?? [], line);
	const isClosed = chain?.isClosed ?? false;
	const path = measurePath({ curves, isClosed });

	// Where every letter stands in the run, from its start.
	const characters = [...content];
	const stands: { character: string; middle: number; advance: number }[] = [];
	let x = 0;
	characters.forEach((character, i) => {
		const advance = (baked.glyphs[character]?.advance ?? 28) * scale;

		if (baked.glyphs[character]) {
			stands.push({ character, middle: x + advance / 2, advance });
		}

		x += advance + (i < characters.length - 1 ? letterSpacing * size : 0);
	});
	const width = x;
	const start = startOnPath(path.total, width, "center", 0);

	const subpaths: ISubpath[] = [];

	for (const { character, middle } of stands) {
		const { spot, angle } = path.at(start + middle);
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);

		// Drawn around the middle of its own width on the baseline, then turned and put on the line.
		for (const subpath of letterOutlines(character, [0, -height / 2], height, {
			font,
			tracking: 0,
		})) {
			subpaths.push(transformSubpath(subpath, [cos, sin, -sin, cos, spot[0], spot[1]]));
		}
	}

	const { points, edges } = networkOfSubpaths(subpaths, { closesOpenSubpaths: true });
	const tidy = (value: number) => Math.round(value * 100) / 100;
	const shape = newShape({
		name: content,
		points,
		edges,
		stroke: NO_STROKE,
		// The line's place and turn, not its size: the letters keep theirs.
		origin: [...line.origin] as TVec,
		transform: { ...line.transform, scaleX: 1, scaleY: 1 },
		text: {
			content,
			fontId,
			size,
			letterSpacing,
			lineHeight: 1.15,
			align: "center",
			boxWidth: null,
			onPath: {
				lineId: line.id,
				curves,
				isClosed,
				offset: 0,
				width: tidy(width),
				letters: stands.map(({ middle, advance }) => [tidy(middle), tidy(advance)]),
			},
		},
		...look,
	});
	fillByRule(shape, subpaths, fill, false);

	return shape;
};
