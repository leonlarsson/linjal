import { useMemo, useState } from "react";

import { clipTimesOf } from "#/doc/animation/clips";
import { atOwnSpeed } from "#/doc/animation/retime";
import { pixelSizeIn } from "#/doc/pixels/picture/shape";
import type { TDoc } from "#/doc/schema";
import { fitsInCanvas } from "#/render/exports/canvasLimits";
import { startingFormatOf, type TWantedExport } from "#/render/exports/exportFormat";
import {
	type IWantedPart,
	loopsFor,
	partOf,
	type TPlayback,
	type TWantedLoops,
} from "#/render/exports/exportLoops";
import { sheetLayoutOf } from "#/render/exports/exportSpriteSheet";
import {
	defaultFrameRateOf,
	EXPORT_FORMATS,
	exportFormatsOf,
	frameRatesOf,
	type TExportFormat,
	type TVideoQuality,
} from "#/render/exports/formats";
import { startingPrintSettings } from "#/render/exports/printSettings";
import { lengthOf, startingSizeOf } from "#/render/exports/realSize";
import { closesOnItself, frameCountOf, secondsOf, spanOf } from "#/render/exports/spans";

import { isSoon, SCALES } from "./exportWords";
import { useCanExportVideo } from "./useCanExportVideo";

/** The scales offered: a pixel picture's own ones first, so many px of the file for each pixel. */
const scalesOf = (pixelSize: number | null) =>
	[
		...(pixelSize === null
			? []
			: [1, 2, 4, 8].map((times) => ({
					value: String(times / pixelSize),
					label: times === 1 ? "1 px a pixel" : `${times} px a pixel`,
				}))),
		...SCALES.map((value) => ({ value: value as string, label: `${value}×` })),
	].filter(({ value }, i, all) => all.findIndex((one) => one.value === value) === i);

