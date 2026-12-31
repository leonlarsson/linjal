import { bendSteps, rewound } from "#/doc/gradients/gradientBends";
import { rampOf } from "#/doc/gradients/gradientRamp";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { newDoc } from "#/doc/makers";
import type { ISize } from "#/lib/size";

import { breathe } from "../exports/breathe";
import { canvasToBlob, largestInCanvas } from "../exports/canvasLimits";
import type { IFrameMaker } from "../exports/exportFrames";
import { exportGif } from "../exports/exportGif";
import { exportVideo } from "../exports/exportVideo";
import {
	type IExportMade,
	type IExportWork,
	makeFromList,
	type TExportThing,
} from "../exports/exportWork";
import type { TVideoQuality } from "../exports/formats";

import { BEND } from "./bendShader";
import { createGradientEngine } from "./engine";
import { FINISH } from "./finishShader";
import { gradientStudio } from "./gradientStudio";
import { createLattice, LATTICE_SIDE } from "./lattice";
import { type IPlayedGradient, playPage } from "./playPage";
import { shaderOf } from "./shapes";
import { COVER } from "./shapes/common";
import { finishUniformsOf, isGlowing, shapeUniformsOf } from "./uniforms";

/** The most pixels a browser draws in WebGL, which is 8K: 7680 × 4320. */
const MOST_PIXELS = 7680 * 4320;
const MOST_SIDE = 8192;

/** How many looks at it a file is averaged from, so its edges are smooth: a still one, and each frame of a film. */
const PICTURE_LOOKS = 12;
const FRAME_LOOKS = 5;

/** How many times its own size a gradient can be made in, at the most. */
export const largestGradient = ({ width, height }: ISize) => {
	const most = Math.min(
		MOST_SIDE / Math.max(width, height),
		Math.sqrt(MOST_PIXELS / (width * height)),
		largestInCanvas(width, height),
	);
	const pixels = Math.round(width * most) * Math.round(height * most);

	// Rounded to whole pixels it can come out a row too large.
	return pixels > MOST_PIXELS ? most * (1 - 1 / (Math.min(width, height) * most)) : most;
};

/** A gradient as a PNG, `scale` times its own size, as it is a share of the way round its loop. */
export const gradientPng = async (gradient: TGradient, scale: number, time = 0) => {
	const [width, height] = [gradient.width, gradient.height].map((side) =>
		Math.max(Math.round(side * scale), 1),
	);
	const kept = document.createElement("canvas");
	kept.width = width;
	kept.height = height;

	// A card that gives up on the finest gets another go, with less to do.
	for (const looks of [PICTURE_LOOKS, 1]) {
		const engine = gradientStudio();

		if (engine?.draw(gradient, { width, height, time, looks, waits: true })) {
			// What a context drew is gone after this turn, so it's taken over at once.
			kept.getContext("2d", { alpha: false })?.drawImage(engine.canvas, 0, 0);

			if (!engine.isLost()) {
				return canvasToBlob(kept);
			}
		}
	}

	throw new Error("no gradient");
};

interface ILoopOptions {
	scale: number;
	quality?: TVideoQuality;
	framesPerSecond: number;
	loops?: number;
	onProgress?: (share: number) => void;
	signal?: AbortSignal;
}

