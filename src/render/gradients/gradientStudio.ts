import type { TGaze } from "#/doc/gradients/gradientGaze";
import {
	GRADIENT_SHAPES,
	type TGradient,
	type TGradientShape,
} from "#/doc/gradients/gradientSchema";
import { trailOf } from "#/doc/gradients/gradientTrails";
import { keepOnHotReload } from "#/lib/hot";

import { createGradientEngine, type TGradientEngine } from "./engine";
import { bringPatternMaps } from "./patternMaps";

/** How many small pictures are drawn in a frame, of shapes this card has drawn before. */
const MOST_A_FRAME = 3;

/** How long the card is left to everything else between two shapes it's shown ahead, in ms. */
const BETWEEN_SHAPES = 50;

/** What it's drawn at to have a shape known: the smaller the better. */
const AHEAD = { width: 16, height: 10, looks: 2 };

interface IWaiting {
	gradient: TGradient;
	/** Says whether it's done with, drawn or not: false while its shader is still being made. */
	draw: () => boolean;
}

const studio = keepOnHotReload("gradientStudio", () => ({
	engine: null as TGradientEngine | null,
	waiting: [] as IWaiting[],
	isBusy: false,
	/** The shapes it has drawn: a card takes far longer over the first picture of each. */
	known: new Set<TGradientShape>(),
}));

/** The one engine that draws what isn't live: small pictures of gradients, and files. */
export const gradientStudio = () => {
	if (!studio.engine || studio.engine.isLost()) {
		studio.engine = createGradientEngine(document.createElement("canvas"));
		studio.known.clear();
	}

	return studio.engine;
};

const work = () => {
	let left = studio.engine?.isWithoutCard ? 1 : MOST_A_FRAME;

	while (left > 0 && studio.waiting.length > 0) {
		const [one] = studio.waiting;
		const { shape } = one.gradient;
		const isDone = one.draw();
		const others = studio.waiting.filter((other) => other !== one);
		// While its shader is being made, the others go first: the page waits for none of them.
		studio.waiting = isDone ? others : [...others, one];
		// The live picture never waits for more than one whose shape is new.
		left = isDone && studio.known.has(shape) ? left - 1 : 0;

		if (isDone) {
			studio.known.add(shape);
		}
	}

	studio.isBusy = studio.waiting.length > 0;

	if (studio.isBusy) {
		requestAnimationFrame(work);
	}
};

/**
 * Has the card draw every shape once while nothing else goes on, so their pictures are there at once.
 * Hands back what calls it off.
 */
export const drawShapesAhead = (gradient: TGradient) => {
	const plain = { ...gradient, bends: [], effects: [], ribbons: [], others: [] };
	let wait = 0;
	const goOn = () => {
		const shape = GRADIENT_SHAPES.find((one) => !studio.known.has(one));
		const engine = shape && gradientStudio();

		// Without a card, making the shaders takes the same processors as everything else.
		if (!engine || engine.isWithoutCard) {
			return;
		}

		if (!studio.isBusy && engine.draw({ ...plain, shape }, AHEAD)) {
			studio.known.add(shape);
		}

		wait = window.setTimeout(goOn, BETWEEN_SHAPES);
	};
	goOn();

	return () => window.clearTimeout(wait);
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
		const { width, height } = canvas;
		const engine = gradientStudio();
		const isDrawn = engine?.draw(gradient, {
			width,
			height,
			looks: trailOf(gradient) > 0 ? 24 : gradient.bends.length > 0 ? 6 : 3,
			...seen,
		});

		if (engine && isDrawn) {
			canvas.getContext("2d")?.drawImage(engine.canvas, 0, 0);
			onDrawn?.();
		}

		return isDrawn || !engine || engine.isLost();
	};
	const waiting: IWaiting = { gradient, draw };
	let isOff = false;
	const wait = () => {
		if (isOff) {
			return;
		}

		studio.waiting.push(waiting);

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
		studio.waiting = studio.waiting.filter((one) => one !== waiting);
	};
};
