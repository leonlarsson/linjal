import { useRef, useState } from "react";

import type { TGradient } from "#/doc/gradients/gradientSchema";
import { notify } from "#/editor/asking/toasts";
import { nameOfGradient } from "#/editor/gradients/readyGradients";
import { downloadBlob, fileNameOf } from "#/lib/download";
import {
	canMakeGradient,
	gradientLoop,
	gradientPng,
	gradientWebPage,
} from "#/render/gradients/gradientFiles";

import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger, useDone } from "../kit";
import { SupportMenuItem } from "../shell/SupportLink";

const PNG_SCALES = [1, 2, 4];

/** A film is no wider than what most play, and a GIF, which is heavy, a good deal less. */
const FILM_SIDE = 1920;
const GIF_SIDE = 480;

const ENDINGS = { video: "mp4", gif: "gif" };

interface IGradientExportMenuProps {
	gradientNow: () => TGradient;
	/** How far round its loop it's shown, 0 to 1: a still one is made as it's seen. */
	timeNow: () => number;
	size: { width: number; height: number };
	isCompact?: boolean;
	variant?: "secondary" | "soft";
}

const scaleFor = ({ width, height }: TGradient, side: number) =>
	Math.min(side / Math.max(width, height), 1);

/** Export: the gradient as it's seen, its loop, or a page of its own that plays it. */
export const GradientExportMenu = ({
	gradientNow,
	timeNow,
	size,
	isCompact,
	variant,
}: IGradientExportMenuProps) => {
	const { isDone, markDone } = useDone();
	const [share, setShare] = useState<number | null>(null);
	const making = useRef<AbortController | null>(null);
	const make = async (what: string, work: (signal: AbortSignal) => Promise<void>) => {
		const stop = new AbortController();
		making.current = stop;
		setShare(0);

		try {
			await work(stop.signal);
			markDone("export", `${what} saved`);
		} catch {
			if (!stop.signal.aborted) {
				notify(`Couldn't make the ${what}`, "Try a smaller size.", "error");
			}
		}

		making.current = null;
		setShare(null);
	};
	const nameNow = () => nameOfGradient(gradientNow());
	const savePng = (scale: number) =>
		make("PNG", async () => {
			downloadBlob(
				await gradientPng(gradientNow(), scale, timeNow()),
				`${fileNameOf(nameNow())}.png`,
			);
		});
	const saveLoop = (format: "video" | "gif") =>
		make(format === "gif" ? "GIF" : "video", async (signal) => {
			// Grain is another in every frame, which makes a GIF many times larger.
			const gradient = { ...gradientNow(), ...(format === "gif" && { grain: 0 }) };
			const blob = await gradientLoop(format, gradient, {
				scale: scaleFor(gradient, format === "gif" ? GIF_SIDE : FILM_SIDE),
				onProgress: setShare,
				signal,
			});
			const ending = blob.type.includes("webm") ? "webm" : ENDINGS[format];
			downloadBlob(blob, `${fileNameOf(nameNow())}.${ending}`);
		});
	const copy = () =>
		make("PNG", async () => {
			// Given as a promise, or Safari takes the click for spent by the time it's made.
			const picture = gradientPng(gradientNow(), 1, timeNow());
			await navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]);
			notify("Copied as PNG", "Paste it into a chat or another app.");
		});
	const isMaking = share !== null;

	return (
		<Menu>
			<MenuTrigger
				button={{
					icon: "download",
					isDone: isDone("export"),
					isCompact,
					variant,
				}}
			>
				{share !== null && share > 0 ? `${Math.round(share * 100)}%` : "Export"}
			</MenuTrigger>

			<MenuPopup align="end">
				{isMaking && (
					<>
						<MenuItem label="Stop" icon="stop" onClick={() => making.current?.abort()} />

						<MenuSeparator />
					</>
				)}

				{PNG_SCALES.map((scale) => {
					const [width, height] = [size.width * scale, size.height * scale];
					const isPossible = canMakeGradient(width, height);

					return (
						<MenuItem
							key={scale}
							label={scale === 1 ? "PNG" : `PNG at ${scale}×`}
							description={isPossible ? `${width} × ${height} px` : "Larger than a browser can make"}
							disabled={!isPossible || isMaking}
							onClick={() => void savePng(scale)}
						/>
					);
				})}

				<MenuItem
					label="Copy as PNG"
					description="To paste into a chat or another app"
					disabled={isMaking}
					onClick={() => void copy()}
				/>

				<MenuSeparator />

				<MenuItem
					label="Video"
					description="One loop of it, moving"
					disabled={isMaking}
					onClick={() => void saveLoop("video")}
				/>

				<MenuItem
					label="GIF"
					description="The same, small, for where a video can't go"
					disabled={isMaking}
					onClick={() => void saveLoop("gif")}
				/>

				<MenuItem
					label="Web page"
					description="One file that plays it, sharp at any size"
					disabled={isMaking}
					onClick={() => {
						const name = nameNow();
						downloadBlob(gradientWebPage(gradientNow(), name), `${fileNameOf(name)}.html`);
						markDone("export", "Web page saved");
					}}
				/>

				<MenuSeparator />

				<SupportMenuItem />
			</MenuPopup>
		</Menu>
	);
};
