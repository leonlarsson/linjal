import { useEffect, useRef, useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { notify } from "#/editor/asking/toasts";
import { composedIn } from "#/editor/gradients/composed";
import { nameOfGradient } from "#/editor/gradients/readyGradients";
import type { ITimeLapse } from "#/editor/gradients/timeLapse";
import { downloadBlob, fileNameOf } from "#/lib/download";
import { type ISize, sizeInWords } from "#/lib/size";
import { type IZippedFile, zipOf } from "#/lib/zip";
import type { TVideoQuality } from "#/render/exports/formats";
import { gradientLoop, gradientPicture } from "#/render/gradients/gradientFiles";
import type { ISongPart } from "#/render/gradients/gradientFilm";
import { gradientCode, gradientWebPage, type IWebOptions } from "#/render/gradients/gradientPages";
import type { ISeenNow } from "#/render/gradients/liveGradient";

import { useDone } from "../../kit";

/** The least grain that hides the steps between a GIF's colors. */
const GIF_GRAIN = 0.15;

/** How closely a JPG or WebP is kept when a small file is wanted. */
const SMALLER = 0.82;

interface IPictureWanted {
	scale: number;
	kind: "png" | "jpeg" | "webp";
	quality: "highest" | "small";
}

interface ISetWanted extends Omit<IPictureWanted, "scale"> {
	sizes: (ISize & { name: string })[];
}

interface IVideoWanted {
	scale: number;
	quality: TVideoQuality;
	rate: number;
	loops: number;
	part?: ISongPart;
	lapse?: ITimeLapse | null;
}

interface IGifWanted {
	scale: number;
	quality: "highest" | "small";
	rate: number;
	lapse?: ITimeLapse | null;
}

const endingOf = (kind: IPictureWanted["kind"]) => (kind === "jpeg" ? "jpg" : kind);

const keptAs = ({ kind, quality }: Omit<IPictureWanted, "scale">) => ({
	type: `image/${kind}` as const,
	quality: quality === "small" ? SMALLER : 1,
});

/** Makes a gradient's files, saves or copies them, and can be stopped. */
export const useMakingGradient = (
	gradient: TGradient,
	{ time, heard }: ISeenNow,
	onClose: () => void,
) => {
	const [progress, setProgress] = useState<number | null>(null);
	const stopper = useRef<AbortController | null>(null);
	// Taken off the page while it's at work, it goes no further.
	useEffect(() => () => stopper.current?.abort(), []);
	const { isDone, markDone } = useDone();
	const [isCopying, setIsCopying] = useState(false);
	const name = nameOfGradient(gradient);
	// A song may have it larger, lighter and in waves just now.
	const still = { gradient, time, ...heard };

	/** Makes a file and saves it; the dialog closes once that's done, unless it failed. */
	const save = async (make: (signal: AbortSignal) => Promise<Blob>, ending: string) => {
		const stop = new AbortController();
		stopper.current = stop;
		setProgress(0);

		try {
			const blob = await make(stop.signal);

			// Some can't be stopped halfway, but they needn't be saved.
			stop.signal.throwIfAborted();
			const file = `${fileNameOf(name)}.${blob.type.includes("webm") ? "webm" : ending}`;
			downloadBlob(blob, file);
			notify(`Exported ${file}`, sizeInWords(blob.size), "success");
			onClose();
		} catch {
			if (!stop.signal.aborted) {
				notify("Export failed", "Try a smaller size.", "error");
			}
		}

		setProgress(null);
	};

	return {
		progress,
		isBusy: progress !== null,
		isCopying,
		isCopied: isDone(),
		stop: () => stopper.current?.abort(),
		savePicture: ({ scale, ...wanted }: IPictureWanted) =>
			save(
				() => gradientPicture(still.gradient, { ...still, ...keptAs(wanted), scale }),
				endingOf(wanted.kind),
			),
		/** One picture of each size, all in one file. */
		saveSet: ({ sizes, ...wanted }: ISetWanted) =>
			save(async (signal) => {
				const files: IZippedFile[] = [];

				for (const [i, size] of sizes.entries()) {
					signal.throwIfAborted();
					const made = composedIn(still.gradient, size);
					const blob = await gradientPicture(made, { ...still, ...keptAs(wanted), scale: 1 });
					const title = fileNameOf(`${name} ${size.name} ${size.width}x${size.height}`);
					files.push({ name: `${title}.${endingOf(wanted.kind)}`, blob });
					setProgress((i + 1) / sizes.length);
				}

				return zipOf(files);
			}, "zip"),
		saveVideo: ({ rate, ...wanted }: IVideoWanted) =>
			save(
				(signal) =>
					gradientLoop("video", gradient, {
						...wanted,
						framesPerSecond: rate,
						onProgress: setProgress,
						signal,
					}),
				"mp4",
			),
		saveGif: ({ scale, quality, rate, lapse }: IGifWanted) => {
			const grainFor = ({ grain }: { grain: number }) =>
				quality === "small" ? 0 : Math.max(grain, GIF_GRAIN);
			const grained = (one: TGradient) => ({
				...one,
				grain: grainFor(one),
				others: one.others.map((other) => ({ ...other, grain: grainFor(other) })),
			});

			return save(
				(signal) =>
					gradientLoop("gif", grained(gradient), {
						scale,
						framesPerSecond: rate,
						lapse: lapse && { ...lapse, made: grained(lapse.made) },
						onProgress: setProgress,
						signal,
					}),
				"gif",
			);
		},
		savePage: (options: IWebOptions) =>
			save(() => gradientWebPage(gradient, name, options), "html"),
		copyCode: async (options: IWebOptions) => {
			try {
				// Given as a promise, or Safari takes the click for spent by the time it's made.
				const code = gradientCode(gradient, options).then(
					(text) => new Blob([text], { type: "text/plain" }),
				);
				await navigator.clipboard.write([new ClipboardItem({ "text/plain": code })]);
				markDone();
			} catch {
				notify("Couldn't copy the code", "Export the web page instead.", "error");
			}
		},
		copy: async (scale: number) => {
			setIsCopying(true);

			try {
				// Given as a promise, or Safari takes the click for spent by the time it's made.
				const picture = gradientPicture(still.gradient, { ...still, scale });
				await navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]);
				markDone();
			} catch {
				notify("Couldn't copy the picture", "Export it as a PNG instead.", "error");
			}

			setIsCopying(false);
		},
	};
};
