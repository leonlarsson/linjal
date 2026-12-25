import { formatForDisplay } from "@tanstack/react-hotkeys";
import { useState } from "react";

import { savedSizeOf, type TOverprint } from "#/doc/overprint";
import { APP_NAME } from "#/lib/app";
import { copyAsPng } from "#/render/copyPng";
import { fitsInCanvas } from "#/render/exports";

import { ExportDocDialog } from "../ExportDialog";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger, useDialogInFront } from "../kit";
import { SupportMenuItem } from "../SupportLink";
import { usePrintKey } from "../usePrintKey";

import { docToSave, usePrintSaving } from "./usePrintSaving";

const PNG_SCALES = [1, 2, 4];

interface IPrintExportMenuProps {
	print: TOverprint;
	isCompact?: boolean;
	/** About the app, last in the menu where the bar has no room for it. */
	onAbout?: () => void;
}

/** Export, a menu: PNG at three sizes, SVG, a copy for the clipboard, and on paper. */
export const PrintExportMenu = ({ print, isCompact, onAbout }: IPrintExportMenuProps) => {
	const { save, making, isDone, markDone } = usePrintSaving(print);
	const [isCopying, setIsCopying] = useState(false);
	const [isPrinting, setIsPrinting] = useState(false);
	const isMaking = isCopying || making !== null;
	const size = savedSizeOf(print);
	const docNow = () => docToSave(print);
	usePrintKey(useDialogInFront() === null ? () => setIsPrinting(true) : null);
	const copy = async () => {
		setIsCopying(true);
		if (await copyAsPng(docNow(), { time: 0 })) {
			markDone("export");
		}
		setIsCopying(false);
	};
	return (
		<>
			<Menu>
				<MenuTrigger
					button={{
						icon: "download",
						isDone: ["export", "png", "svg"].some(isDone),
						isBusy: isMaking,
						isCompact,
					}}
				>
					Export
				</MenuTrigger>

				<MenuPopup align="end">
					{PNG_SCALES.map((scale) => {
						const [width, height] = [size.width * scale, size.height * scale];
						const isPossible = fitsInCanvas(width, height);
						return (
							<MenuItem
								key={scale}
								label={scale === 1 ? "PNG" : `PNG at ${scale}×`}
								description={
									isPossible ? `${width} × ${height} px` : "Larger than a browser can make"
								}
								disabled={!isPossible}
								onClick={() => void save("png", scale)}
							/>
						);
					})}

					<MenuSeparator />

					<MenuItem
						label="SVG"
						description="Lines and shapes, sharp at any size"
						onClick={() => void save("svg")}
					/>

					<MenuItem
						label="Copy as PNG"
						description="To paste into a chat or another app"
						onClick={() => void copy()}
					/>

					<MenuSeparator />

					<MenuItem
						label="Print…"
						description="PDF, or your printer, on paper of any size"
						shortcut={formatForDisplay("Mod+P")}
						onClick={() => setIsPrinting(true)}
					/>

					<MenuSeparator />

					<SupportMenuItem />

					{onAbout && <MenuItem label={`About ${APP_NAME}`} onClick={onAbout} />}
				</MenuPopup>
			</Menu>

			{isPrinting && (
				<ExportDocDialog
					doc={docNow()}
					time={0}
					wants="print"
					onClose={() => setIsPrinting(false)}
				/>
			)}
		</>
	);
};
