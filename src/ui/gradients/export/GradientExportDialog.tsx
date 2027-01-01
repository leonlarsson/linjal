import { useMemo, useState } from "react";

import { playedSecondsOf } from "#/doc/gradients/gradientLoop";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { stagesOf, timeLapseOf } from "#/editor/gradients/timeLapse";
import { hundredths } from "#/lib/math";
import { mostLoopsOf } from "#/render/exports/exportLoops";
import { canMakeWebp, type TVideoQuality, VIDEO_QUALITIES } from "#/render/exports/formats";
import type { ISeenNow } from "#/render/gradients/liveGradient";

import { ExportFields } from "../../export/ExportFields";
import { QUALITY_HINT } from "../../export/exportWords";
import { useCanExportVideo } from "../../export/useCanExportVideo";
import { Dialog, NumberField, SelectField, TabPanel, Tabs } from "../../kit";
import { SupportLink } from "../../shell/SupportLink";
import { SmallGradient } from "../SmallGradient";
import type { TSongInHand } from "../song/useSong";

import { FilmPreview } from "./FilmPreview";
import { GradientSet, SET_SIZES } from "./GradientSet";
import {
	type IGradientSize,
	movingSizes,
	pictureSizes,
	sizeAt,
	type TMovingFormat,
} from "./gradientSizes";
import { songPartOf, songPartsOf, type TSongPart } from "./songParts";
import { useMakingGradient } from "./useMakingGradient";

import styles from "./GradientExportDialog.module.css";

const FORMATS = [
	{ id: "picture", label: "Picture" },
	{ id: "set", label: "Set" },
	{ id: "video", label: "Video" },
	{ id: "gif", label: "GIF" },
	{ id: "page", label: "Web page" },
] as const;

type TGradientFormat = (typeof FORMATS)[number]["id"];

/** The longer side of the picture beside the settings, in pixels. */
const PREVIEW = 680;

const NOUNS: Record<Exclude<TGradientFormat, "picture" | "set">, string> = {
	video: "video",
	gif: "GIF",
	page: "web page",
};

/** How often a web page draws it, as most screens do. */
const PAGE_RATE = { rate: 60 };

const RATES = { video: [60, 30, 24], gif: [25, 20, 12.5] };

const PICTURE_KINDS = [
	{ value: "png", label: "PNG" },
	{ value: "jpeg", label: "JPG" },
	{ value: "webp", label: "WebP" },
] as const;

const FILE_QUALITIES = [
	{ value: "highest", label: "Highest" },
	{ value: "small", label: "Smaller file" },
] as const;

type TFileQuality = (typeof FILE_QUALITIES)[number]["value"];

const CURSORS = [
	{ value: "over", label: "Stirs it" },
	{ value: "pressed", label: "Stirs it while pressed" },
	{ value: "nothing", label: "Does nothing" },
] as const;

const SCROLLS = [
	{ value: "nothing", label: "Does nothing" },
	{ value: "picture", label: "Sizes the gradient" },
	{ value: "stir", label: "Sizes the stir" },
] as const;

/** What was last chosen for each format. */
interface IGradientExportChoices {
	format: TGradientFormat;
	picture: {
		size: string;
		kind: (typeof PICTURE_KINDS)[number]["value"];
		quality: TFileQuality;
	};
	/** What a set has pictures of; they're kept as a picture is. */
	set: { sizes: string[] };
	video: {
		size: string;
		quality: TVideoQuality;
		rate: number;
		loops: number;
		songPart: TSongPart;
	};
	gif: { size: string; quality: TFileQuality; rate: number };
	page: {
		cursor: (typeof CURSORS)[number]["value"];
		scroll: (typeof SCROLLS)[number]["value"];
	};
	/** What a video or a GIF shows, and how long a time lapse is, in seconds. */
	film: { shows: "loop" | "lapse"; seconds: number };
}

