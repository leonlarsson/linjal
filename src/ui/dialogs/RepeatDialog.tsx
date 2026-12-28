import { useEffect, useState } from "react";

import { setOverlay } from "#/editor/canvas/toolOverlay";
import {
	type IRepeatOptions,
	repeatLive,
	repeatPreview,
	repeatSelection,
} from "#/editor/commands/repeat";
import { useEditor } from "#/editor/store/store";

import { Dialog, NumberField, SegmentedField, SwitchField, VectorField } from "../kit";

const ARRANGEMENTS: { value: IRepeatOptions["arrangement"]; label: string }[] = [
	{ value: "around", label: "Around" },
	{ value: "row", label: "Row" },
];

const RepeatForm = ({ onClose }: { onClose: () => void }) => {
	const width = useEditor((s) => s.doc.width);
	const height = useEditor((s) => s.doc.height);
	const [arrangement, setArrangement] = useState<IRepeatOptions["arrangement"]>("around");
	const [totalCount, setTotalCount] = useState(6);
	// Round the middle of the artboard until told otherwise.
	const [center, setCenter] = useState<[number, number]>([width / 2, height / 2]);
	const [turnsCopies, setTurnsCopies] = useState(true);
	const [step, setStep] = useState<[number, number]>([40, 0]);
	const [linksCopies, setLinksCopies] = useState(false);
	const [staysLive, setStaysLive] = useState(false);
	const options: IRepeatOptions = {
		arrangement,
		totalCount,
		center,
		turnsCopies,
		step,
		linksCopies,
	};
	const [centerX, centerY] = center;
	const [stepX, stepY] = step;
	// Where the copies would go is drawn over the artwork as the settings change.
	useEffect(() => {
		setOverlay({
			lines: repeatPreview({
				arrangement,
				totalCount,
				center: [centerX, centerY],
				turnsCopies,
				step: [stepX, stepY],
				linksCopies: false,
			}),
		});

		return () => setOverlay({ lines: [] });
	}, [arrangement, totalCount, centerX, centerY, turnsCopies, stepX, stepY]);

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title="Repeat"
			showsArtwork
			closeLabel="Cancel"
			confirm={{
				label: "Repeat",
				onConfirm: () => (staysLive ? repeatLive(options) : repeatSelection(options)),
			}}
		>
			<SegmentedField
				label="Arrange"
				value={arrangement}
				options={ARRANGEMENTS}
				onChange={setArrangement}
			/>

			<NumberField
				label="Count"
				hint="How many there are in the end, with what's selected."
				value={totalCount}
				min={2}
				max={64}
				step={1}
				onChange={(value) => setTotalCount(Math.round(value))}
			/>

			<VectorField
				label="Center"
				hint="The point the copies go round."
				disabled={arrangement !== "around"}
				value={center}
				step={1}
				onChange={([x, y]) => setCenter([x, y])}
			/>

			<SwitchField
				label="Turn copies"
				hint="Each copy is turned as it goes round. Off, they all stay the same way up."
				disabled={arrangement !== "around"}
				checked={turnsCopies}
				onChange={setTurnsCopies}
			/>

			<VectorField
				label="Step"
				hint="From one copy to the next."
				disabled={arrangement !== "row"}
				value={step}
				step={1}
				onChange={([x, y]) => setStep([x, y])}
			/>

			<SwitchField
				label="Stays live"
				hint="The copies are stamps along a circle or a line, so the count, spacing and turn can be changed after, in its Stamps."
				checked={staysLive}
				onChange={setStaysLive}
			/>

			<SwitchField
				label="Link copies"
				hint="The copies stay one drawing: a change to the points, colors, stroke or effects of one shows in all. Each keeps its own position, rotation and scale."
				disabled={staysLive}
				checked={staysLive || linksCopies}
				onChange={setLinksCopies}
			/>
		</Dialog>
	);
};

/** Object → Repeat: copies of what's selected round a point or in a row. */
export const RepeatDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "repeat");
	const setDialog = useEditor((s) => s.setDialog);

	// Mounted only while open, so it starts from the same values every time.
	return isOpen ? <RepeatForm onClose={() => setDialog(null)} /> : null;
};
