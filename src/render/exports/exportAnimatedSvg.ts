import { type TDoc } from "#/doc/schema";

import { breathe } from "./breathe";
import { type IFrameMaker } from "./exportFrames";
import { LOOKING_SHARE } from "./exportVideo";
import { type IExportOptions } from "./formats";
import { frameCountOf, type ISpan, secondsOf } from "./spans";

/** What's drawn is followed from moment to moment and written as motion (`doc/motionSvg`). */
export const exportAnimatedSvg = async (
	doc: TDoc,
	span: ISpan,
	{ framesPerSecond, onProgress, signal }: IExportOptions,
	frames: IFrameMaker,
) => {
	const { momentsOf, startMotionSvg } = await import("#/doc/motionSvg");
	const count = frameCountOf(doc, framesPerSecond, { ...span, playback: "loop" });
	const moments = momentsOf(doc, span.start, span.end, count, span.playback === "once");
	const svg = startMotionSvg(secondsOf(span), { title: doc.name, playback: span.playback });
	await frames.each(
		"list",
		moments.length,
		(at) => ({ time: moments[at].time }),
		(list, at) => {
			svg.add(list, moments[at]);
			onProgress?.(((at + 1) / moments.length) * LOOKING_SHARE);
		},
	);
	frames.close();
	const writing = svg.write();
	let step = writing.next();

	while (!step.done) {
		onProgress?.(LOOKING_SHARE + step.value * (1 - LOOKING_SHARE));
		await breathe(signal);
		step = writing.next();
	}

	return new Blob([step.value], { type: "image/svg+xml" });
};
