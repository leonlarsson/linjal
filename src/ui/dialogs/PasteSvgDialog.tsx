import { useState } from "react";

import { svgInText } from "#/doc/svg/svgText";
import { importSvgCode } from "#/editor/importing";
import { useEditor } from "#/editor/store/store";

import { Dialog, Hint, TextAreaField } from "../kit";

const PasteSvgForm = ({ onClose }: { onClose: () => void }) => {
	const [code, setCode] = useState("");
	const isSvg = svgInText(code) !== null;

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title="Paste SVG code"
			closeLabel="Cancel"
			confirm={{
				label: "Import",
				disabled: !isSvg,
				onConfirm: () => {
					void importSvgCode(code);
				},
			}}
		>
			<TextAreaField
				label="SVG code"
				value={code}
				onChange={setCode}
				placeholder={'<svg viewBox="0 0 24 24">…</svg>'}
				rowCount={10}
				startsFocused
				isCode
			/>

			{code.trim() !== "" && !isSvg && <Hint>No SVG found in this text.</Hint>}
		</Dialog>
	);
};

/** File → Paste SVG code: a box for SVG as text, for when it isn't a file. */
export const PasteSvgDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "pasteSvg");
	const setDialog = useEditor((s) => s.setDialog);

	// Mounted only while open, so it starts empty every time.
	return isOpen ? <PasteSvgForm onClose={() => setDialog(null)} /> : null;
};
