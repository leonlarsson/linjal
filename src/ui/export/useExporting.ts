import { useEffect, useRef, useState } from "react";

import { notify } from "#/editor/asking/toasts";
import { downloadBlob, fileNameOf } from "#/lib/download";
import { sizeInWords } from "#/lib/size";
import { exportDoc } from "#/render/exports";
import { copyAsPng } from "#/render/exports/copyPng";
import { rememberExportFormat } from "#/render/exports/exportFormat";
import { fileExtensionOf } from "#/render/exports/formats";
import { rememberPrintSettings } from "#/render/exports/printSettings";

import { useDone } from "../kit";

import type { TExportChoices } from "./useExportChoices";

/** Makes the file that's been chosen, saves, prints or copies it, and can be stopped. */
export const useExporting = (
	{
		whole,
		doc,
		format,
		isPrint,
		scale,
		time,
		speed,
		range,
		loops,
		quality,
		print,
		realWidth,
		isRealPng,
		realSize: { dotsPerInch },
		rates,
		rate,
	}: TExportChoices,
	onClose: () => void,
) => {
	const [progress, setProgress] = useState<number | null>(null);
	const stopper = useRef<AbortController | null>(null);
	// Taken off the page while it exports, it goes no further.
	useEffect(() => () => stopper.current?.abort(), []);
	const { isDone, markDone } = useDone();
	const [isCopying, setIsCopying] = useState(false);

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

	const copy = async () => {
		setIsCopying(true);

		if (await copyAsPng(whole, { time, scale })) {
			markDone();
		}

		setIsCopying(false);
	};

	return {
		progress,
		isBusy: progress !== null,
		stop: () => stopper.current?.abort(),
		make,
		run,
		copy,
		isCopying,
		isCopied: isDone(),
	};
};
