import { LETTERING } from "#/doc/starters/lettering";
import { parsePathData } from "#/doc/svg/svgPath";
import { type TVec } from "#/lib/math";

import { type ILoop, type INode, placed } from "./iconLoops";

export type TLetteringFont = keyof typeof LETTERING;

const areaOfNodes = (nodes: INode[]) =>
	nodes.reduce((sum, { at: [ax, ay] }, i) => {
		const [bx, by] = nodes[(i + 1) % nodes.length].at;

		return sum + ax * by - bx * ay;
	}, 0) / 2;

const glyphs = new Map<string, ILoop[]>();

/** A letter's outlines, a capital 1 tall and standing on 0. */
const glyphOf = (font: TLetteringFont, letter: string): ILoop[] => {
	const key = `${font}${letter}`;
	const known = glyphs.get(key);

	if (known) {
		return known;
	}

	const { capHeight, glyphs: baked } = LETTERING[font];
	const outlines = parsePathData(baked[letter]?.d ?? "").map(({ start, pieces }) => {
		const nodes: INode[] = [{ at: start }];

		for (const { to, c1, c2 } of pieces) {
			const last = nodes[nodes.length - 1];

			if (Math.hypot(to[0] - last.at[0], to[1] - last.at[1]) < 0.05) {
				continue;
			}

			if (c1) {
				last.out = [c1[0] - last.at[0], c1[1] - last.at[1]];
			}

			nodes.push({ at: to, ...(c2 && { into: [c2[0] - to[0], c2[1] - to[1]] as TVec }) });
		}

		const [first, last] = [nodes[0], nodes[nodes.length - 1]];

		if (Math.hypot(first.at[0] - last.at[0], first.at[1] - last.at[1]) < 0.05) {
			first.into = last.into;
			nodes.pop();
		}

		return { nodes, area: areaOfNodes(nodes) };
	});
	const outside = outlines.reduce(
		(largest, { area }) => (Math.abs(area) > Math.abs(largest) ? area : largest),
		0,
	);
	const loops = placed(
		outlines.map(({ nodes, area }) => ({ nodes, isHole: area * outside < 0 })),
		{ x: 0, y: 0, scale: 1 / capHeight },
	);
	glyphs.set(key, loops);

	return loops;
};

/** Words as loops, their capitals 1 tall and standing on 0 from x = 0, and how long they are. */
export const lettersOf = (text: string, font: TLetteringFont, spacing = 0) => {
	const { capHeight, glyphs: baked } = LETTERING[font];
	let x = 0;
	const loops: ILoop[] = [];

	for (const letter of text) {
		loops.push(...placed(glyphOf(font, letter), { x, y: 0, scale: 1 }));
		x += (baked[letter]?.advance ?? baked["0"].advance) / capHeight + spacing;
	}

	return { loops, width: Math.max(x - spacing, 0) };
};