/** The loop of a gradient as a film or a GIF, made by what makes a document's. */
export const gradientLoop = async (
	format: "video" | "gif",
	gradient: TGradient,
	{ signal, ...wanted }: ILoopOptions,
) => {
	const engine = createGradientEngine(document.createElement("canvas"));

	if (!engine) {
		throw new Error("no gradient");
	}

	const { width, height, loopSeconds } = gradient;
	const doc = newDoc({ name: "Gradient", width, height });
	const kept = document.createElement("canvas");
	const drawn = (time: number, by: number) => {
		kept.width = Math.max(Math.round(width * by), 1);
		kept.height = Math.max(Math.round(height * by), 1);
		const isDrawn = engine.draw(gradient, {
			width: kept.width,
			height: kept.height,
			time: (time / loopSeconds) % 1,
			looks: FRAME_LOOKS,
			waits: true,
		});

		// The graphics card can be taken away halfway: better no film than a black one.
		if (!isDrawn) {
			throw new Error("no gradient");
		}

		const context = kept.getContext("2d", { willReadFrequently: format === "gif" });
		context?.drawImage(engine.canvas, 0, 0);

		return { context, canvas: kept };
	};
	const pixelsOf = (time: number, by: number) => {
		const { context, canvas } = drawn(time, by);
		const pixels = context?.getImageData(0, 0, canvas.width, canvas.height);

		if (!pixels) {
			throw new Error("no canvas");
		}

		return pixels;
	};
	const make = (thing: TExportThing, work: IExportWork[TExportThing]) => {
		if (thing === "gifFrame") {
			const asked = work as IExportWork["gifFrame"];
			const pixels = asked.pixels ?? pixelsOf(asked.time, asked.scale);

			return makeFromList(
				() => {
					throw new Error("a gradient has no list");
				},
				"gifFrame",
				{ ...asked, pixels },
			);
		}

		const { time, scale: by } = work as IExportWork["picture"];

		return thing === "pixels" ? pixelsOf(time, by) : drawn(time, by).canvas;
	};
	const frames: IFrameMaker = {
		each: async (thing, count, workAt, use) => {
			for (let at = 0; at < count; at++) {
				await use(make(thing, workAt(at)) as IExportMade[typeof thing], at);
				await breathe(signal);
			}
		},
		close: () => engine.close(),
	};
	const options = { format, time: 0, signal, ...wanted };
	const span = { start: 0, end: loopSeconds };

	try {
		return await (format === "gif" ? exportGif : exportVideo)(doc, span, options, frames);
	} finally {
		frames.close();
	}
};

/** How far a visitor's cursor stirs a gradient on a web page, in the picture's own units. */
const VISITOR_REACH = 0.36;

export interface IWebOptions {
	/** Whether the cursor of whoever looks at it stirs it. */
	isStirred: boolean;
}

/** A gradient as a canvas and a script that plays it there, to paste into any page. */
export const gradientCode = (gradient: TGradient, { isStirred }: IWebOptions) => {
	const played: IPlayedGradient = {
		cover: COVER,
		bend: BEND,
		rewind: gradient.rewind,
		stirReach: isStirred ? VISITOR_REACH : 0,
		steps: Array.from(bendSteps(gradient.bends), (value) => Math.round(value * 1e5) / 1e5),
		shape: shaderOf(gradient.shape),
		finish: FINISH,
		ramp: Array.from(rampOf(gradient), (value) => Math.round(value * 1e5) / 1e5),
		side: LATTICE_SIDE,
		seed: gradient.seed,
		sway: gradient.sway,
		loopSeconds: gradient.loopSeconds,
		shapeUniforms: shapeUniformsOf(gradient),
		finishUniforms: finishUniformsOf(gradient),
		glows: isGlowing(gradient),
	};

	return `<canvas style="display: block; width: 100%; height: 100%"></canvas>
<script>
(() => {
const gradient = ${JSON.stringify(played).replace(/</g, "\\u003c")};
const latticeOf = ${createLattice.toString()};
const rewoundOf = ${rewound.toString()};
const play = ${playPage.toString()};
play(document.currentScript.previousElementSibling, gradient, latticeOf, rewoundOf);
})();
</script>`;
};

/** A gradient as a web page of its own that plays it, with all it takes in the one file. */
export const gradientWebPage = (gradient: TGradient, name: string, options: IWebOptions) => {
	const page = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name.replace(/[<>&]/g, "")}</title>
<style>
	html, body { height: 100%; margin: 0; background: ${gradient.colors[0].color.slice(0, 7)}; }
</style>
${gradientCode(gradient, options)}
</html>
`;

	return new Blob([page], { type: "text/html" });
};
