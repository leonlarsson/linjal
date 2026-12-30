import { rampOf } from "#/doc/gradients/gradientRamp";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { newDoc } from "#/doc/makers";

import { breathe } from "../exports/breathe";
import { canvasToBlob, fitsInCanvas } from "../exports/canvasLimits";
import type { IFrameMaker } from "../exports/exportFrames";
import { exportGif } from "../exports/exportGif";
import { exportVideo } from "../exports/exportVideo";
import {
	type IExportMade,
	type IExportWork,
	makeFromList,
	type TExportThing,
} from "../exports/exportWork";

import { createGradientEngine } from "./engine";
import { FINISH } from "./finishShader";
import { gradientStudio } from "./gradientStudio";
import { createLattice, LATTICE_SIDE } from "./lattice";
import { type IPlayedGradient, playPage } from "./playPage";
import { shaderOf } from "./shapes";
import { COVER } from "./shapes/common";
import { finishUniformsOf, isGlowing, shapeUniformsOf } from "./uniforms";

/** A graphics card needn't make a picture as large as a canvas can be. */
const MOST_PIXELS = 48_000_000;

/** Whether a gradient can be made at a size. */
export const canMakeGradient = (width: number, height: number) =>
	fitsInCanvas(width, height) && width * height <= MOST_PIXELS && Math.max(width, height) <= 8192;

/** A gradient as a PNG, `scale` times its own size, as it is a share of the way round its loop. */
export const gradientPng = async (gradient: TGradient, scale: number, time = 0) => {
	const engine = gradientStudio();
	const [width, height] = [gradient.width * scale, gradient.height * scale];

	if (!engine?.draw(gradient, { width, height, time, fineness: 1.5, waits: true })) {
		throw new Error("no gradient");
	}

	// What a context drew is gone after this turn, so it's taken over at once.
	const kept = document.createElement("canvas");
	kept.width = engine.canvas.width;
	kept.height = engine.canvas.height;
	kept.getContext("2d")?.drawImage(engine.canvas, 0, 0);

	return canvasToBlob(kept);
};

interface ILoopOptions {
	scale: number;
	onProgress?: (share: number) => void;
	signal?: AbortSignal;
}

/** The loop of a gradient as a film or a GIF, made by what makes a document's. */
export const gradientLoop = async (
	format: "video" | "gif",
	gradient: TGradient,
	{ scale, onProgress, signal }: ILoopOptions,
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
		engine.draw(gradient, {
			width: kept.width,
			height: kept.height,
			time: (time / loopSeconds) % 1,
			waits: true,
		});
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
	const options = {
		format,
		scale,
		time: 0,
		onProgress,
		signal,
		framesPerSecond: format === "gif" ? 20 : 60,
	};
	const span = { start: 0, end: loopSeconds };

	try {
		return await (format === "gif" ? exportGif : exportVideo)(doc, span, options, frames);
	} finally {
		frames.close();
	}
};

/** A gradient as a web page of its own that plays it, with all it takes in the one file. */
export const gradientWebPage = (gradient: TGradient, name: string) => {
	const played: IPlayedGradient = {
		cover: COVER,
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
	const title = name.replace(/[<>&]/g, "");
	const page = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
	html, body { height: 100%; margin: 0; background: ${gradient.colors[0].color.slice(0, 7)}; }
	canvas { display: block; width: 100%; height: 100%; }
</style>
<canvas></canvas>
<script>
const gradient = ${JSON.stringify(played).replace(/</g, "\\u003c")};
const latticeOf = ${createLattice.toString()};
const play = ${playPage.toString()};
play(document.querySelector("canvas"), gradient, latticeOf);
</script>
</html>
`;

	return new Blob([page], { type: "text/html" });
};
