import { useEffect, useMemo, useRef, useState } from "react";

import { buildDisplayList } from "#/doc/displayList";
import { retimeDoc } from "#/doc/retime";
import type { TDoc } from "#/doc/schema";
import { useEditor } from "#/editor/store";
import { notify } from "#/editor/toasts";
import { downloadBlob, fileNameOf } from "#/lib/download";
import { roughSizeInWords, sizeInWords } from "#/lib/size";
import { copyAsPng } from "#/render/copyPng";
import { renderToCanvas } from "#/render/drawCanvas";
import {
	type IWantedPart,
	loopsFor,
	mostLoopsOf,
	partOf,
	type TWantedLoops,
} from "#/render/exportLoops";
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
	guessSize,
	type ISpan,
	sheetLayoutOf,
	spanOf,
	type TExportFormat,
	type TSizeGuess,
} from "#/render/exports";

import {
	Dialog,
	Hint,
	NumbersField,
	SelectField,
	SliderField,
	TabPanel,
	Tabs,
	useDone,
} from "./kit";

import styles from "./ExportDialog.module.css";

const SCALES = ["0.5", "1", "2", "3", "4", "8", "16"] as const;
type TScale = (typeof SCALES)[number];

/** A frame rate as it's shown: a GIF's 33⅓ is "33.3". */
const rateLabel = (rate: number) => String(Math.round(rate * 10) / 10);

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
	start: number;
	end: number;
}

/** What will be exported, small: the frame, or the loop playing. */
const Preview = ({ doc, isAnimated, isHeld, time, framesPerSecond, start, end }: IPreviewProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const scale = Math.min(PREVIEW_SIZE / doc.width, PREVIEW_SIZE / doc.height);
	const width = Math.max(Math.round(doc.width * scale), 1);
	const height = Math.max(Math.round(doc.height * scale), 1);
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
		const started = performance.now();
		let request = 0;
		const tick = () => {
			const elapsed = ((performance.now() - started) / 1000) % Math.max(end - start, 0.01);
			// Frame by frame, as the export will be.
			draw(start + Math.floor(elapsed * framesPerSecond) / framesPerSecond);
			request = requestAnimationFrame(tick);
		};
		request = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(request);
	}, [doc, isAnimated, isHeld, time, scale, framesPerSecond, start, end]);
	const ratio = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
	return (
		<div className={styles.preview} data-see-through={doc.background.isTransparent || undefined}>
			<canvas
				ref={canvas}
				width={Math.round(width * ratio)}
				height={Math.round(height * ratio)}
				style={{ width, height }}
			/>
		</div>
	);
};

/** A file past this is heavy to send or put on a page. */
const LARGE_BYTES = 25_000_000;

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

/**
 * Guesses how large a file of this part of the document comes to, once the settings have rested a
 * moment; null until it's known, and for the formats it isn't said for. While another part is
 * measured, the last guess stands.
 */
const useSizeGuess = (
	format: TExportFormat,
	doc: TDoc,
	{ start, end }: ISpan,
	isHeld: boolean,
): TSizeGuess | null => {
	const [known, setKnown] = useState<{ format: TExportFormat; guess: TSizeGuess | null }>();
	useEffect(() => {
		if (isHeld) {
			return;
		}
		let isStale = false;
		const timer = setTimeout(async () => {
			// What can't be measured is left unsaid: the export itself says what went wrong.
			const guess = await guessSize(format, doc, { start, end }).catch(() => null);
			if (!isStale) {
				setKnown({ format, guess });
			}
		}, 250);
		return () => {
			isStale = true;
			clearTimeout(timer);
		};
	}, [format, doc, start, end, isHeld]);
	return known?.format === format ? known.guess : null;
};

interface IExportDocDialogProps {
	doc: TDoc;
	/** Where the playhead is, which a still export starts on. */
	time: number;
	/** The format it opens on. */
	startsAs?: TExportFormat;
	onClose: () => void;
}