/** What's picked in the export dialog, and what comes of it: the frames, the size, how it loops. */
export const useExportChoices = (whole: TDoc, playhead: number, wants?: TWantedExport) => {
	const documentRate = whole.animation.framesPerSecond;
	const lastFrame = Math.max(Math.round(whole.animation.duration * documentRate) - 1, 0);
	// The frame a still export shows: the playhead's until another is picked here.
	const [frame, setFrame] = useState(() =>
		Math.min(Math.round(playhead * documentRate), lastFrame),
	);
	const time = frame / documentRate;
	const [formatId, setFormatId] = useState<TExportFormat>(() => startingFormatOf(whole, wants));
	const pixelSize = useMemo(() => pixelSizeIn(whole), [whole]);
	const [scaleText, setScaleText] = useState(whole.width <= 128 ? "8" : "1");
	// The rate picked for each format; a format not picked for yet starts on its own best.
	const [pickedRates, setPickedRates] = useState<Partial<Record<TExportFormat, number>>>({});
	const [quality, setQuality] = useState<TVideoQuality>("veryHigh");
	const [speedText, setSpeedText] = useState("1");
	// The part of the loop an animated export holds, in the document's own seconds.
	const { duration } = whole.animation;
	const [wantedPart, setWantedPart] = useState<IWantedPart>({
		start: 0,
		end: duration,
		last: "end",
	});
	const [pickedPlayback, setPickedPlayback] = useState<TPlayback>();
	const [wantedLoops, setWantedLoops] = useState<TWantedLoops>({ loops: 1 });
	const [print, setPrint] = useState(() => startingPrintSettings(whole));
	const canMakeVideo = useCanExportVideo();
	// How large a PNG or an SVG says it is: as many px as it has, until a unit is picked.
	const [realSize, setRealSize] = useState(() => startingSizeOf(whole));
	const formats = useMemo(() => exportFormatsOf(whole), [whole]);
	const format = EXPORT_FORMATS.find((candidate) => candidate.id === formatId) ?? EXPORT_FORMATS[0];
	// An animation that doesn't end where it starts wasn't made to loop: it plays once.
	const closes = useMemo(
		() => !format.isAnimated || closesOnItself(whole, spanOf(whole)),
		[whole, format.isAnimated],
	);
	const { start, end } = partOf(wantedPart, duration);
	const clips = useMemo(() => clipTimesOf(whole), [whole]);
	const clipShown =
		clips.find((one) => isSoon(one.start, start) && isSoon(one.end, end))?.id ??
		(start === 0 && end === duration ? "whole" : "part");
	const partCloses = useMemo(
		() => closes || closesOnItself(whole, spanOf(whole, { start, end })),
		[closes, whole, start, end],
	);
	const playback = pickedPlayback ?? (partCloses ? "loop" : "once");
	const range = { start, end, playback };
	const { unit, inches, dotsPerInch } = realSize;
	// A PNG for a real size has as many pixels as that takes, instead of so many to each px drawn.
	const isRealPng = formatId === "png" && unit !== "px";
	const scale = isRealPng
		? Math.max(Math.round(inches * dotsPerInch), 1) / whole.width
		: Number.parseFloat(scaleText);
	const speed = Number.parseFloat(speedText);
	const played = speed * (whole.animation.speed ?? 1);
	// Kept from one drawing of this form to the next.
	// The preview starts over whenever its document is another one.
	const retimed = useMemo(() => atOwnSpeed(whole, speed), [whole, speed]);
	const doc = format.isAnimated ? retimed : whole;
	const rates = frameRatesOf(format.id, doc);
	const rate = pickedRates[format.id] ?? defaultFrameRateOf(format.id, doc);
	const [from, to] = [range.start / played, range.end / played];
	const span = useMemo(
		() => spanOf(doc, { start: from, end: to, playback }),
		[doc, from, to, playback],
	);
	const frameCount = frameCountOf(doc, rate, span);
	const loopSeconds = secondsOf(span);
	const playsOnce = playback === "once";
	const loops = format.canRepeat && !playsOnce ? loopsFor(wantedLoops, loopSeconds) : 1;
	// A GIF and an animated SVG start over by themselves, however few loops they hold.
	const repeatsByItself = format.id === "gif" || format.id === "animatedSvg";
	const repeats = !playsOnce && (loops > 1 || repeatsByItself);
	const jumps = useMemo(() => repeats && !closesOnItself(doc, span), [doc, repeats, span]);
	const isUnavailable = format.id === "video" && !canMakeVideo;
	const width = Math.max(Math.round(doc.width * scale), 1);
	const height = Math.max(Math.round(doc.height * scale), 1);
	const sheet = sheetLayoutOf(doc, span);
	const realWidth = unit === "px" ? undefined : { unit, length: lengthOf(realSize) };
	const realHeight = Math.round(((lengthOf(realSize) * doc.height) / doc.width) * 100) / 100;
	const isTooLarge =
		format.hasScale &&
		!(format.id === "spriteSheet"
			? fitsInCanvas(width * sheet.columns, height * sheet.rows)
			: fitsInCanvas(width, height));

	return {
		whole,
		doc,
		format,
		formats,
		setFormatId,
		isPrint: format.id === "pdf",
		isUnavailable,
		isTooLarge,
		frame,
		lastFrame,
		time,
		setFrame,
		scale,
		scales: scalesOf(pixelSize),
		scaleText,
		setScaleText,
		width,
		height,
		sheet,
		realSize,
		setRealSize,
		realWidth,
		realHeight,
		isRealPng,
		print,
		setPrint,
		rate,
		rates,
		setRate: (value: number) => setPickedRates({ ...pickedRates, [format.id]: value }),
		quality,
		setQuality,
		speed,
		speedText,
		setSpeedText,
		clips,
		clipShown,
		duration,
		range,
		span,
		frameCount,
		wantedPart,
		setWantedPart,
		closes,
		playback,
		pickedPlayback,
		setPickedPlayback,
		playsOnce,
		repeatsByItself,
		jumps,
		loops,
		loopSeconds,
		wantedLoops,
		setWantedLoops,
	};
};

export type TExportChoices = ReturnType<typeof useExportChoices>;
