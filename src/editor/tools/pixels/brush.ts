import { localBoundsOf } from "#/doc/display/reach";
import { type IBrushTip, type IPixelTool, isInked, reachOf, visitTip } from "#/doc/pixels/tools";
import { editor } from "#/editor/store/store";
import { applyMatrix, type IBounds, invert, type TMatrix, type TVec } from "#/lib/math";

import { pixelOptions, pixelToolOf, tipOf } from "../../pixels/options";
import { sidesRound, type TSide } from "../../pixels/outline";
import { newPicture, pictureInHand } from "../../pixels/pictures";
import { blockStruckAt, pixelUnder, placeOf } from "../../pixels/stroke";
import { outlineOf } from "../pixelBlocks";

let round: { key: string; sides: TSide[] } | null = null;

/** Round what a tool touches, from the pixel it's held at; kept, since it's asked for at every move. */
const sidesOf = (tool: IPixelTool | undefined, tip: IBrushTip): TSide[] => {
	const { letters, stamp } = pixelOptions();
	const words = tool?.takes.includes("text") ? JSON.stringify(letters) : "";
	const key = `${tool?.id} ${tip.size} ${tip.shape} ${words} ${tool?.takes.includes("stamp") ? stamp.brush?.id : ""}`;

	if (round?.key !== key) {
		round = { key, sides: sidesRound(tool ? reachOf(tool, tip, letters, stamp) : [[0, 0]]) };
	}

	return round.sides;
};

const PLAIN_TIP: IBrushTip = { size: 1, shape: "round", hardness: 1 };

/** What the tool in hand would touch at a place on the page, for a picture that may not be there yet. */
export const brushAt = (at: TVec, isResizing = false) => {
	const state = editor();
	const options = pixelOptions();
	const shape = pictureInHand(state) ?? newPicture(state.doc);
	const matrix: TMatrix = placeOf(shape);
	const box: IBounds = localBoundsOf(shape);
	const [x, y] = pixelUnder(shape, invert(matrix), box, at);
	const tool = pixelToolOf(options);
	const tip = tool ? tipOf(options, tool) : PLAIN_TIP;
	const corner = (u: number, v: number): TVec =>
		applyMatrix(matrix, [
			box.minX + ((box.maxX - box.minX) * (x + u)) / shape.pixels.width,
			box.minY + ((box.maxY - box.minY) * (y + v)) / shape.pixels.height,
		]);
	const outline = sidesOf(tool, tip).map(([ax, ay, bx, by]): [TVec, TVec] => [
		corner(ax, ay),
		corner(bx, by),
	]);

	if (!isResizing || !tool) {
		const block = blockStruckAt(at);

		return { outline, resizing: null, onBlock: block ? outlineOf(shape, [block]) : [] };
	}

	const hasTip = tool.takes.includes("tip");
	// A pixel to spare all round: where a tip starts from its middle differs by its shape.
	const across = tip.size + 3;
	const half = Math.ceil(tip.size / 2) + 1;
	const inked = new Uint8Array(across * across);
	visitTip(hasTip ? tip : { ...tip, shape: "round" }, (u, v, out) => {
		if (!hasTip || isInked(x + u, y + v, out, tip.hardness)) {
			inked[(v + half) * across + u + half] = 1;
		}
	});
	const words = [`Size: ${tip.size}`];

	if (hasTip) {
		words.push(`Hardness: ${Math.round(tip.hardness * 100)}%`);
	}

	const [first, right, below] = [
		corner(-half, -half),
		corner(1 - half, -half),
		corner(-half, 1 - half),
	];
	const place: TMatrix = [
		right[0] - first[0],
		right[1] - first[1],
		below[0] - first[0],
		below[1] - first[1],
		...first,
	];

	return { outline, resizing: { tip: { size: across, inked, place }, words } };
};