/**
 * The export dialog for any document: the editor's (File → Export) and a pattern's on the
 * patterns page (Export animation…), so both pick the format, frame rate, size, speed and part
 * of the loop the same way.
 */
export const ExportDocDialog = ({
	doc: whole,
	time: playhead,
	startsAs = "png",
	onClose,
}: IExportDocDialogProps) => {
	const documentRate = whole.animation.framesPerSecond;
	const lastFrame = Math.max(Math.round(whole.animation.duration * documentRate) - 1, 0);
	// The frame a still export shows: the playhead's until another is picked here.
	const [frame, setFrame] = useState(() =>
		Math.min(Math.round(playhead * documentRate), lastFrame),
	);
	const time = frame / documentRate;
	const [formatId, setFormatId] = useState<TExportFormat>(startsAs);
	const [scaleText, setScaleText] = useState<TScale>(whole.width <= 128 ? "8" : "1");
	// The rate picked for each format; a format not picked for yet starts on its own best.
	const [pickedRates, setPickedRates] = useState<Partial<Record<TExportFormat, number>>>({});
	// How fast an animated export plays: slower makes the file longer.
	const [speedText, setSpeedText] = useState("1");
	// The part of the loop an animated export holds, in the document's own seconds.
	const { duration } = whole.animation;
	const [wantedPart, setWantedPart] = useState<IWantedPart>({
		start: 0,
		end: duration,
		last: "end",
	});
	const range = partOf(wantedPart, duration);
	// How long the file is, as whole loops: a number of them, or a length to come nearest to.
	const [wantedLoops, setWantedLoops] = useState<TWantedLoops>({ loops: 1 });
	const [progress, setProgress] = useState<number | null>(null);
	const { isDone, markDone } = useDone();
	const [isCopying, setIsCopying] = useState(false);
	const format = EXPORT_FORMATS.find((candidate) => candidate.id === formatId) ?? EXPORT_FORMATS[0];
	const scale = Number.parseFloat(scaleText);
	const speed = Number.parseFloat(speedText);
	// Kept from one drawing of this form to the next: the preview starts over whenever its
	// document is another one.
	const retimed = useMemo(() => retimeDoc(whole, 1 / speed), [whole, speed]);
	const doc = format.isAnimated ? retimed : whole;
	const rates = frameRatesOf(format.id, doc);
	const rate = pickedRates[format.id] ?? defaultFrameRateOf(format.id, doc);
	// The same part in the slowed or sped-up loop.
	const span = spanOf(doc, { start: range.start / speed, end: range.end / speed });
	const frameCount = frameCountOf(doc, rate, span);
	const loopSeconds = span.end - span.start;
	const loops = format.canRepeat ? loopsFor(wantedLoops, loopSeconds) : 1;
	const mostLoops = mostLoopsOf(loopSeconds);
	// A GIF and an animated SVG start over by themselves, however few loops they hold.
	const repeatsByItself = format.id === "gif" || format.id === "animatedSvg";
	const repeats = loops > 1 || repeatsByItself;
	const jumps = useMemo(
		() => repeats && !closesOnItself(doc, { start: span.start, end: span.end }),
		[doc, repeats, span.start, span.end],
	);
	const isUnavailable = format.id === "video" && !canExportVideo();
	const width = Math.max(Math.round(doc.width * scale), 1);
	const height = Math.max(Math.round(doc.height * scale), 1);
	const sheet = sheetLayoutOf(doc, span);
	const isBusy = progress !== null;
	const guess = useSizeGuess(format.id, whole, range, isBusy);
	const bytes = guess?.({ area: width * height, frameCount: frameCount * loops }) ?? 0;
	const aboutBytes = bytes > 0 ? `, about ${roughSizeInWords(bytes)}` : "";

	const facts: string[] = [];
	if (format.id === "spriteSheet") {
		facts.push(
			`${width * sheet.columns} × ${height * sheet.rows} px`,
			`${sheet.count} frames at ${width} × ${height} px, ${sheet.columns} per row`,
		);
	} else if (format.hasScale) {
		facts.push(`${width} × ${height} px${aboutBytes}`);
	} else {
		facts.push(`${doc.width} × ${doc.height}, scales to any size${aboutBytes}`);
	}
	if (format.isAnimated && format.id !== "spriteSheet") {
		facts.push(
			`${frameCount * loops} frames at ${rateLabel(rate)} fps, ${shownSeconds(loopSeconds * loops)} s${repeatsByItself ? ", repeats forever" : ""}`,
		);
		// A length that no number of whole loops comes to says so, rather than changing without a word.
		const wanted = format.canRepeat && "seconds" in wantedLoops ? wantedLoops.seconds : null;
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

	const run = async () => {
		setProgress(0);
		try {
			const blob = await exportDoc(whole, {
				format: format.id,
				scale,
				time,
				speed,
				range,
				loops,
				framesPerSecond: rates.length > 0 ? rate : undefined,
				onProgress: setProgress,
			});
			const name = `${fileNameOf(doc.name)}${format.id === "spriteSheet" ? "-sheet" : ""}.${fileExtensionOf(format, blob)}`;
			downloadBlob(blob, name);
			notify(`Exported ${name}`, sizeInWords(blob.size), "success");
			onClose();
		} catch {
			notify("Export failed", "Try a smaller scale or a shorter loop.", "error");
		}
		setProgress(null);
	};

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
				if (!open && !isBusy) {
					onClose();
				}
			}}
			confirm={{
				label: isBusy ? "Exporting…" : `Export ${format.label}`,
				onConfirm: run,
				disabled: isBusy || isUnavailable,
				keepOpen: true,
			}}
			alternative={{
				label: "Copy as PNG",
				icon: "copy",
				onClick: () => void copy(),
				disabledReason: format.id === "png" ? undefined : "Only a PNG can be copied",
				isDone: isDone(),
				isBusy: isCopying,
			}}
		>
			<Tabs
				value={formatId}
				onChange={setFormatId}
				tabs={EXPORT_FORMATS.map((candidate) => ({
					value: candidate.id,
					label: candidate.label,
				}))}
			>
				<TabPanel value={formatId}>
					<div className={styles.layout}>
						<Preview
							doc={doc}
							isAnimated={format.isAnimated}
							isHeld={isBusy}
							time={time}
							framesPerSecond={rate}
							start={span.start}
							end={span.end}
						/>

						<div className={styles.fields}>
							<SelectField
								label="Scale"
								value={scaleText}
								disabled={!format.hasScale}
								options={SCALES.map((value) => ({ value, label: `${value}×` }))}
								onChange={setScaleText}
								hint={format.hasScale ? undefined : "Vector formats scale to any size."}
							/>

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
									hint={rates.length > 0 ? undefined : "Uses the document's frame rate."}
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
								<NumbersField
									label="Length"
									disabled={!format.canRepeat}
									hint={LENGTH_HINTS[format.id]}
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

							{jumps && (
								<Hint tone="warning">
									The end doesn't match the start, so it jumps each time it repeats.
								</Hint>
							)}

							{bytes > LARGE_BYTES && (
								<Hint tone="warning">
									{format.id === "gif"
										? "That's a large file. A lower frame rate, a smaller scale or a video makes it smaller."
										: "That's a large file. A shorter part of the loop or a video makes it smaller."}
								</Hint>
							)}

							{isTooLarge && (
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

							{doc.background.isTransparent && format.id === "gif" && (
								<Hint>GIF transparency has hard edges, so glows are cut off where they fade.</Hint>
							)}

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
	const isOpen = useEditor((s) => s.dialog === "export");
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
		<ExportDocDialog doc={doc} time={useEditor.getState().time} onClose={() => setDialog(null)} />
	) : null;
};
