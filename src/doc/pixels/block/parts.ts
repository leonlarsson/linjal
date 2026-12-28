import { seededRandom } from "../paint/field";

import { drawCrown } from "./parts/drawCrown";
import { drawFir } from "./parts/drawFir";
import { drawFlame } from "./parts/drawFlame";
import { drawFronds } from "./parts/drawFronds";
import { drawPixels } from "./parts/drawPixels";
import { drawPuff } from "./parts/drawPuff";
import { drawRock } from "./parts/drawRock";
import { drawTwigs } from "./parts/drawTwigs";
import { partPenOf, type TDrawsPart, type TPartPen } from "./parts/partPen";
import { drawBall, drawBar, drawBox, drawOutline, drawRing, drawTube } from "./parts/solids";
import { type IPen, oneOf, SHEET_X, SHEET_Y, thrown } from "./pen";
import type { IBlockLook, IBlockRecipe, IHeldBlock, TPart, TSets } from "./recipe";
import type { TValues } from "./settings";
import { filledPart, heldOf, holds, inVersion, stirred, type TFilled, valuesOf } from "./settings";

const MOST_INSIDE = 4;

const DRAWS: { [K in Exclude<TPart["part"], "slot" | "block">]: TDrawsPart<K> } = {
	box: drawBox,
	ball: drawBall,
	tube: drawTube,
	bar: drawBar,
	shape: drawOutline,
	ring: drawRing,
	crown: drawCrown,
	fir: drawFir,
	twigs: drawTwigs,
	fronds: drawFronds,
	rock: drawRock,
	puff: drawPuff,
	flame: drawFlame,
	pixels: drawPixels,
};

/** Draws a block inside another: one of its own, or the one that was set in a slot. */
const drawInside = (
	part: TFilled<Extract<TPart, { part: "slot" | "block" }>>,
	{ pen, random, scale, side, place }: TPartPen,
) => {
	const held =
		part.part === "slot"
			? heldOf(pen.values[part.setting])
			: { ...part, block: oneOf(part.block, random), scale: 1, isFlipped: false };
	const inner = held && pen.recipeOf(held.block);

	if (held && inner && pen.depth < MOST_INSIDE) {
		const { seed, version, sets } = held as IHeldBlock;
		const [x, y] = place(part.at);
		drawParts(
			inner,
			{
				...pen,
				random: seed === undefined ? random : seededRandom(stirred(seed)),
				salt: seed ?? pen.salt,
				scale: scale * thrown(part.scale, random, 1) * (held.scale ?? 1),
				x: pen.x + Math.round(x) * side,
				y: pen.y + Math.round(y),
				isFlipped: (side < 0 !== (part.isFlipped === true)) !== (held.isFlipped === true),
				depth: pen.depth + 1,
			},
			{ version, sets, isLit: part.part === "slot" },
		);
	}
};

const drawPart = (part: TFilled<TPart>, pen: IPen, dx: number, dy: number, isOther: boolean) => {
	const on = partPenOf(part, pen, dx, dy, isOther);

	if (part.part === "slot" || part.part === "block") {
		drawInside(part, on);
	} else {
		(DRAWS[part.part] as (part: TFilled<TPart>, on: TPartPen) => void)(part, on);
	}
};

const lightLamps = (
	{ lamp }: IBlockLook,
	{ sheet, x, y, scale, isFlipped }: Omit<IPen, "values">,
	values: TValues,
	random: () => number,
) => {
	for (const { at, reach, when } of [lamp ?? []].flat()) {
		if (holds(when, values)) {
			const [right, up] = at;
			sheet.lamps.push({
				x: SHEET_X + x + Math.round(thrown(right, random) * scale) * (isFlipped ? -1 : 1),
				y: SHEET_Y - y - Math.round(thrown(up, random) * scale),
				reach: thrown(reach, random),
			});
		}
	}
};

/** Draws a recipe's parts with a pen, in a version and with what was set about it. */
export const drawParts = (
	recipe: IBlockRecipe,
	from: Omit<IPen, "values">,
	{ version, sets = {}, isLit }: { version?: string; sets?: TSets; isLit?: boolean } = {},
) => {
	const shown = inVersion(recipe, version);
	const values = valuesOf(shown, sets, from.random, from.salt);
	const pen: IPen = { ...from, values };

	for (const [i, { part: written, isOff, own }] of shown.parts.entries()) {
		const isCounted = typeof written.repeat?.times === "string";
		const part = filledPart(written, values);
		// A part that's left out throws all the same, so the ones after it stay as they were.
		const alone = own ?? (written.throwsAlone ? (written.id ?? `part ${i}`) : undefined);
		const random =
			alone || isCounted ? seededRandom(stirred(from.salt, alone ?? `part ${i}`)) : pen.random;
		const isThere = !isOff && holds(part.when, values);

		if (part.chance !== undefined && random() >= part.chance) {
			continue;
		}

		const times = Math.max(isCounted ? 0 : 1, Math.round(thrown(part.repeat?.times, random, 1)));

		for (let k = 0; k < times; k++) {
			const by = part.repeat?.by;
			const dx = by ? thrown(by[0], random) * k : 0;
			const dy = by ? thrown(by[1], random) * k : 0;
			const seed = Math.floor(random() * 2 ** 31);

			if (!isThere) {
				continue;
			}

			drawPart(part, { ...pen, random: seededRandom(seed), salt: seed }, dx, dy, false);

			if (part.isMirrored) {
				drawPart(part, { ...pen, random: seededRandom(seed), salt: seed }, dx, dy, true);
			}
		}
	}

	if (isLit) {
		lightLamps(shown.recipe, from, values, from.random);
	}
};
