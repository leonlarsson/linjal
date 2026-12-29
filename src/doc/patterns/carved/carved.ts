import { makeGroup, rectShape } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";
import { clamp, type IBounds, lerp, mod, type TVec } from "#/lib/math";

import type { TPattern } from "../patternSchema";
import { contourLines, type IContourGrid, isInsideOutline } from "../shared/contours";
import { middleOf, simplified } from "../shared/outlines";
import { NO_STROKE } from "../shared/outlinesShape";
import { makePen } from "../shared/pen";

import { cutterOf, type ICarvedEdges } from "./carvedCut";
import { carvedInks } from "./carvedInks";
import { landIn, levelsOf, styleOfCarved } from "./carvedLands";
import {
	curvedThrough,
	finely,
	finenessOf,
	paperShapes,
	roughnessOf,
	sheetEdge,
	wornShape,
} from "./carvedPaper";
import { pillarsIn } from "./carvedPillars";

/** How many samples the land is worked out from. */
const SAMPLES = 26_000;
/** The share of them that's left where edges are at their most angular. */
const FEWEST_SAMPLES = 0.015;

/** The land over a box as samples from 0 (its lowest) to 1, with nothing at the rim so steps close there. */
const sampledLand = (around: IBounds, heightAt: (at: TVec) => number, samples: number) => {
	const [wide, tall] = [around.maxX - around.minX, around.maxY - around.minY];
	const side = Math.sqrt((wide * tall) / samples);
	const [columns, rows] = [Math.ceil(wide / side) + 2, Math.ceil(tall / side) + 2];
	const at = (c: number, r: number): TVec => [
		around.minX + ((c - 1) * wide) / (columns - 2),
		around.minY + ((r - 1) * tall) / (rows - 2),
	];
	const values = new Float64Array((columns + 1) * (rows + 1));
	let [low, high] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

	for (let i = 0; i < values.length; i++) {
		const value = heightAt(at(i % (columns + 1), Math.floor(i / (columns + 1))));
		values[i] = value;
		low = Math.min(low, value);
		high = Math.max(high, value);
	}

	const shareOf = (value: number) => (value - low) / (high - low || 1);

	for (let i = 0; i < values.length; i++) {
		const [c, r] = [i % (columns + 1), Math.floor(i / (columns + 1))];
		const isRim = r === 0 || c === 0 || r === rows || c === columns;
		values[i] = isRim ? -1 : shareOf(values[i]);
	}

	const grid: IContourGrid = { columns, rows, values, at };

	/** How high it is as the grid has it, which is what the edges were laid by. */
	const shareAt = ([x, y]: TVec) => {
		const c = clamp(((x - around.minX) / wide) * (columns - 2) + 1, 0, columns - 0.001);
		const r = clamp(((y - around.minY) / tall) * (rows - 2) + 1, 0, rows - 0.001);
		const [left, top] = [Math.floor(c), Math.floor(r)];
		const valueAt = (column: number, row: number) => values[row * (columns + 1) + column];

		return lerp(
			lerp(valueAt(left, top), valueAt(left + 1, top), c - left),
			lerp(valueAt(left, top + 1), valueAt(left + 1, top + 1), c - left),
			r - top,
		);
	};

	return { grid, shareOf, shareAt };
};

