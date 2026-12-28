import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { type TDoc } from "#/doc/schema";

import { renderToCanvas } from "../canvas/drawCanvas";

import { framesFor, shareOfFrame, type TPlayback } from "./exportLoops";

/** A stretch of the loop, in seconds. */
export interface ISpan {
	start: number;
	end: number;
	/** What the file does at the end of it; it loops if left out. */
	playback?: TPlayback;
}

/** How long a span plays, in seconds. */
export const secondsOf = ({ start, end, playback }: ISpan) =>
	(end - start) * (playback === "backAndForth" ? 2 : 1);

/** A span kept inside the loop and never shorter than a hundredth of a second; the whole loop without one. */
export const spanOf = (doc: TDoc, span?: ISpan): ISpan => {
	const { duration } = doc.animation;

	if (!span) {
		return { start: 0, end: duration };
	}

	const start = Math.min(Math.max(span.start, 0), Math.max(duration - 0.01, 0));
	const end = Math.min(Math.max(span.end, start + 0.01), duration);

	return { start, end, playback: span.playback };
};

/** How many frames one loop has, or a part of it. */
export const frameCountOf = (
	doc: TDoc,
	framesPerSecond = doc.animation.framesPerSecond,
	span = spanOf(doc),
) => framesFor(Math.max(Math.round((span.end - span.start) * framesPerSecond), 1), span.playback);

/** Frames are spread evenly over the span, so a whole loop closes on itself whatever the rate. */
export const timeOfFrame = (span: ISpan, frame: number, count: number) =>
	span.start + shareOfFrame(frame, count, span.playback) * (span.end - span.start);

/** The longest side, in px, of the pictures compared to see whether a loop closes. */
const SEAM_SIZE = 160;

/** How much a picture changes, as a share of all it could, before it reads as a jump. */
const LEAST_JUMP = 0.0007;

/**
 * Whether what's drawn at a span's end is what's drawn at its start.
 * So that it can repeat with no jump.
 */
export const closesOnItself = (doc: TDoc, span: ISpan) => {
	if (span.playback === "backAndForth") {
		return true;
	}

	const scale = Math.min(SEAM_SIZE / Math.max(doc.width, doc.height), 1);
	const [first, last] = [span.start, span.end].map((time) => {
		const canvas = renderToCanvas(buildDisplayList(doc, time), scale);

		return canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data;
	});

	if (!first || !last) {
		return true;
	}

	let change = 0;

	for (let i = 0; i < first.length; i += 4) {
		const most = Math.max(
			...[0, 1, 2, 3].map((channel) => Math.abs(first[i + channel] - last[i + channel])),
		);
		change += (most / 255) ** 2;
	}

	return change / (first.length / 4) < LEAST_JUMP;
};
