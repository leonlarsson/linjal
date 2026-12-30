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

/** What was last chosen for each format. */
export interface IGradientExportChoices {
	format: TGradientFormat;
	png: { size: string };
	video: { size: string; quality: TVideoQuality; rate: number; loops: number };
	gif: { size: string; quality: (typeof GIF_QUALITIES)[number]["value"]; rate: number };
}

export const FIRST_CHOICES: IGradientExportChoices = {
	format: "png",
	png: { size: "2" },
	video: { size: "1920", quality: "highest", rate: 60, loops: 1 },
	gif: { size: "480", quality: "highest", rate: 20 },
};

interface ISizeFieldProps {
	sizes: IGradientSize[];
	chosen: IGradientSize;
	hint: string;
	onChange: (size: string) => void;
}

const SizeField = ({ sizes, chosen, hint, onChange }: ISizeFieldProps) => (
	<SelectField
		label="Size"
		value={chosen.id}
		options={sizes.map(({ id, label, isPossible }) => ({
			value: id,
			label,
			disabled: !isPossible,
		}))}
		onChange={onChange}
		hint={hint}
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
	const { format, png, video, gif } = choices;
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
			page: () => making.savePage(),
		})[format]();
	const preview = sizeAt(gradient, PREVIEW / Math.max(gradient.width, gradient.height));
	const factsOf = {
		png: ["Without loss, as it's seen right now"],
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
				label: "Copy as PNG",
				icon: "copy",
				onClick: () => void making.copy(pngSize.scale),
				disabledReason: isBusy
					? "An export is running"
					: format === "png"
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
									hint="Drawn anew at this size, so larger is sharper too."
									onChange={(size) => onChoose({ ...choices, png: { size } })}
								/>
							)}

							{format === "video" && (
								<>
									<SizeField
										sizes={videos}
										chosen={videoSize}
										hint="Drawn anew at this size, so larger is sharper too. The largest takes a few minutes."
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
										hint="How many times the loop plays in the video. Its end meets its start."
									/>
								</>
							)}

							{format === "gif" && (
								<>
									<SizeField
										sizes={gifs}
										chosen={gifSize}
										hint="A GIF is heavy: twice as wide is about four times the file."
										onChange={(size) => onChoose({ ...choices, gif: { ...gif, size } })}
									/>

									<SelectField
										label="Quality"
										value={gif.quality}
										options={[...GIF_QUALITIES]}
										onChange={(quality) => onChoose({ ...choices, gif: { ...gif, quality } })}
										hint="A GIF has only 256 colors. The highest quality hides the steps between them with fine grain, which makes the file about a third larger."
									/>

									<RateField
										format="gif"
										rate={gif.rate}
										onChange={(rate) => onChoose({ ...choices, gif: { ...gif, rate } })}
									/>
								</>
							)}

							{format === "page" && (
								<p className={styles.about}>
									One small file that plays the gradient in any browser. It's drawn as it plays, so
									it's sharp at any size.
								</p>
							)}
						</ExportFields>
					</div>
				</TabPanel>
			</Tabs>
		</Dialog>
	);
};
