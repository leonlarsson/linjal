import { lightnessOf, shade } from "#/lib/color";
import { clamp, dot, lerp, type TVec } from "#/lib/math";

import { type ILay, type TWeave } from "./weaveParts";

const madeShades = new Map<string, string>();

const shadeOf = (color: string, amount: number) => {
	const key = `${color}${amount.toFixed(4)}`;
	const known = madeShades.get(key);

	if (known) {
		return known;
	}

	if (madeShades.size > 6000) {
		madeShades.clear();
	}

	const made = shade(color, amount);
	madeShades.set(key, made);

	return made;
};

export const deepened = (color: string, amount: number) =>
	amount <= 0 ? color : shadeOf(color, -amount * (0.1 + 0.36 * lightnessOf(color)));

/** The tone of a strand where it's under others, seen between them: deeper than where it dips to go there. */
export const UNDER_TONE = -0.7;

/** The color a strand has at a tone: 0 as deep as where it goes under, 1 its own, above that lighter. */
export const colorAt = (color: string, tone: number, depth: number) =>
	tone > 1 ? shadeOf(color, (tone - 1) * 0.3) : deepened(color, depth * (1 - tone));

const LIGHT_WAY: TVec = [0.6, 0.8];

export interface IShade {
	start: number;
	end: number;
	widthShare: number;
	/** How far to the side of the middle, as a share of the width. */
	aside: number;
	/** How round its corners are, as a share of the most they can be. */
	corner: number;
	tone: number;
}

export const shadeCountsOf = (weave: TWeave, lay: ILay) => {
	const step = lay.step / lay.desktopPx;

	return {
		darks:
			weave.depth <= 0
				? 1
				: Math.round(clamp(Math.min((weave.depthReach * step) / 2, weave.depth * 26), 2, 16)),
		lights: weave.gloss <= 0 ? 0 : Math.round(clamp(Math.min(step / 6, weave.gloss * 20), 1, 8)),
	};
};

export const shadesOf = (
	weave: TWeave,
	{ darks, lights }: ReturnType<typeof shadeCountsOf>,
	length: number,
	lay: ILay,
): IShade[] => {
	const reach = weave.depthReach * Math.min(length / 2, lay.step * 1.25);
	const roundness = weave.depth > 0 || weave.gloss > 0 ? weave.roundness : 0;
	const [far, side] = [dot(lay.along, LIGHT_WAY) * 0.4, dot(lay.across, LIGHT_WAY) * 0.4];
	const shadeAt = (inset: number, widthShare: number, corner: number, tone: number): IShade => ({
		start: inset * (1 - far),
		end: inset * (1 + far),
		widthShare,
		aside: ((1 - widthShare) / 2) * -side,
		corner,
		tone,
	});
	const shades = Array.from({ length: darks }, (_, k) => {
		const middle = k / darks;

		return shadeAt(
			reach * (1 - Math.sqrt(1 - middle)),
			lerp(1, Math.sqrt(1 - middle ** 2), weave.depth > 0 ? roundness : 0),
			lerp(weave.endRoundness, 1, roundness * Math.min(middle * 2.5, 1)),
			(k + 1) / darks,
		);
	});

	for (let k = 1; k <= lights; k++) {
		const share = k / (lights + 0.5);
		shades.push(
			shadeAt(
				lerp(reach * 0.9, length / 2, 1 - Math.sqrt(1 - share * 0.92)),
				lerp(1, 0.62 * (1 - share) + 0.1, roundness),
				lerp(weave.endRoundness, 1, roundness),
				1 + (k / lights) * weave.gloss,
			),
		);
	}

	return shades;
};