export const FIRST_CHOICES: IGradientExportChoices = {
	format: "picture",
	picture: { size: "2", kind: "png", quality: "highest" },
	set: { sizes: SET_SIZES.map(({ value }) => value) },
	video: { size: "1920", quality: "highest", rate: 60, loops: 1, songPart: "whole" },
	gif: { size: "480", quality: "highest", rate: 20 },
	page: { cursor: "over", scroll: "nothing" },
	film: { shows: "loop", seconds: 12 },
};

interface ISizeFieldProps {
	sizes: IGradientSize[];
	chosen: IGradientSize;
	onChange: (size: string) => void;
}

const SizeField = ({ sizes, chosen, onChange }: ISizeFieldProps) => (
	<SelectField
		label="Size"
		value={chosen.id}
		options={sizes.map(({ id, label, isPossible }) => ({
			value: id,
			label,
			disabled: !isPossible,
		}))}
		onChange={onChange}
	/>
);

interface IRateFieldProps {
	format: TMovingFormat;
	rate: number;
	onChange: (rate: number) => void;
}

const RateField = ({ format, rate, onChange }: IRateFieldProps) => (
	<SelectField
		label="Frame rate"
		value={String(rate)}
		options={RATES[format].map((value) => ({ value: String(value), label: `${value} fps` }))}
		onChange={(value) => onChange(Number.parseFloat(value))}
	/>
);

/** The size that was picked, or the largest there is where that one can't be made. */
const chosenOf = (sizes: IGradientSize[], id: string) =>
	sizes.find((size) => size.id === id && size.isPossible) ?? sizes[sizes.length - 1];

interface IGradientExportDialogProps {
	gradient: TGradient;
	/** How it's seen just now, which is how a still one is made. */
	seen: ISeenNow;
	song?: TSongInHand;
	/** What it was before, for a time lapse. */
	past?: TGradient[];
	choices: IGradientExportChoices;
	onChoose: (choices: IGradientExportChoices) => void;
	onClose: () => void;
}