/** A land cut into steps, each with a flat top and a wall that falls straight from its edge. */
export const carved = (options: TPattern): IPatternMade => {
	const { box, seed, count, variant, flowShift, carved: own } = options;
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const short = Math.min(width, height);
	const [cx, cy] = middleOf(box);
	const group = makeGroup("Carved");
	const inside = makeGroup("Steps", { parentId: group.id, isClipped: true });
	const pen = makePen({ groupId: inside.id, origin: [cx, cy], glow: { strength: 0, radius: 0 } });
	const inks = carvedInks(options);
	const far = own.roughness * short * 0.018;
	const edges: ICarvedEdges = {
		rough: (at) => at,
		far: far / 2,
		apart: short * 0.005,
	};
	const { cut, flat, fallAt } = cutterOf(options, pen, inks, edges);
	const steps = Math.max(count, 1);
	const depthOf = (step: number) =>
		Math.max(own.depth * short * (1 + (own.depthGrowth * step) / Math.max(steps - 1, 1)), 0);
	const deepest = Math.max(depthOf(0), depthOf(steps - 1));
	const pad = short * 0.03;
	const falls = [
		[box.minX, box.minY],
		[box.maxX, box.minY],
		[box.maxX, box.maxY],
		[box.minX, box.maxY],
	].map(([x, y]) => fallAt([x, y]));
	const most = (values: number[]) => Math.min(Math.max(0, ...values) * deepest, short * 1.5);
	// What stands just outside still lets its wall down into the picture.
	const around: IBounds = {
		minX: box.minX - pad - most(falls.map(([x]) => x)),
		maxX: box.maxX + pad + most(falls.map(([x]) => -x)),
		minY: box.minY - pad - most(falls.map(([, y]) => y)),
		maxY: box.maxY + pad + most(falls.map(([, y]) => -y)),
	};
	const heightAt = (time: number) => {
		const half: TVec = [width / short / 2, height / short / 2];
		const land = landIn(styleOfCarved(variant), { seed, time, half }, own);

		return ([x, y]: TVec) => land((x - cx) / short, (y - cy) / short);
	};
	const time = mod(flowShift, 1);
	// Read at fewer places, an edge runs straight from one to the next.
	// The places stay where they are, so its corners slide as the land moves and never hop.
	const { grid, shareAt, shareOf } = sampledLand(
		around,
		heightAt(time),
		SAMPLES * FEWEST_SAMPLES ** Math.sqrt(own.angularity),
	);
	const atRest = heightAt(0);
	const levels = levelsOf(steps, own.bunching, own.bunchCount);
	const cuts = levels.map((level) =>
		contourLines(grid, level)
			.map(({ spots }) => curvedThrough(spots, short * 0.003, 1 - Math.min(own.angularity * 5, 1)))
			.map((spots) => simplified(spots, short * 0.0001))
			.filter((spots) => spots.length > 3),
	);
	edges.apart = finenessOf(cuts.flat(), short);
	// Waves shorter than a few points would come out as corners.
	edges.rough = roughnessOf(seed, box, Math.max(short * 0.02, edges.apart * 5), far);

	const pillars = pillarsIn(options);
	/**
	 * How many steps are behind a pillar: those under its foot.
	 * It goes by the land at rest, or it would jump from one side of a step to the other as they move.
	 */
	const stepsUnder = ({ x, y, size, height: high, isInFront }: (typeof pillars)[number]) => {
		if (isInFront) {
			return steps;
		}

		const spot: TVec = [box.minX + x * width, box.minY + y * height];
		const [dx, dy] = fallAt(spot);
		const down = size * short * 0.5 + high * own.depth * short;
		const foot = shareOf(atRest([spot[0] + dx * down, spot[1] + dy * down]));

		return levels.filter((level) => level <= foot).length;
	};
	const stand = (after: number) => {
		for (const [i, one] of pillars.entries()) {
			if (stepsUnder(one) !== after) {
				continue;
			}

			const color = inks.inks[mod(one.colorNumber - 1, inks.inks.length)];
			const next = inks.inks[mod(one.colorNumber, inks.inks.length)];
			const placed = (share: number) =>
				one.outlines.map((outline) =>
					outline.map(
						([x, y]): TVec => [
							box.minX + one.x * width + x * short * share,
							box.minY + one.y * height + y * short * share,
						],
					),
				);
			const outlines = placed(1);
			cut({
				outlines,
				isUp: (at) => outlines.filter((outline) => isInsideOutline(outline, at)).length % 2 === 1,
				depth: one.height * Math.max(own.depth, 0.02) * short,
				top: color,
				wall: color,
				bands: inks.bandsUnder(color),
				isPillar: true,
				name: `Pillar ${i + 1}`,
			});

			for (let ring = 1; ring <= one.ringCount; ring++) {
				pen.area(
					[finely(placed(1 - ring / (one.ringCount + 1))[0], edges.apart).map(edges.rough)],
					flat(ring % 2 === 1 ? next : color, box),
					`Pillar ${i + 1} ring ${ring}`,
				);
			}

			pen.lift();
		}
	};

	stand(0);

	for (const [i, outlines] of cuts.entries()) {
		if (outlines.length > 0) {
			const wall = inks.wallOf(i + 1);
			cut({
				outlines,
				isUp: (at) => shareAt(at) > levels[i],
				depth: depthOf(i),
				top: inks.topOf(i + 1),
				wall,
				bands: inks.bandsUnder(wall),
				name: `Step ${i + 1}`,
			});
		}

		stand(i + 1);
	}

	const across = (name: string, groupId: string, fill: unknown) =>
		rectShape(box.minX, box.minY, width, height, {
			name,
			groupId,
			fill,
			stroke: NO_STROKE,
		} as never);
	const worn = wornShape(options, inside.id, inks.sheet);

	return {
		shapes: [
			...(own.sheetMargin > 0
				? [across("Sheet", group.id, { kind: "solid", color: inks.sheet })]
				: []),
			sheetEdge(options, inside.id),
			across("Ground", inside.id, flat(inks.topOf(0), box)),
			...pen.shapes(),
			...(worn ? [worn] : []),
			...paperShapes(options, own.sheetMargin > 0 ? group.id : inside.id),
		],
		groups: [group, inside],
	};
};
