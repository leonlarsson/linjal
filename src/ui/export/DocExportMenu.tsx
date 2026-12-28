import { formatForDisplay } from "@tanstack/react-hotkeys";
import { useState } from "react";

import { type TDoc } from "#/doc/schema";
import { notify } from "#/editor/asking/toasts";
import { downloadBlob, fileNameOf } from "#/lib/download";
import { exportDoc, fitsInCanvas } from "#/render/exports";
import { copyAsPng } from "#/render/exports/copyPng";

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

import { ExportDocDialog } from "./ExportDialog";

const PNG_SCALES = [1, 2, 4];

interface IDocExportMenuProps {
	/** Makes what's exported, as a document with its name. */
	docNow: () => TDoc;
	size: { width: number; height: number };
	isCompact?: boolean;
	/** As a `Button`'s: an edge, unless another is asked for. */
	variant?: "secondary" | "soft";
}

/**
 * Export, a menu for a still picture: PNG at three sizes, SVG, a copy for the clipboard, and on
 * paper. Overprint's and Slice's.
 */
export const DocExportMenu = ({ docNow, size, isCompact, variant }: IDocExportMenuProps) => {
	const { isDone, markDone } = useDone();
	const [isMaking, setIsMaking] = useState(false);
	const [isPrinting, setIsPrinting] = useState(false);
	usePrintKey(useDialogInFront() === null ? () => setIsPrinting(true) : null);
	const save = async (format: "png" | "svg", scale = 1) => {
		setIsMaking(true);

		try {
			const doc = docNow();
			downloadBlob(
				await exportDoc(doc, { format, scale, time: 0 }),
				`${fileNameOf(doc.name)}.${format}`,
			);
			markDone("export", `${format.toUpperCase()} saved`);
		} catch {
			notify(`Couldn't make the ${format.toUpperCase()}`, "Try a smaller size.", "error");
		}

		setIsMaking(false);
	};
	const copy = async () => {
		setIsMaking(true);

		if (await copyAsPng(docNow(), { time: 0 })) {
			markDone("export");
		}

		setIsMaking(false);
	};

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
