import { formatForDisplay } from "@tanstack/react-hotkeys";
import { useState } from "react";

import { PATTERN_KINDS, variantOf } from "#/doc/patterns/kinds/kinds";
import { isRepeating } from "#/doc/patterns/shared/repeats";
import { type TDoc } from "#/doc/schema";
import { notify } from "#/editor/asking/toasts";
import { straightTileOf } from "#/editor/patterns/patternCss";
import { docOfPicture, type IPatternPicture, wholeSizeOf } from "#/editor/patterns/patternLink";
import { downloadBlob, fileNameOf } from "#/lib/download";
import { exportDoc, fitsInCanvas } from "#/render/exports";
import { copyAsCss } from "#/render/exports/copyCss";
import { copyAsPng } from "#/render/exports/copyPng";
import type { TWantedExport } from "#/render/exports/exportFormat";

import { ExportDocDialog } from "../export/ExportDialog";
import {
	Menu,
	MenuItem,
	MenuPopup,
	MenuSeparator,
	MenuTrigger,
	useDialogInFront,
	useDone,
} from "../kit";
import { SupportMenuItem } from "../shell/SupportLink";
import { usePrintKey } from "../shell/usePrintKey";

const PNG_SCALES = [1, 2, 4];

/** A canvas only goes so large: the PNG sizes past that are greyed in the Export menu. */
export const fitsInPng = (whole: { width: number; height: number }, scale: number) =>
	fitsInCanvas(whole.width * scale, whole.height * scale);

/** What a picture is called where it's listed or shown: the kind of pattern, or a grid. */
export const nameOfPicture = (picture: IPatternPicture) =>
	picture.grid.enabled
		? "Grid"
		: (PATTERN_KINDS.find((each) => each.id === picture.settings.kind)?.name ?? "Pattern");

interface IPatternExportMenuProps {
	picture: IPatternPicture;
	/** What the file is called, where the pattern has a name of its own; its kind without one. */
	name?: string;
	/** The moment a still is of, for a pattern that moves: the playhead. */
	time?: number;
	/** Its icon alone, where the bar has no room for the word. */
	isCompact?: boolean;
	/** As a `Button`'s: an edge, unless another is asked for. */
	variant?: "secondary" | "soft";
	/** Whether a loop can be saved from here: not where nothing is made to move. */
	hasAnimation?: boolean;
	/** Holds the picture's playing while the dialog is open, so it takes nothing from an export. */
	onHold: (isHeld: boolean) => void;
}

/**
 * Export, a menu of PNG at one, two or four times the size, SVG, Copy as CSS and Copy as PNG, on
 * the patterns page, a shared pattern's view and Explore alike. It turns while the picture is made and ticks once
 * it's saved or copied.
 */
