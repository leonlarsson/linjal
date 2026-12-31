import type { TGaze } from "#/doc/gradients/gradientGaze";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { trailOf } from "#/doc/gradients/gradientTrails";
import { keepOnHotReload } from "#/lib/hot";

import { createGradientEngine, type TGradientEngine } from "./engine";
import { bringPatternMaps } from "./patternMaps";

const studio = keepOnHotReload("gradientStudio", () => ({
	engine: null as TGradientEngine | null,
	waiting: [] as (() => void)[],
	isBusy: false,
}));

/** The one engine that draws what isn't live: small pictures of gradients, and files. */
export const gradientStudio = () => {
	if (!studio.engine || studio.engine.isLost()) {
		studio.engine = createGradientEngine(document.createElement("canvas"));
	}

	return studio.engine;
};

const work = () => {
	const next = studio.waiting.shift();
	studio.isBusy = next !== undefined;

	if (next) {
		next();
		// One a frame, so the live picture never waits for more than one of them.
		requestAnimationFrame(work);
	}
};

interface ISmallDrawing {
	/** Where one with depth is looked at from. */
	gaze?: TGaze;
	time?: number;
	swells?: number[];
	onDrawn?: () => void;
}

/** Draws a small picture of a gradient on a canvas when there's time; hands back what calls it off. */
export const drawSmall = (
	canvas: HTMLCanvasElement,
	gradient: TGradient,
	{ onDrawn, ...seen }: ISmallDrawing = {},
) => {
	const draw = () => {
		const context = canvas.getContext("2d");
		const { width, height } = canvas;

		const engine = gradientStudio();
		const isDrawn = engine?.draw(gradient, {
			width,
			height,
			looks: trailOf(gradient) > 0 ? 24 : gradient.bends.length > 0 ? 6 : 3,
			...seen,
		});

		if (engine && isDrawn) {
			context?.drawImage(engine.canvas, 0, 0);
			onDrawn?.();
		} else if (engine && !engine.isLost()) {
			// Its shader is still being made: the page waits for none of them.
			studio.waiting.push(draw);
		}
	};
	let isOff = false;
	const wait = () => {
		if (isOff) {
			return;
		}

		studio.waiting.push(draw);

		if (!studio.isBusy) {
			studio.isBusy = true;
			requestAnimationFrame(work);
		}
	};

	const coming = bringPatternMaps(gradient, canvas);

	if (coming) {
		void coming.then(wait);
	} else {
		wait();
	}

	return () => {
		isOff = true;
		studio.waiting = studio.waiting.filter((one) => one !== draw);
	};
};
