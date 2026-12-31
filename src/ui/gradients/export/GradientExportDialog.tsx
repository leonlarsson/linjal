import type { TGradient } from "#/doc/gradients/gradientSchema";
import { hundredths } from "#/lib/math";
import { mostLoopsOf } from "#/render/exports/exportLoops";
import { canExportVideo, type TVideoQuality, VIDEO_QUALITIES } from "#/render/exports/formats";

import { ExportFields } from "../../export/ExportFields";
import { QUALITY_HINT } from "../../export/exportWords";
import { Dialog, NumberField, SelectField, TabPanel, Tabs } from "../../kit";
import { SupportLink } from "../../shell/SupportLink";
import { SmallGradient } from "../SmallGradient";

import {
	type IGradientSize,
	movingSizes,
	pngSizes,
	sizeAt,
	type TMovingFormat,
} from "./gradientSizes";
import { useMakingGradient } from "./useMakingGradient";

import styles from "./GradientExportDialog.module.css";

const FORMATS = [
	{ id: "png", label: "PNG" },
	{ id: "video", label: "Video" },
	{ id: "gif", label: "GIF" },
	{ id: "page", label: "Web page" },
] as const;

export type TGradientFormat = (typeof FORMATS)[number]["id"];

/** The longer side of the picture beside the settings, in pixels. */
const PREVIEW = 680;

const NOUNS: Record<TGradientFormat, string> = {
	png: "PNG",
	video: "video",
	gif: "GIF",
	page: "web page",
};

const RATES = { video: [60, 30, 24], gif: [25, 20, 12.5] };

const GIF_QUALITIES = [
	{ value: "highest", label: "Highest" },
	{ value: "small", label: "Smaller file" },
] as const;

const CURSORS = [
	{ value: "stirs", label: "Stirs it" },
	{ value: "nothing", label: "Does nothing" },
] as const;

/** What was last chosen for each format. */
export interface IGradientExportChoices {
	format: TGradientFormat;
	png: { size: string };
	video: { size: string; quality: TVideoQuality; rate: number; loops: number };
	gif: { size: string; quality: (typeof GIF_QUALITIES)[number]["value"]; rate: number };
	page: { cursor: (typeof CURSORS)[number]["value"] };
}

export const FIRST_CHOICES: IGradientExportChoices = {
	format: "png",
	png: { size: "2" },
	video: { size: "1920", quality: "highest", rate: 60, loops: 1 },
	gif: { size: "480", quality: "highest", rate: 20 },
	page: { cursor: "stirs" },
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
	/** How far round its loop it's shown, 0 to 1: a still one is made as it's seen. */
	time: number;
	choices: IGradientExportChoices;
	onChoose: (choices: IGradientExportChoices) => void;
	onClose: () => void;
}

/** What to save a gradient as, how large and how closely, before it's made. */
export const GradientExportDialog = ({
	gradient,
	time,
	choices,
	onChoose,
	onClose,
}: IGradientExportDialogProps) => {
	const { format, png, video, gif, page } = choices;
	const webOptions = { isStirred: page.cursor === "stirs" };
	const { loopSeconds } = gradient;
	const pngs = pngSizes(gradient);
	const videos = movingSizes("video", gradient);
	const gifs = movingSizes("gif", gradient);
	const [pngSize, videoSize, gifSize] = [
		chosenOf(pngs, png.size),
		chosenOf(videos, video.size),
		chosenOf(gifs, gif.size),
	];
	const loops = Math.min(video.loops, mostLoopsOf(loopSeconds));
	const making = useMakingGradient(gradient, time, onClose);
	const { progress, isBusy, isCopied, isCopying } = making;
	const isWithoutVideo = !canExportVideo();
	const save = () =>
		({
			png: () => making.savePng(pngSize.scale),
			video: () => making.saveVideo({ ...video, loops, scale: videoSize.scale }),
			gif: () => making.saveGif({ ...gif, scale: gifSize.scale }),
			page: () => making.savePage(webOptions),
		})[format]();
	const preview = sizeAt(gradient, PREVIEW / Math.max(gradient.width, gradient.height));
	const factsOf = {
		png: [],
		video: [
			`${Math.round(loopSeconds * video.rate) * loops} frames at ${video.rate} fps, ${hundredths(loopSeconds * loops)} s`,
		],
		gif: [
			`${Math.round(loopSeconds * gif.rate)} frames at ${gif.rate} fps, ${loopSeconds} s, repeats forever`,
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
					: `Export ${NOUNS[format]}`,
				onConfirm: () => void save(),
				disabled: isBusy || (format === "video" && isWithoutVideo),
				disabledReason:
					format === "video" && isWithoutVideo ? "This browser can't make videos" : undefined,
				keepOpen: true,
			}}
			alternative={{
				label: format === "page" ? "Copy code" : "Copy as PNG",
				icon: "copy",
				onClick: () =>
					void (format === "page" ? making.copyCode(webOptions) : making.copy(pngSize.scale)),
				disabledReason: isBusy
					? "An export is running"
					: format === "png" || format === "page"
						? undefined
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
					<div className={styles.panel}>
						<div className={styles.preview}>
							<SmallGradient gradient={gradient} width={preview.width} height={preview.height} />
						</div>

						<ExportFields
							progress={progress}
							facts={factsOf[format].map((fact) => <li key={fact}>{fact}</li>)}
						>
							{format === "png" && (
								<SizeField
									sizes={pngs}
									chosen={pngSize}
									onChange={(size) => onChoose({ ...choices, png: { size } })}
								/>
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
										options={[...GIF_QUALITIES]}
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
								<SelectField
									label="Cursor"
									value={page.cursor}
									options={[...CURSORS]}
									onChange={(cursor) => onChoose({ ...choices, page: { cursor } })}
								/>
							)}
						</ExportFields>
					</div>
				</TabPanel>
			</Tabs>
		</Dialog>
	);
};