export const PatternExportMenu = ({
	picture,
	name,
	time = 0,
	isCompact,
	variant,
	hasAnimation = true,
	onHold,
}: IPatternExportMenuProps) => {
	const { isDone, markDone } = useDone();
	const [isMaking, setIsMaking] = useState(false);
	const whole = wholeSizeOf(picture);
	const moves = !picture.grid.enabled && (picture.motion?.tracks.length ?? 0) > 0;
	const docNow = () => ({ ...docOfPicture(picture), ...(name && { name }) });
	// Paper and a moving pattern's loop are picked in the editor's own dialog, made for them.
	const [exported, setExported] = useState<{ doc: TDoc; wants: TWantedExport } | null>(null);
	const openDialog = (wants: TWantedExport) => {
		onHold(true);
		setExported({ doc: docNow(), wants });
	};
	usePrintKey(useDialogInFront() === null ? () => openDialog("print") : null);
	const save = async (format: "png" | "svg", scale = 1, doc: TDoc = docNow()) => {
		setIsMaking(true);

		try {
			const blob = await exportDoc(doc, { format, scale, time });
			downloadBlob(blob, `${fileNameOf(doc.name)}.${format}`);
			markDone("export", `${format.toUpperCase()} saved`);
		} catch {
			notify(`Couldn't make the ${format.toUpperCase()}`, "Try a smaller size.", "error");
		}

		setIsMaking(false);
	};
	const copy = async (copying: Promise<boolean>) => {
		setIsMaking(true);

		if (await copying) {
			markDone("export");
		}

		setIsMaking(false);
	};
	// One that repeats is exported as its tile; laid half a tile on, a straight one is two of them.
	const { settings, grid } = picture;
	const repeats = !grid.enabled && isRepeating({ ...settings, variant: variantOf(settings) });
	const straight =
		repeats && settings.repeatLayout !== "straight"
			? {
					width: whole.width * (settings.repeatLayout === "halfDrop" ? 2 : 1),
					height: whole.height * (settings.repeatLayout === "brick" ? 2 : 1),
				}
			: null;

	return (
		<>
			<Menu>
				<MenuTrigger
					button={{
						icon: "download",
						isDone: isDone("export"),
						isBusy: isMaking,
						isCompact,
						variant,
					}}
				>
					Export
				</MenuTrigger>

				<MenuPopup align="end">
					{PNG_SCALES.map((scale) => (
						<MenuItem
							key={scale}
							label={scale === 1 ? "PNG" : `PNG at ${scale}×`}
							description={
								fitsInPng(whole, scale)
									? `${repeats ? "One tile, " : ""}${whole.width * scale} × ${whole.height * scale} px`
									: "Larger than a browser can make"
							}
							disabled={!fitsInPng(whole, scale)}
							onClick={() => void save("png", scale)}
						/>
					))}

					<MenuSeparator />

					<MenuItem
						label="SVG"
						description={
							repeats ? "One tile, sharp at any size" : "Lines and shapes, sharp at any size"
						}
						onClick={() => void save("svg")}
					/>

					{straight && (
						<MenuItem
							label="PNG of a straight tile"
							description={
								fitsInPng(straight, 1)
									? `${straight.width} × ${straight.height} px, for what lays tiles in a grid`
									: "Larger than a browser can make"
							}
							disabled={!fitsInPng(straight, 1)}
							onClick={() =>
								void save("png", 1, {
									...straightTileOf(picture, time),
									name: name ?? nameOfPicture(picture),
								})
							}
						/>
					)}

					<MenuSeparator />

					<MenuItem
						label="Copy as CSS"
						description={
							repeats
								? "A background that repeats, to paste into a rule"
								: "A background, to paste into a rule"
						}
						onClick={() =>
							void copy(copyAsCss(picture, { name: name ?? nameOfPicture(picture), time }))
						}
					/>

					<MenuItem
						label="Copy as PNG"
						description={
							fitsInPng(whole, 1)
								? "To paste into a chat or another app"
								: "Larger than a browser can make"
						}
						disabled={!fitsInPng(whole, 1)}
						onClick={() => void copy(copyAsPng(docNow(), { time }))}
					/>

					<MenuSeparator />

					<MenuItem
						label="Print…"
						description="PDF, or your printer, on paper of any size"
						shortcut={formatForDisplay("Mod+P")}
						onClick={() => openDialog("print")}
					/>

					{/* Greyed while it's still: Motion, in the settings, makes it move. */}
					{hasAnimation && (
						<MenuItem
							label="Export animation…"
							description={moves ? "GIF, video or animated SVG of the loop" : "Pick a motion first"}
							disabled={!moves}
							onClick={() => openDialog("animation")}
						/>
					)}

					<MenuSeparator />

					<SupportMenuItem />
				</MenuPopup>
			</Menu>

			{exported && (
				<ExportDocDialog
					doc={exported.doc}
					time={time}
					wants={exported.wants}
					onClose={() => {
						onHold(false);
						setExported(null);
					}}
				/>
			)}
		</>
	);
};
