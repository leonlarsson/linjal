import { makeGroup } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";

import { type TPattern } from "../patternSchema";
import { middleOf } from "../shared/outlines";
import { backdropOf } from "../shared/outlinesShape";

import { hasDraft, showsUnder } from "./weaveDrafts";
import { byFinish, floatsDrawn, strandsDrawn } from "./weaveDrawn";
import { passesOf } from "./weaveLays";
import { colorsAlong, type IColoredLay, inHalfLight, sheenOf } from "./weaveLight";
import { type IPlace } from "./weaveLines";
import { type ILay } from "./weaveParts";

export const weaveIn = (asked: TPattern): IPatternMade => {
	const { box, weave, flowShift } = asked;
	const options = { ...asked, colors: inHalfLight(asked.colors, weave.shines) };
	const group = makeGroup("Weave");
	const inside = makeGroup("Strands", { parentId: group.id, isClipped: true });
	const at: IPlace = { groupId: inside.id, box, middle: middleOf(box) };
	const passes = passesOf(options);
	const lays = [...new Set(passes.map(({ lay }) => lay))];
	const colored = new Map(
		lays.map((lay, layIndex): [ILay, IColoredLay] => {
			const sheens = weave.shines
				.filter((one) => one.strength > 0)
				.map((one) => sheenOf(box, one, flowShift, Math.min(lay.sort, 1)));
			const colors = lay.strands.map((strand) =>
				colorsAlong(options, lay, layIndex, strand, sheens),
			);

			return [lay, { lay, layIndex, sheens, colors }];
		}),
	);
	// Where nothing shows between the strands they're laid whole all the same.
	const areLaidWhole = weave.tucksUnder || (hasDraft(options.variant) && !showsUnder(options));
	const strands = passes.flatMap(({ lay, isFloats }) =>
		byFinish(options, colored.get(lay) as IColoredLay).flatMap((one) => {
			if (isFloats) {
				return floatsDrawn(one.options, one.colored, at);
			}

			return areLaidWhole ? strandsDrawn(one.options, one.colored, at) : [];
		}),
	);
	const edge = { ...backdropOf(asked, inside.id), name: "Edge", fill: null };

	return {
		shapes: [backdropOf(asked, group.id), edge, ...strands],
		groups: [group, inside],
	};
};
