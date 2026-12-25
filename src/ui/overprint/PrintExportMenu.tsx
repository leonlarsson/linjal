import { formatForDisplay } from "@tanstack/react-hotkeys";
import { useState } from "react";

import { docOfOverprint, type TOverprint } from "#/doc/overprint";
import { nameOfOverprint } from "#/editor/overprints";
import { notify } from "#/editor/toasts";
import { downloadBlob, fileNameOf } from "#/lib/download";
import { copyAsPng } from "#/render/copyPng";
import { exportDoc, fitsInCanvas } from "#/render/exports";

import { ExportDocDialog } from "../ExportDialog";
import {
	Menu,
	MenuItem,
	MenuPopup,
	MenuSeparator,
	MenuTrigger,
	useDialogInFront,
	useDone,
} from "../kit";
import { SupportMenuItem } from "../SupportLink";
import { usePrintKey } from "../usePrintKey";

const PNG_SCALES = [1, 2, 4];

interface IPrintExportMenuProps {
	print: TOverprint;
	isCompact?: boolean;
}

/** Export, a menu: PNG at three sizes, SVG, a copy for the clipboard, and on paper. */
export const PrintExportMenu = ({ print, isCompact }: IPrintExportMenuProps) => {
	const { isDone, markDone } = useDone();
	const [isMaking, setIsMaking] = useState(false);
	const [isPrinting, setIsPrinting] = useState(false);
	const docNow = () => ({ ...docOfOverprint(print), name: nameOfOverprint(print) });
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
					button={{ icon: "download", isDone: isDone("export"), isBusy: isMaking, isCompact }}
				>
					Export
				</MenuTrigger>

				<MenuPopup align="end">
					{PNG_SCALES.map((scale) => {
						const [width, height] = [print.width * scale, print.height * scale];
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
