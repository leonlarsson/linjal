import { useEffect, useMemo, useRef, useState } from "react";

import { clipTimesOf } from "#/doc/animation/clips";
import { retimeDoc } from "#/doc/animation/retime";
import { buildDisplayList } from "#/doc/display/buildDisplayList";
import { hasFinish } from "#/doc/finishes/finishSettings";
import { pixelSizeIn } from "#/doc/pixels/shape";
import { type TDoc } from "#/doc/schema";
import { notify } from "#/editor/asking/toasts";
import { useEditor } from "#/editor/store/store";
import { prefersCalm } from "#/lib/calm";
import { downloadBlob, fileNameOf } from "#/lib/download";
import { sizeInWords } from "#/lib/size";
import { renderToCanvas } from "#/render/canvas/drawCanvas";
import {
	canExportVideo,
	closesOnItself,
	defaultFrameRateOf,
	EXPORT_FORMATS,
	exportDoc,
	fileExtensionOf,
	fitsInCanvas,
	frameCountOf,
	frameRatesOf,
	type ISpan,
	secondsOf,
	sheetLayoutOf,
	spanOf,
	type TExportFormat,
	type TVideoQuality,
	timeOfFrame,
	VIDEO_QUALITIES,
} from "#/render/exports";
import { copyAsPng } from "#/render/exports/copyPng";
import {
	rememberExportFormat,
	startingFormatOf,
	type TWantedExport,
} from "#/render/exports/exportFormat";
import {
	type IWantedPart,
	loopsFor,
	mostLoopsOf,
	partOf,
	type TPlayback,
	type TWantedLoops,
} from "#/render/exports/exportLoops";
import { printPdf } from "#/render/exports/printPdf";
import { rememberPrintSettings, startingPrintSettings } from "#/render/exports/printSettings";
import { lengthOf, mostDotsPerInchOf, startingSizeOf } from "#/render/exports/realSize";

import {
	Button,
	Dialog,
	Hint,
	IconButton,
	NumbersField,
	SegmentedField,
	SelectField,
	SliderField,
	TabPanel,
	Tabs,
	useDone,
} from "../kit";
import { SupportLink } from "../shell/SupportLink";
import { usePrintKey } from "../shell/usePrintKey";

import { PrintFields } from "./PrintFields";
import { PrintFacts, PrintNotes } from "./PrintNotes";
import { PrintPreview, usePrintable } from "./PrintPreview";
import { RealSizeFields } from "./RealSizeFields";

import styles from "./ExportDialog.module.css";

const SCALES = ["0.5", "1", "2", "3", "4", "8", "16"] as const;

/** A frame rate as it's shown: a GIF's 33⅓ is "33.3". */
const rateLabel = (rate: number) => String(Math.round(rate * 10) / 10);

/** Whether two moments are one: they come from sums of frames' lengths. */
const isSoon = (a: number, b: number) => Math.abs(a - b) < 1e-3;

/** The longest side of the preview, in px. */
const PREVIEW_SIZE = 340;

interface IPreviewProps {
	doc: TDoc;
	/** Plays the loop; else shows the frame at `time`. */
	isAnimated: boolean;
	/** Stays on the frame it's at: while exporting, every frame it drew would slow that down. */
	isHeld: boolean;
	time: number;
	/** How many frames a second the loop plays at. */
	framesPerSecond: number;
	/** The part of the loop that plays, in the document's seconds. */
	span: ISpan;
}

