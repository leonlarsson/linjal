import { useEffect, useState } from "react";

import type { TStroke } from "#/doc/schema/look";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { offsetPreview, offsetSelection } from "#/editor/commands/combining";
import { useEditor } from "#/editor/store/store";

import { Dialog, NumberField, SegmentedField, SwitchField } from "../kit";

const JOINS: { value: TStroke["join"]; label: string }[] = [
	{ value: "round", label: "Round" },
	{ value: "miter", label: "Miter" },
	{ value: "bevel", label: "Bevel" },
];

const OffsetForm = ({ onClose }: { onClose: () => void }) => {
	const [distance, setDistance] = useState(10);
	const [join, setJoin] = useState<TStroke["join"]>("round");
	const [keepsOriginal, setKeepsOriginal] = useState(true);
	// The outline it would make is drawn over the artwork as the settings change.
	useEffect(() => {
		setOverlay({ curves: offsetPreview(distance, join) });

		return () => setOverlay({ curves: [] });
	}, [distance, join]);

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title="Offset path"
			showsArtwork
			closeLabel="Cancel"
			confirm={{
				label: "Offset",
				disabled: distance === 0,
				onConfirm: () => offsetSelection(distance, join, keepsOriginal),
			}}
		>
			<NumberField
				label="Distance"
				value={distance}
				min={-2000}
				max={2000}
				step={1}
				suffix="px"
				hint="How far the outline moves out. A negative distance moves it in."
				onChange={setDistance}
			/>

			<SegmentedField label="Corners" value={join} options={JOINS} onChange={setJoin} />

			<SwitchField
				label="Keep original"
				checked={keepsOriginal}
				hint="The offset is a new shape. Off, it replaces the selected one."
				onChange={setKeepsOriginal}
			/>
		</Dialog>
	);
};

/** Object → Offset path: how far, with which corners, and whether the original stays. */
export const OffsetDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "offset");
	const setDialog = useEditor((s) => s.setDialog);

	// Mounted only while open, so it starts from the same values every time.
	return isOpen ? <OffsetForm onClose={() => setDialog(null)} /> : null;
};
