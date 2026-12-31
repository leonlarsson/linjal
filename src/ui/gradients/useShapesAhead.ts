import { useEffect } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { drawShapesAhead } from "#/render/gradients/gradientStudio";
import { isSmallDevice } from "#/render/workers/smallDevice";

import { atRest } from "../shell/atRest";

/** How long a gradient rests before the card is given anything else to do, in ms. */
const AHEAD_AFTER = 1500;

/** Has the small pictures of all shapes come at once, made ready while a gradient is looked at. */
export const useShapesAhead = (gradient: TGradient, isStill: boolean) => {
	useEffect(() => {
		if (!isStill || isSmallDevice()) {
			return;
		}

		let stop = () => {};
		const drop = atRest(() => {
			stop = drawShapesAhead(gradient);
		}, AHEAD_AFTER);

		return () => {
			drop();
			stop();
		};
	}, [gradient, isStill]);
};