/** What to save a gradient as, how large and how closely, before it's made. */
export const GradientExportDialog = ({
	gradient,
	seen,
	song,
	past = [],
	choices,
	onChoose,
	onClose,
}: IGradientExportDialogProps) => {
	const { format, picture, set, video, gif, page, film } = choices;
	const stirs = page.cursor === "nothing" ? null : page.cursor;
	// What sizes the stir has nothing to size without one.
	const scroll = page.scroll === "stir" && !stirs ? "nothing" : page.scroll;
	const webOptions = { stirs, scrolls: scroll === "nothing" ? null : scroll };
	const loopSeconds = playedSecondsOf(gradient);
	const pictures = pictureSizes(gradient);
	const videos = movingSizes("video", gradient);
	const gifs = movingSizes("gif", gradient);
	const [pictureSize, videoSize, gifSize] = [
		chosenOf(pictures, picture.size),
		chosenOf(videos, video.size),
		chosenOf(gifs, gif.size),
	];
	const pictureKind = PICTURE_KINDS.find(({ value }) => value === picture.kind)?.label;
	const loops = Math.min(video.loops, mostLoopsOf(loopSeconds));
	const inHand = song?.inHand;
	const [start] = useState(() => inHand?.player.secondsNow() ?? 0);
	const [stages] = useState(() => stagesOf(past, gradient));
	const lapse = useMemo(
		() => (film.shows === "lapse" ? timeLapseOf(stages, film.seconds) : null),
		[stages, film],
	);
	const part =
		inHand && !lapse
			? {
					...songPartOf(video.songPart, start, inHand.song.sound.seconds),
					song: inHand.song,
					...song.followed,
				}
			: undefined;
	const filmSeconds = lapse?.seconds ?? part?.seconds ?? loopSeconds * loops;
	const gifSeconds = lapse?.seconds ?? loopSeconds;
	const making = useMakingGradient(gradient, seen, onClose);
	const { progress, isBusy, isCopied, isCopying } = making;
	const isWithoutVideo = !useCanExportVideo();
	const setSizes = SET_SIZES.filter(({ value }) => set.sizes.includes(value));
	const why =
		format === "video" && isWithoutVideo
			? "This browser can't make videos"
			: format === "set" && setSizes.length === 0
				? "No size picked"
				: undefined;
	const save = () =>
		({
			picture: () => making.savePicture({ ...picture, scale: pictureSize.scale }),
			set: () => making.saveSet({ ...picture, sizes: setSizes }),
			video: () =>
				making.saveVideo({
					...video,
					part,
					lapse,
					loops: part || lapse ? 1 : loops,
					scale: videoSize.scale,
				}),
			gif: () => making.saveGif({ ...gif, lapse, scale: gifSize.scale }),
			page: () => making.savePage(webOptions),
		})[format]();
	const preview = sizeAt(gradient, PREVIEW / Math.max(gradient.width, gradient.height));
	const factsOf = {
		picture: [],
		set: [],
		video: [
			`${Math.round(filmSeconds * video.rate)} frames at ${video.rate} fps, ${hundredths(filmSeconds)} s`,
		],
		gif: [
			`${Math.round(gifSeconds * gif.rate)} frames at ${gif.rate} fps, ${gifSeconds} s, repeats forever`,
		],
		page: [],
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

				if (isBusy) {
					making.stop();
				} else {
					onClose();
				}
			}}
			closeLabel={isBusy ? "Stop" : undefined}
			confirm={{
				label: isBusy
					? `Exporting… ${Math.floor((progress ?? 0) * 100)}%`
					: format === "set"
						? `Export ${setSizes.length} ${setSizes.length === 1 ? "picture" : "pictures"}`
						: `Export ${format === "picture" ? pictureKind : NOUNS[format]}`,
				onConfirm: () => void save(),
				disabled: isBusy || why !== undefined,
				disabledReason: why,
				keepOpen: true,
			}}
			alternative={{
				label: format === "page" ? "Copy code" : "Copy as PNG",
				icon: "copy",
				onClick: () =>
					void (format === "page" ? making.copyCode(webOptions) : making.copy(pictureSize.scale)),
				disabledReason: isBusy
					? "An export is running"
					: format === "picture" || format === "page"
						? undefined
						: format === "set"
							? "A set can't be copied"
							: "Only a still picture can be copied",
				isDone: isCopied,
				isBusy: isCopying,
			}}
			aside={<SupportLink isQuiet />}
		>
			<Tabs
				value={format}
				onChange={(next) => onChoose({ ...choices, format: next })}
				tabs={FORMATS.map(({ id, label }) => ({
					value: id,
					label,
					disabled: isBusy && id !== format,
					hint: "An export is running",
				}))}
			>
				<TabPanel value={format}>
					<div className={styles.panel} data-set={format === "set" || undefined}>
						{format === "set" ? (
							<GradientSet
								gradient={gradient}
								seen={seen}
								picked={set.sizes}
								onPick={(sizes) => onChoose({ ...choices, set: { sizes } })}
								isBusy={isBusy}
							/>
						) : (
							<div className={styles.preview}>
								{format === "picture" ? (
									<SmallGradient
										gradient={gradient}
										time={seen.time}
										{...seen.heard}
										width={preview.width}
										height={preview.height}
									/>
								) : (
									<FilmPreview
										key={format}
										gradient={gradient}
										part={format === "video" ? part : undefined}
										lapse={format === "page" ? null : lapse}
										framesPerSecond={{ video, gif, page: PAGE_RATE }[format].rate}
										size={preview}
										isHeld={isBusy}
									/>
								)}
							</div>
						)}

						<ExportFields
							progress={progress}
							facts={factsOf[format].map((fact) => <li key={fact}>{fact}</li>)}
						>
							{(format === "video" || format === "gif") && (
								<SelectField
									label="Shows"
									value={lapse ? "lapse" : "loop"}
									options={[
										{ value: "loop", label: "The loop" },
										{
											value: "lapse",
											label: stages.length > 1 ? "Time lapse" : "Time lapse, once it's changed",
											disabled: stages.length < 2,
										},
									]}
									onChange={(shows) => onChoose({ ...choices, film: { ...film, shows } })}
								/>
							)}

							{lapse && (format === "video" || format === "gif") && (
								<NumberField
									label="Length"
									value={film.seconds}
									min={4}
									max={60}
									step={1}
									suffix="s"
									settles
									onChange={(seconds) => onChoose({ ...choices, film: { ...film, seconds } })}
								/>
							)}

							{(format === "picture" || format === "set") && (
								<>
									<SelectField
										label="Format"
										value={picture.kind}
										options={PICTURE_KINDS.map(({ value, label }) => {
											const isMissing = value === "webp" && !canMakeWebp();

											return {
												value,
												label: isMissing ? `${label}, not in this browser` : label,
												disabled: isMissing,
											};
										})}
										onChange={(kind) => onChoose({ ...choices, picture: { ...picture, kind } })}
									/>

									{format === "picture" && (
										<SizeField
											sizes={pictures}
											chosen={pictureSize}
											onChange={(size) => onChoose({ ...choices, picture: { ...picture, size } })}
										/>
									)}

									{picture.kind !== "png" && (
										<SelectField
											label="Quality"
											value={picture.quality}
											options={[...FILE_QUALITIES]}
											onChange={(quality) =>
												onChoose({ ...choices, picture: { ...picture, quality } })
											}
										/>
									)}
								</>
							)}

							{format === "video" && (
								<>
									<SizeField
										sizes={videos}
										chosen={videoSize}
										onChange={(size) => onChoose({ ...choices, video: { ...video, size } })}
									/>

									<SelectField
										label="Quality"
										value={video.quality}
										options={VIDEO_QUALITIES.map(({ id, label }) => ({ value: id, label }))}
										onChange={(quality) => onChoose({ ...choices, video: { ...video, quality } })}
										hint={QUALITY_HINT}
									/>

									<RateField
										format="video"
										rate={video.rate}
										onChange={(rate) => onChoose({ ...choices, video: { ...video, rate } })}
									/>

									{lapse ? null : inHand ? (
										<SelectField
											label="Song"
											value={video.songPart}
											options={songPartsOf(start, inHand.song.sound.seconds)}
											onChange={(songPart) =>
												onChoose({ ...choices, video: { ...video, songPart } })
											}
										/>
									) : (
										<NumberField
											label="Loops"
											value={loops}
											min={1}
											max={mostLoopsOf(loopSeconds)}
											step={1}
											settles
											onChange={(next) =>
												onChoose({ ...choices, video: { ...video, loops: Math.round(next) } })
											}
										/>
									)}
								</>
							)}

							{format === "gif" && (
								<>
									<SizeField
										sizes={gifs}
										chosen={gifSize}
										onChange={(size) => onChoose({ ...choices, gif: { ...gif, size } })}
									/>

									<SelectField
										label="Quality"
										value={gif.quality}
										options={[...FILE_QUALITIES]}
										onChange={(quality) => onChoose({ ...choices, gif: { ...gif, quality } })}
									/>

									<RateField
										format="gif"
										rate={gif.rate}
										onChange={(rate) => onChoose({ ...choices, gif: { ...gif, rate } })}
									/>
								</>
							)}

							{format === "page" && (
								<>
									<SelectField
										label="Cursor"
										value={page.cursor}
										options={[...CURSORS]}
										onChange={(cursor) => onChoose({ ...choices, page: { ...page, cursor } })}
									/>

									<SelectField
										label="Scrolling"
										value={scroll}
										options={SCROLLS.map(({ value, label }) => {
											const isMissing = value === "stir" && !stirs;

											return {
												value,
												label: isMissing ? `${label}, if the cursor stirs` : label,
												disabled: isMissing,
											};
										})}
										onChange={(next) => onChoose({ ...choices, page: { ...page, scroll: next } })}
									/>
								</>
							)}
						</ExportFields>
					</div>
				</TabPanel>
			</Tabs>
		</Dialog>
	);
};
