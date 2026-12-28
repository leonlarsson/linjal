import { makeGroup, rectShape } from "#/doc/makers";
import { type IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TShape } from "#/doc/schema/shape";
import { applyMatrix, mod } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { middleOf } from "../shared/outlines";
import { backdropOf, NO_STROKE } from "../shared/outlinesShape";

import { ringsOfRosette, stripsOfBand, stripsOfField } from "./guillocheDesigns";
import { pointCountOf } from "./guillocheLines";
import {
	type ILaidPart,
	type IMaking,
	inksOf,
	outsideShapes,
	partShapes,
	wovenPart,
} from "./guillocheParts";
import {
	acrossAt,
	frameOf,
	layOfBorder,
	layOfField,
	layOfRibbon,
	layOfRosette,
	MOST_POINTS,
	placeOf,
} from "./guillochePlaces";
import { shineShape, wavesAlong } from "./guillocheShine";

export const guillocheIn = (asked: TPattern): IPatternMade => {
	const options = { ...asked, flowShift: mod(asked.flowShift, 1) };
	const { box, guilloche, seed, size, variant } = options;
	const frame = frameOf(box, variant ?? "banknote");
	const group = makeGroup("Guilloche");
	const inside = makeGroup("Lines", { parentId: group.id, isClipped: true });
	const corner = Math.hypot(frame.long, frame.short) / 2;
	const nameOf = (name: string, i: number, all: unknown[]) =>
		all.length > 1 ? `${name} ${i + 1}` : name;
	/** What isn't a rosette has its colors run out from the picture's middle. */
	const outFromMiddle = { from: middleOf(box), reach: corner };
	const rosettes = guilloche.rosettes.map((part, i, all): ILaidPart => {
		const lay = layOfRosette(part, frame);
		const from = applyMatrix(frame.matrix, placeOf(part, frame));
		const rings = ringsOfRosette(part, seed);

		return { name: nameOf("Rosette", i, all), part, rings, lay, from, reach: lay.width };
	});
	const behind = rosettes.filter((_, i) => guilloche.rosettes[i].isBehind);
	const parts: ILaidPart[] = [
		...behind,
		...guilloche.fields.map((part, i, all) => {
			// A whole number of waves, each as long as asked for: past the picture's edges where they don't fit.
			const waveLength = Math.max(part.waveLength * frame.short, size * 2);
			const waves = Math.ceil(acrossAt(part.angle, frame).long / waveLength);
			const lay = layOfField(part, frame, waves * waveLength, size * 8);
			const rings = stripsOfField(part, waves, lay.width / size);

			return { name: nameOf("Field", i, all), part, rings, lay, ...outFromMiddle };
		}),
		...guilloche.ribbons.map((part, i, all) => {
			const lay = layOfRibbon(part, frame);
			const rings = stripsOfBand(part, wavesAlong(lay, part.waveLength * lay.width, size * 2));

			return { name: nameOf("Ribbon", i, all), part, rings, lay, ...outFromMiddle };
		}),
		...guilloche.borders.map((part, i, all) => {
			const lay = layOfBorder(part, frame);
			const rings = stripsOfBand(part, wavesAlong(lay, part.waveLength * lay.width, size * 2));

			return { name: nameOf("Border", i, all), part, rings, lay, ...outFromMiddle };
		}),
		...rosettes.filter((_, i) => !guilloche.rosettes[i].isBehind),
	];
	let woven = parts.map((part) => wovenPart(part, options, 1));
	const points = pointCountOf(woven.flat(2));

	if (points > MOST_POINTS) {
		woven = parts.map((part) => wovenPart(part, options, points / MOST_POINTS));
	}

	const making: IMaking = {
		options,
		groupId: inside.id,
		inks: inksOf(options.colors, options.colorOffset ?? 0),
	};
	const cleared = outsideShapes(guilloche.borders, options, frame, inside.id);
	const underBorders = behind.length + guilloche.fields.length + guilloche.ribbons.length;
	const shapes = parts.flatMap((part, i) => [
		// What a border clears round it comes just before the first of them, over all that's under it.
		...(i === underBorders ? cleared : []),
		...partShapes(part, woven[i], making),
	]);
	const edge = rectShape(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY, {
		name: "Edge",
		groupId: inside.id,
		fill: null,
		stroke: { ...NO_STROKE },
	} as Partial<TShape>);
	const lights = guilloche.shines
		.filter(({ strength }) => strength > 0)
		.map((one) => shineShape(one, options, group.id));

	return {
		shapes: [backdropOf(options, group.id), edge, ...shapes, ...lights],
		groups: [group, inside],
	};
};