/** What will be exported, small: the frame, or the loop playing. */
const Preview = ({ doc, isAnimated, isHeld, time, framesPerSecond, span }: IPreviewProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const scale = Math.min(PREVIEW_SIZE / doc.width, PREVIEW_SIZE / doc.height);
	const width = Math.max(Math.round(doc.width * scale), 1);
	const height = Math.max(Math.round(doc.height * scale), 1);
	const [isPaused, setPaused] = useState(prefersCalm);
	/** How far into the playing it is, in ms, kept while it's paused. */
	const played = useRef(0);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");

		if (!ctx || isHeld) {
			return;
		}

		const ratio = window.devicePixelRatio || 1;
		const draw = (at: number) => {
			const frame = renderToCanvas(buildDisplayList(doc, at), scale * ratio);
			ctx.clearRect(0, 0, frame.width, frame.height);
			ctx.drawImage(frame, 0, 0);
		};

		if (!isAnimated) {
			draw(time);

			return;
		}

		const started = performance.now() - played.current;
		let request = 0;
		const tick = () => {
			// Frame by frame, as the export will be.
			const count = frameCountOf(doc, framesPerSecond, span);
			// What plays once stops on its last frame for a while, and is then shown again.
			const held = span.playback === "once" ? Math.round(framesPerSecond * HELD_SECONDS) : 0;
			played.current = performance.now() - started;
			const frame = Math.floor((played.current / 1000) * framesPerSecond);
			draw(timeOfFrame(span, Math.min(frame % (count + held), count - 1), count));

			if (!isPaused) {
				request = requestAnimationFrame(tick);
			}
		};
		request = requestAnimationFrame(tick);

		return () => cancelAnimationFrame(request);
	}, [doc, isAnimated, isHeld, isPaused, time, scale, framesPerSecond, span]);
	const ratio = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;

	return (
		<div className={styles.preview} data-see-through={doc.background.isTransparent || undefined}>
			<canvas
				ref={canvas}
				width={Math.round(width * ratio)}
				height={Math.round(height * ratio)}
				style={{ width, height }}
			/>

			{isAnimated && !isHeld && (
				<div className={styles.pause} data-paused={isPaused || undefined}>
					<IconButton
						icon={isPaused ? "play" : "pause"}
						label={isPaused ? "Play" : "Pause"}
						onClick={() => setPaused(!isPaused)}
					/>
				</div>
			)}
		</div>
	);
};

const FRAME_RATE_HINTS: Partial<Record<TExportFormat, string>> = {
	animatedSvg:
		"Most motion is smooth at any frame rate. What has to be redrawn frame by frame uses this one, and is smaller with fewer frames.",
	spriteSheet: "Uses the document's frame rate.",
};

/** What a file does at the end of its part. */
const PLAYBACKS: { value: TPlayback; label: string }[] = [
	{ value: "loop", label: "Loop" },
	{ value: "backAndForth", label: "Back and forth" },
	{ value: "once", label: "Once" },
];

/** What each choice does to a file that plays by itself: a GIF, an animated SVG. */
const PLAYBACK_ABOUT: Record<TPlayback, string> = {
	loop: "Starts over at the end, for as long as it's shown, even when Loops is 1.",
	backAndForth:
		"Plays to the end and back to the start, then starts over. It never jumps, and takes twice as long.",
	once: "Plays through one time and stops on the last frame.",
};

/** The same for the formats that don't decide themselves whether they start over. */
const PLAYBACK_ABOUT_IN: Partial<Record<TExportFormat, Record<TPlayback, string>>> = {
	video: {
		loop: "Plays as many times as Loops says. Then the player or site decides whether it starts over.",
		backAndForth:
			"Plays to the end and back to the start, as many times as Loops says. It never jumps, and takes twice as long.",
		once: "Plays through one time and ends on the last frame. Nearly the same as Loop with 1 loop.",
	},
	spriteSheet: {
		loop: "Leaves out the very last frame, since it's the first one again.",
		backAndForth: "Holds the frames to the end and those of the way back.",
		once: "Holds the very last frame too, for an animation that stops there.",
	},
};

/** How long the preview stays on the last frame of what plays once, in seconds. */
const HELD_SECONDS = 1.2;

/** What the Length field says for each format that moves; a format that can't repeat is greyed. */
const LENGTH_HINTS: Partial<Record<TExportFormat, string>> = {
	gif: "How many times the file holds the loop, or how long it lasts in all, taken to the nearest whole loop. A GIF already repeats by itself, so this is for a site or app that turns it into a video. The file grows with every loop.",
	video:
		"How many times the loop plays, or how long the video lasts in all, taken to the nearest whole loop so its end meets its start.",
	animatedSvg: "An animated SVG already repeats by itself, for as long as it's shown.",
	spriteSheet: "A sprite sheet holds each frame once, and the game engine repeats them.",
};

/** Seconds as they're shown, to a hundredth. */
const shownSeconds = (seconds: number) => Math.round(seconds * 100) / 100;

const SPEEDS = ["0.25", "0.5", "0.75", "1", "1.5", "2", "4"];

