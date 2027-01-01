import type { TGradient, TGradientEffectKind } from "#/doc/gradients/gradientSchema";

import { DOWNPOUR } from "./downpourShader";
import { FOCUS, FOCUS_SMALL } from "./focusShader";
import { PUDDLE } from "./puddleShader";
import { RAIN } from "./rainShader";
import { RAYS, RAYS_SMALL } from "./raysShader";
import { STRAY_LIGHT } from "./strayLightShader";

interface IOver {
	/** What it draws over the whole picture. */
	whole: string;
	/** What it needs drawn before that and small, since it's smooth and takes many looks. */
	small?: string;
}

/**
 * The effects that have a go of their own between the shape and the finish, in the order they're drawn.
 * Each makes a picture of light of the one before it, so all that comes after lies over it too.
 */
export const OVERS = {
	rays: { whole: RAYS, small: RAYS_SMALL },
	puddle: { whole: PUDDLE },
	focus: { whole: FOCUS, small: FOCUS_SMALL },
	downpour: { whole: DOWNPOUR },
	rain: { whole: RAIN },
	strayLight: { whole: STRAY_LIGHT },
} satisfies Partial<Record<TGradientEffectKind, IOver>>;

export type TOver = keyof typeof OVERS;

export const OVER_KINDS = Object.keys(OVERS) as TOver[];

export const overOf = (kind: TOver): IOver => OVERS[kind];

/** Those there are on a gradient. */
export const oversOf = ({ effects }: Pick<TGradient, "effects">) =>
	OVER_KINDS.filter((over) => effects.some(({ kind, amount }) => kind === over && amount > 0));

/** How large the small picture some of them need is, whatever the picture's size. */
export const smallSizeOf = (width: number, height: number): [wide: number, high: number] => {
	const by = Math.min(640 / Math.max(width, height), 1);

	return [Math.max(Math.round(width * by), 2), Math.max(Math.round(height * by), 2)];
};
