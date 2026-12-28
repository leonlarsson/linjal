import type { IDrawnPixels } from "./drawn";
import { shareOfFrame } from "./layerStack";
import { kindOf } from "./layers";
import type { IStanding } from "./layers/kind";
import type { IPixelBox } from "./paint";
import type { TPixelLayer, TPixels } from "./schema";

/**
 * How little of a picture has to be drawn again when a block in it is turned, moved or built at last: a
 * scene has dozens of layers, and only the box around that block looks different.
 */

/** A picture as it was drawn, and what stood in it then. */
export interface IDrawnBefore<TPicture extends IDrawnPixels> {
	pixels: TPixels;
	frameId: string;
	picture: TPicture;
	standing: ReadonlyMap<string, readonly IStanding[]>;
}

const partsAlike = (one: object, other: object, except: string) => {
	const [mine, others] = [Object.entries(one), new Map(Object.entries(other))];

	return (
		mine.length === others.size &&
		mine.every(([name, value]) => name === except || others.get(name) === value)
	);
};

/** What stands on each layer that things stand on, as it's drawn just now. */
export const standingIn = (pixels: TPixels, frameId: string) => {
	const time = shareOfFrame(pixels, frameId);

	return new Map(
		pixels.layers.flatMap((layer) => {
			const standing = layer.isHidden
				? undefined
				: kindOf(layer)?.standing?.of(layer, { pixels, frameId, time });

			return standing ? [[layer.id, standing] as const] : [];
		}),
	);
};

const isSameLayer = (layer: TPixelLayer, before: TPixelLayer) => {
	const setting = kindOf(layer)?.standing?.setting;

	return (
		layer === before || (setting !== undefined && partsAlike(layer, before, setting as string))
	);
};

export interface IToRedraw {
	box: IPixelBox;
	/** The lowest layer with something changed on it; none where the light on those below it changed too. */
	from: string | null;
}

/** What a picture differs from an earlier one in; null where that can't be said, or is all of it. */
export const partToRedraw = (
	{ pixels: before, frameId: frameBefore, standing: stood }: Omit<IDrawnBefore<never>, "picture">,
	pixels: TPixels,
	frameId: string,
	standing: IDrawnBefore<never>["standing"],
): IToRedraw | null => {
	if (
		frameId !== frameBefore ||
		!partsAlike(pixels, before, "layers") ||
		pixels.layers.length !== before.layers.length ||
		!pixels.layers.every((layer, i) => isSameLayer(layer, before.layers[i]))
	) {
		return null;
	}

	const { width, height } = pixels;
	const box = { left: width, top: height, right: 0, bottom: 0 };
	const add = ({ left, top, right, bottom }: IPixelBox) => {
		box.left = Math.max(Math.min(box.left, left), 0);
		box.top = Math.max(Math.min(box.top, top), 0);
		box.right = Math.min(Math.max(box.right, right), width);
		box.bottom = Math.min(Math.max(box.bottom, bottom), height);
	};
	let lowest: string | null = null;
	let isLit = false;

	for (const [id, now] of standing) {
		const then = stood.get(id);

		if (then?.length !== now.length || now.some((one, i) => one.id !== then[i].id)) {
			return null;
		}

		now.forEach((one, i) => {
			const last = then[i];

			if (
				one.look !== last.look ||
				one.light !== last.light ||
				!partsAlike(one.box, last.box, "")
			) {
				[last.box, ...last.lit, one.box, ...one.lit].forEach(add);
				lowest ??= id;
				isLit ||= last.lit.length + one.lit.length > 0;
			}
		});
	}

	return {
		box: { ...box, right: Math.max(box.right, box.left), bottom: Math.max(box.bottom, box.top) },
		from: isLit ? null : lowest,
	};
};
