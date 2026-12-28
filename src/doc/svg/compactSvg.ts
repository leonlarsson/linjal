import { type IBounds } from "#/lib/math";

import { type IDisplayList } from "../display/drawList";
import { smallestRepeat } from "../geometry/smallestRepeat";

import {
	drawnOf,
	type IDrawn,
	isInSight,
	isRectOver,
	isSolidLook,
	tiledBy,
	withSeams,
} from "./compact/drawnTogether";
import { joinedAreas, withFewerSides } from "./compact/joinedAreas";
import { References } from "./compact/references";
import { attributesOf, sharedLook } from "./compact/shortLook";
import { numberOf, pathDataOf } from "./compact/shortPaths";

export interface ICompactSvg {
	/** The SVG, its attributes in single quotes so it can stand in double ones. */
	svg: string;
	width: number;
	height: number;
	backgroundColor: string | null;
}

interface ICompactOptions {
	folded?: ReadonlySet<string>;
	repeats?: boolean;
	decimals?: number;
}

/**
 * A display list as a small SVG.
 * Throws `NotCompactError` for a picture with something in it this doesn't write.
 */
export const compactSvg = (
	list: IDisplayList,
	{ folded = new Set<string>(), repeats = false, decimals = 1 }: ICompactOptions = {},
): ICompactSvg => {
	const references = new References();
	const whole: IBounds = { minX: 0, minY: 0, maxX: list.width, maxY: list.height };
	const all = drawnOf(list, folded, whole, references);
	// A gradient or a mask lies across all of it, so no part of it is like another.
	const [width, height] =
		repeats && references.written.length === 0
			? smallestRepeat(
					all.map(({ runs, look, isArea, reach, opacity }) => ({
						look: JSON.stringify([...look, opacity]),
						runs,
						isArea,
						reach,
						isDashed: look.has("stroke-dasharray"),
					})),
					list.width,
					list.height,
				)
			: [list.width, list.height];
	const view: IBounds = { minX: 0, minY: 0, maxX: width, maxY: height };
	const drawn = all
		.map((one) => ({ ...one, runs: one.runs.filter((run) => isInSight(run, one.reach, view)) }))
		.filter(({ runs }) => runs.length > 0);
	let backgroundColor: string | null = null;

	while (
		drawn.length > 0 &&
		isSolidLook(drawn[0]) &&
		drawn[0].runs.some((run) => isRectOver(run, view))
	) {
		backgroundColor = drawn.shift()?.look.get("fill") ?? null;
	}

	// Of cells that cover everything, the color that takes the most to say needn't be drawn.
	// It's what shows where no other is.
	const datas = new Map(
		drawn.map((one) => [
			one,
			pathDataOf((one.isArea ? joinedAreas(one.runs) : one.runs).map(withFewerSides), decimals),
		]),
	);
	const lengthOf = (one: IDrawn) => datas.get(one)?.length ?? 0;
	const [longest] = drawn
		.slice(0, tiledBy(drawn, view))
		.sort((one, other) => lengthOf(other) - lengthOf(one));

	if (longest) {
		backgroundColor = longest.look.get("fill") ?? null;
	}

	const left = drawn.filter((one) => one !== longest);
	const looks = withSeams(left).map(({ look, ...one }, i) => ({
		...one,
		look,
		data: datas.get(left[i]) ?? "",
	}));
	const parts: string[] = [];

	for (let at = 0; at < looks.length; ) {
		// Neighbours masked and faded alike are said together, with what else they share.
		const { opacity, clips } = looks[at];
		const inCommon = (end: number) => sharedLook(looks.slice(at, end).map(({ look }) => look));
		let end = at + 1;

		while (
			end < looks.length &&
			opacity === 1 &&
			looks[end].opacity === 1 &&
			looks[end].clips.join() === clips.join() &&
			inCommon(end + 1).size >= Math.max(end - at > 1 ? inCommon(end).size : 1, 1)
		) {
			end++;
		}

		const shared = end - at > 1 ? inCommon(end) : new Map<string, string>();
		const inside = looks
			.slice(at, end)
			.filter(({ data }) => data !== "")
			.map(({ look, data }) => {
				const own = [...look].filter(([name]) => !shared.has(name));

				return `<path${attributesOf(own)} d='${data}'/>`;
			})
			.join("");
		const around: [string, string][] = [
			...clips.map((id): [string, string] => ["clip-path", `url(#${id})`]),
			...(opacity < 1 ? [["opacity", numberOf(opacity, 3)] as [string, string]] : []),
		];
		// Each mask in a group of its own, since a thing takes only one; the last holds the rest.
		const last = around.slice(-1);
		const said =
			last.length + shared.size > 0
				? `<g${attributesOf([...last, ...shared])}>${inside}</g>`
				: inside;
		parts.push(
			around
				.slice(0, -1)
				.reduceRight((drawnInside, one) => `<g${attributesOf([one])}>${drawnInside}</g>`, said),
		);
		at = end;
	}

	return {
		svg: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${numberOf(width, 3)} ${numberOf(height, 3)}'>${references.written.join("")}${parts.join("")}</svg>`,
		width,
		height,
		backgroundColor,
	};
};

/** An SVG as the address of itself, to stand in double quotes in a stylesheet. */
export const svgDataUri = (svg: string) =>
	`data:image/svg+xml,${svg
		.replace(/%/g, "%25")
		.replace(/#/g, "%23")
		.replace(/</g, "%3C")
		.replace(/>/g, "%3E")
		.replace(/"/g, "'")
		.replace(/\s+/g, " ")}`;
