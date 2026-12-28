import { create } from "zustand";

import { localBoundsOf } from "#/doc/display/reach";
import { invert, type TVec } from "#/lib/math";

import { editor } from "../store/store";

import { newPicture, pictureInHand } from "./pictures";
import { pixelUnder, placeOf } from "./stroke";

/** The pixel under the pointer, counted from the picture's top left corner, which is 0, 0. */
export const usePixelPointer = create<{ spot: readonly [number, number] | null }>()(() => ({
	spot: null,
}));

/** Says which pixel the pointer is on; off the picture it's on none. */
export const pointAtPixel = (at: TVec | null) => {
	const { spot } = usePixelPointer.getState();
	const next = at && spotAt(at);

	if (next?.[0] !== spot?.[0] || next?.[1] !== spot?.[1]) {
		usePixelPointer.setState({ spot: next });
	}
};

const spotAt = (at: TVec) => {
	const state = editor();
	const shape = pictureInHand(state) ?? newPicture(state.doc);
	const [x, y] = pixelUnder(shape, invert(placeOf(shape)), localBoundsOf(shape), at);
	const { width, height } = shape.pixels;

	return x >= 0 && y >= 0 && x < width && y < height ? ([x, y] as const) : null;
};