interface IExportDocDialogProps {
	doc: TDoc;
	/** Where the playhead is, which a still export starts on. */
	time: number;
	/** What it was asked for as: an animation opens on a format that moves, a print on PDF. */
	wants?: TWantedExport;
	onClose: () => void;
}

/**
 * The export dialog for any document: the editor's (File → Export) and a pattern's on the
 * patterns page (Print… and Export animation…), so both pick the format, frame rate, size, speed,
 * part of the loop and paper the same way.
 */
export const ExportDocDialog = ({
	doc: whole,
	time: playhead,
	wants,
	onClose,
}: IExportDocDialogProps) => {
	const documentRate = whole.animation.framesPerSecond;
	const lastFrame = Math.max(Math.round(whole.animation.duration * documentRate) - 1, 0);
	// The frame a still export shows: the playhead's until another is picked here.
	const [frame, setFrame] = useState(() =>
		Math.min(Math.round(playhead * documentRate), lastFrame),
	);
	const time = frame / documentRate;
	const [formatId, setFormatId] = useState<TExportFormat>(() => startingFormatOf(whole, wants));
	// A pixel picture's real size: a px of the file for each of its pixels.
	const pixelSize = useMemo(() => pixelSizeIn(whole), [whole]);
	const scales = [
		...(pixelSize === null
			? []
			: [1, 2, 4, 8].map((times) => ({
					value: String(times / pixelSize),
					label: times === 1 ? "1 px a pixel" : `${times} px a pixel`,
				}))),
		...SCALES.map((value) => ({ value: value as string, label: `${value}×` })),
	].filter(({ value }, i, all) => all.findIndex((one) => one.value === value) === i);
	const [scaleText, setScaleText] = useState(whole.width <= 128 ? "8" : "1");
	// The rate picked for each format; a format not picked for yet starts on its own best.
	const [pickedRates, setPickedRates] = useState<Partial<Record<TExportFormat, number>>>({});
	const [quality, setQuality] = useState<TVideoQuality>("best");
	// How fast an animated export plays: slower makes the file longer.
	const [speedText, setSpeedText] = useState("1");
	// The part of the loop an animated export holds, in the document's own seconds.
	const { duration } = whole.animation;
	const [wantedPart, setWantedPart] = useState<IWantedPart>({
		start: 0,
		end: duration,
		last: "end",
	});
	const [pickedPlayback, setPickedPlayback] = useState<TPlayback>();
	// How long the file is, as whole loops: a number of them, or a length to come nearest to.
	const [wantedLoops, setWantedLoops] = useState<TWantedLoops>({ loops: 1 });
	const [print, setPrint] = useState(() => startingPrintSettings(whole));
	// How large a PNG or an SVG says it is: as many px as it has, until a unit is picked.
	const [realSize, setRealSize] = useState(() => startingSizeOf(whole));
	const [progress, setProgress] = useState<number | null>(null);
	const settings = useRef<HTMLDivElement>(null);
	const stopper = useRef<AbortController | null>(null);
	// Taken off the page while it exports, it goes no further.
	useEffect(() => () => stopper.current?.abort(), []);
	const { isDone, markDone } = useDone();
	const [isCopying, setIsCopying] = useState(false);
	const format = EXPORT_FORMATS.find((candidate) => candidate.id === formatId) ?? EXPORT_FORMATS[0];
	// An animation that doesn't end where it starts wasn't made to loop: it plays once, unless
	// the part taken of it does loop, or something else is picked.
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
	// Kept from one drawing of this form to the next: the preview starts over whenever its
	// document is another one.
	const retimed = useMemo(() => retimeDoc(whole, 1 / speed), [whole, speed]);
	const doc = format.isAnimated ? retimed : whole;
	const rates = frameRatesOf(format.id, doc);
	const rate = pickedRates[format.id] ?? defaultFrameRateOf(format.id, doc);
	// The same part in the slowed or sped-up loop.
	const [from, to] = [range.start / speed, range.end / speed];
	const span = useMemo(
		() => spanOf(doc, { start: from, end: to, playback }),
		[doc, from, to, playback],
	);
	const frameCount = frameCountOf(doc, rate, span);
	const loopSeconds = secondsOf(span);
	const playsOnce = playback === "once";
	const loops = format.canRepeat && !playsOnce ? loopsFor(wantedLoops, loopSeconds) : 1;
	const mostLoops = mostLoopsOf(loopSeconds);
	// A GIF and an animated SVG start over by themselves, however few loops they hold.
	const repeatsByItself = format.id === "gif" || format.id === "animatedSvg";
	const repeats = !playsOnce && (loops > 1 || repeatsByItself);
	const jumps = useMemo(() => repeats && !closesOnItself(doc, span), [doc, repeats, span]);
	const isPart = range.start > 0 || range.end < duration;
	const isUnavailable = format.id === "video" && !canExportVideo();
	const width = Math.max(Math.round(doc.width * scale), 1);
	const height = Math.max(Math.round(doc.height * scale), 1);
	const sheet = sheetLayoutOf(doc, span);
	const isBusy = progress !== null;
	const isPrint = format.id === "pdf";
	const realWidth = unit === "px" ? undefined : { unit, length: lengthOf(realSize) };
	const realHeight = Math.round(((lengthOf(realSize) * doc.height) / doc.width) * 100) / 100;
	const mostDots = mostDotsPerInchOf(whole, inches);
	const printable = usePrintable(whole, time, isPrint ? print : null);

	const facts: string[] = [];

	if (format.id === "spriteSheet") {
		facts.push(
			`${width * sheet.columns} × ${height * sheet.rows} px`,
			`${sheet.count} frames at ${width} × ${height} px, ${sheet.columns} per row${playsOnce ? ", ends on the last" : ""}`,
		);
	} else if (format.hasScale) {
		facts.push(`${width} × ${height} px`);

		if (isRealPng) {
			facts.push(`${realWidth?.length} × ${realHeight} ${unit} at ${dotsPerInch} dpi`);
		}
	} else if (format.id === "svg" && realWidth) {
		facts.push(`${realWidth.length} × ${realHeight} ${unit}, scales to any size`);
	} else if (!isPrint) {
		facts.push(`${doc.width} × ${doc.height}, scales to any size`);
	}

	if (format.isAnimated && format.id !== "spriteSheet") {
		// An animated SVG moves between its frames, so how many there are says nothing of it.
		const frames =
			format.id === "animatedSvg" ? "" : `${frameCount * loops} frames at ${rateLabel(rate)} fps, `;
		facts.push(
			`${frames}${shownSeconds(loopSeconds * loops)} s${repeatsByItself ? (playsOnce ? ", plays once" : ", repeats forever") : ""}`,
		);
		// A length that no number of whole loops comes to says so, rather than changing without a word.
		const wanted =
			format.canRepeat && !playsOnce && "seconds" in wantedLoops ? wantedLoops.seconds : null;
		const isOff = wanted !== null && Math.abs(wanted - loopSeconds * loops) > 0.05;

		if (loops > 1 || isOff) {
			facts.push(
				`${loops} ${loops === 1 ? "loop" : "loops"} of ${shownSeconds(loopSeconds)} s${isOff ? `, the nearest to ${shownSeconds(wanted)} s` : ""}`,
			);
		}
	}

	const isTooLarge =
		format.hasScale &&
		!(format.id === "spriteSheet"
			? fitsInCanvas(width * sheet.columns, height * sheet.rows)
			: fitsInCanvas(width, height));

	// The buttons under a warning go with it, so before one does, the keyboard is put on the
	// setting it changes.
	const focusPlayback = (value: TPlayback) =>
		settings.current
			?.querySelectorAll<HTMLElement>("[role=group] [aria-pressed]")
			[PLAYBACKS.findIndex((each) => each.value === value)]?.focus({ preventScroll: true });

	/** Makes the file and hands it to `use`; the dialog closes once that's done, unless it failed. */
	const make = async (use: (blob: Blob) => Promise<void> | void) => {
		const controller = new AbortController();
		const { signal } = controller;
		stopper.current = controller;
		setProgress(0);

		try {
			const blob = await exportDoc(whole, {
				format: format.id,
				scale,
				time,
				speed,
				range,
				loops,
				quality,
				print,
				svgWidth: realWidth,
				pixelsPerInch: isRealPng ? dotsPerInch : undefined,
				framesPerSecond: rates.length > 0 ? rate : undefined,
				onProgress: setProgress,
				signal,
			});
			await use(blob);
			rememberExportFormat(whole, format.id);

			if (isPrint) {
				rememberPrintSettings(print);
			}

			onClose();
		} catch {
			if (signal.aborted) {
				setProgress(null);

				return;
			}

			notify(
				"Export failed",
				isPrint ? "Try smaller paper." : "Try a smaller scale or a shorter loop.",
				"error",
			);
		}

		setProgress(null);
	};

	const run = () =>
		make((blob) => {
			const name = `${fileNameOf(doc.name)}${format.id === "spriteSheet" ? "-sheet" : ""}.${fileExtensionOf(format, blob)}`;
			downloadBlob(blob, name);
			notify(`Exported ${name}`, sizeInWords(blob.size), "success");
		});

	usePrintKey(isBusy ? null : () => setFormatId("pdf"));

	const copy = async () => {
		setIsCopying(true);

		if (await copyAsPng(whole, { time, scale })) {
			markDone();
		}

		setIsCopying(false);
	};

	return (
		<Dialog
			open
			wide
			title="Export"
			onOpenChange={(open) => {
				if (open) {
					return;
				}

				// Cancel and Esc stop an export first, and leave its settings to be changed.
				if (isBusy) {
					stopper.current?.abort();
				} else {
					onClose();
				}
			}}
			confirm={{
				label: isBusy
					? `Exporting… ${Math.floor((progress ?? 0) * 100)}%`
					: `Export ${format.noun}`,
				onConfirm: run,
				disabled: isBusy || isUnavailable || (isRealPng && isTooLarge),
				disabledReason: isRealPng && isTooLarge ? "Too many pixels for a browser" : undefined,
				keepOpen: true,
			}}
			aside={<SupportLink isQuiet />}
			alternative={
				isPrint
					? {
							label: "Print…",
							icon: "printer",
							onClick: () => void make(printPdf),
							disabledReason: isBusy
								? "An export is running"
								: navigator.pdfViewerEnabled === false
									? "This browser can't show a PDF. Export it and print the file."
									: undefined,
						}
					: {
							label: "Copy as PNG",
							icon: "copy",
							onClick: () => void copy(),
							disabledReason: isBusy
								? "An export is running"
								: format.isAnimated
									? "Only a still picture can be copied"
									: isRealPng && isTooLarge
										? "Too many pixels for a browser"
										: undefined,
							isDone: isDone(),
							isBusy: isCopying,
						}
			}
		>
			<Tabs
				value={formatId}
				onChange={setFormatId}
				tabs={EXPORT_FORMATS.map((candidate) => ({
					value: candidate.id,
					label: candidate.label,
					disabled: isBusy && candidate.id !== formatId,
					hint: "An export is running",
				}))}
			>
				<TabPanel value={formatId}>
					<div className={styles.layout}>
						{isPrint ? (
							<PrintPreview printable={printable} name="How it lies on the paper" />
						) : (
							<Preview
								doc={doc}
								isAnimated={format.isAnimated}
								isHeld={isBusy}
								time={time}
								framesPerSecond={rate}
								span={span}
							/>
						)}

						<div className={styles.fields}>
							<div ref={settings} className={styles.settings} inert={isBusy}>
								{isPrint ? (
									<PrintFields doc={whole} settings={print} onChange={setPrint} />
								) : (
									<>
										{(format.id === "png" || format.id === "svg") && (
											<RealSizeFields
												size={realSize}
												drawing={whole}
												hasPixels={format.hasScale}
												onChange={setRealSize}
											/>
										)}

										{format.id !== "svg" && !isRealPng && (
											<SelectField
												label="Scale"
												value={scaleText}
												disabled={!format.hasScale}
												options={scales}
												onChange={setScaleText}
												hint={format.hasScale ? undefined : "Vector formats scale to any size."}
											/>
										)}
									</>
								)}

								{!format.isAnimated && (
									<SliderField
										label="Frame"
										value={frame}
										min={0}
										max={lastFrame}
										step={1}
										disabled={lastFrame === 0}
										onChange={(value) => setFrame(Math.round(value))}
									/>
								)}

								{format.isAnimated && (
									<SelectField
										label="Frame rate"
										value={String(rate)}
										disabled={rates.length === 0}
										options={(rates.length > 0 ? rates : [rate]).map((value) => ({
											value: String(value),
											label: `${rateLabel(value)} fps`,
										}))}
										onChange={(value) =>
											setPickedRates({ ...pickedRates, [format.id]: Number.parseFloat(value) })
										}
										hint={FRAME_RATE_HINTS[format.id]}
									/>
								)}

								{format.id === "video" && (
									<SelectField
										label="Quality"
										value={quality}
										options={VIDEO_QUALITIES.map(({ id, label }) => ({ value: id, label }))}
										onChange={setQuality}
										hint="Each step down makes the file about half as large. Fine lines, grain and soft glows lose detail first."
									/>
								)}

								{format.isAnimated && (
									<SelectField
										label="Speed"
										value={speedText}
										options={SPEEDS.map((value) => ({
											value,
											label: value === "1" ? "1× (as made)" : `${value}×`,
										}))}
										onChange={setSpeedText}
										hint="How fast the loop plays in the file. Slower makes it longer; the document isn't changed."
									/>
								)}

								{format.isAnimated && clips.length > 0 && (
									<SelectField
										label="Animation"
										value={clipShown}
										options={[
											...(clipShown === "part"
												? [{ value: "part", label: "A part of its own" }]
												: []),
											{ value: "whole", label: "Whole loop" },
											...clips.map(({ id, name }) => ({ value: id, label: name })),
										]}
										onChange={(id) => {
											const clip = clips.find((one) => one.id === id);
											setWantedPart({
												start: clip?.start ?? 0,
												end: clip?.end ?? duration,
												last: "end",
											});
											// Each was drawn to go round by itself, whatever comes after it.
											setPickedPlayback(clip ? "loop" : undefined);
										}}
										hint="One of the animations named in the timeline or the frame strip, or the whole loop."
									/>
								)}

								{format.isAnimated && (
									<NumbersField
										label="Part"
										hint="Which part of the loop the file holds, in the document's own seconds. Only the whole loop is sure to end where it starts."
										numbers={[
											{
												word: "From",
												name: "From",
												value: range.start,
												min: 0,
												max: duration,
												step: 0.1,
												suffix: "s",
												settles: true,
												onChange: (start) => setWantedPart({ ...wantedPart, start, last: "start" }),
											},
											{
												word: "To",
												name: "To",
												value: range.end,
												min: 0,
												max: duration,
												step: 0.1,
												suffix: "s",
												settles: true,
												onChange: (end) => setWantedPart({ ...wantedPart, end, last: "end" }),
											},
										]}
									/>
								)}

								{format.isAnimated && (
									<SegmentedField
										label="Playback"
										value={playback}
										options={PLAYBACKS.map((each) => ({
											...each,
											about: (PLAYBACK_ABOUT_IN[format.id] ?? PLAYBACK_ABOUT)[each.value],
										}))}
										keepsLabelsWhole
										onChange={setPickedPlayback}
										hint={
											format.id === "spriteSheet"
												? "Which frames the sheet holds."
												: "What happens at the end of the part."
										}
									/>
								)}

								{format.isAnimated && (
									<NumbersField
										label="Length"
										disabled={!format.canRepeat || playsOnce}
										hint={
											playsOnce && format.id !== "spriteSheet"
												? "It plays once. Set Playback to Loop or Back and forth to repeat it."
												: LENGTH_HINTS[format.id]
										}
										numbers={[
											{
												word: "Loops",
												name: "Loops",
												value: loops,
												min: 1,
												max: mostLoops,
												step: 1,
												settles: true,
												onChange: (value) => setWantedLoops({ loops: value }),
											},
											{
												word: "Total",
												name: "Total length",
												value: shownSeconds(loopSeconds * loops),
												min: 0,
												step: loopSeconds,
												suffix: "s",
												settles: true,
												onChange: (value) => setWantedLoops({ seconds: value }),
											},
										]}
									/>
								)}

								<div role="status" className={styles.notes}>
									{jumps && (
										<Hint
											tone="warning"
											actions={
												<>
													<Button
														size="sm"
														onClick={() => {
															focusPlayback("backAndForth");
															setPickedPlayback("backAndForth");
														}}
													>
														Play back and forth
													</Button>

													<Button
														size="sm"
														onClick={() => {
															focusPlayback("once");
															setPickedPlayback("once");
														}}
													>
														Play once
													</Button>

													{isPart && closes && (
														<Button
															size="sm"
															onClick={() => {
																focusPlayback(playback);
																setWantedPart({ start: 0, end: duration, last: "end" });
															}}
														>
															Use whole loop
														</Button>
													)}
												</>
											}
										>
											The end doesn't match the start, so it jumps each time it repeats.
										</Hint>
									)}

									{playsOnce && !pickedPlayback && (
										<Hint>
											{format.id === "spriteSheet"
												? "The animation doesn't end where it starts, so the sheet includes its last frame."
												: "The animation doesn't end where it starts, so it's set to play once."}
										</Hint>
									)}
								</div>

								{isPrint && printable && <PrintNotes printable={printable} settings={print} />}

								{isTooLarge && isRealPng && (
									<Hint
										tone="warning"
										actions={
											mostDots >= 1 && (
												<Button
													size="sm"
													onClick={() => setRealSize({ ...realSize, dotsPerInch: mostDots })}
												>
													Use {mostDots} dpi
												</Button>
											)
										}
									>
										That's more pixels than a browser can draw. A PDF is sharp at any size.
									</Hint>
								)}

								{isTooLarge && !isRealPng && (
									<Hint tone="warning">
										This may be larger than the browser can make. Pick a smaller scale if it fails.
									</Hint>
								)}

								{isUnavailable && <Hint>This browser can't export video. Use GIF instead.</Hint>}

								{format.id === "video" && !isUnavailable && (
									<Hint>
										Exports as MP4, or WebM where the browser can't make MP4.
										{doc.background.isTransparent &&
											" Video can't be transparent, so the background color is filled in."}
									</Hint>
								)}

								{(format.id === "gif" || format.id === "animatedSvg") &&
									(hasFinish(doc, "screen") || hasFinish(doc, "ascii")) && (
										<Hint>
											A Screen or ASCII finish makes{" "}
											{format.id === "gif" ? "a GIF" : "an animated SVG"} large.{" "}
											{canExportVideo() && "A video is smaller."}
										</Hint>
									)}

								{format.id === "animatedSvg" && hasFinish(doc, "glass") && (
									<Hint tone="warning">
										An animated SVG leaves out Ribbed glass. A GIF
										{canExportVideo() && " or a video"} has it.
									</Hint>
								)}

								{format.id === "svg" && hasFinish(doc, "glass") && (
									<Hint>
										What's behind Ribbed glass is a picture in an SVG, not lines and shapes.
									</Hint>
								)}

								{doc.background.isTransparent && format.id === "gif" && (
									<Hint>
										GIF transparency has hard edges, so glows are cut off where they fade.
									</Hint>
								)}
							</div>

							<div
								className={styles.progress}
								role="progressbar"
								aria-label="Export progress"
								aria-valuemin={0}
								aria-valuemax={100}
								aria-valuenow={Math.round((progress ?? 0) * 100)}
								data-busy={isBusy || undefined}
							>
								<div
									className={styles.progressBar}
									style={{ width: `${(progress ?? 0) * 100}%` }}
								/>
							</div>

							<ul className={styles.facts}>
								{facts.map((fact) => (
									<li key={fact}>{fact}</li>
								))}

								{isPrint && printable && <PrintFacts printable={printable} settings={print} />}
							</ul>
						</div>
					</div>
				</TabPanel>
			</Tabs>
		</Dialog>
	);
};

/** File → Export: the picture or the loop, as a file. */
export const ExportDialog = () => {
	// Print is the same dialog, opened on PDF.
	const isPrint = useEditor((s) => s.dialog === "print");
	const isOpen = useEditor((s) => s.dialog === "export") || isPrint;
	const setDialog = useEditor((s) => s.setDialog);
	const doc = useEditor((s) => s.doc);
	// What plays behind the dialog waits until it's closed, so it takes nothing from an export.
	useEffect(() => {
		if (!isOpen || !useEditor.getState().isPlaying) {
			return;
		}

		const { setPlaying } = useEditor.getState();
		setPlaying(false);

		return () => setPlaying(true);
	}, [isOpen]);

	// Mounted only while open, so its choices start fresh and the preview costs nothing otherwise.
	return isOpen ? (
		<ExportDocDialog
			doc={doc}
			time={useEditor.getState().time}
			wants={isPrint ? "print" : undefined}
			onClose={() => setDialog(null)}
		/>
	) : null;
};
