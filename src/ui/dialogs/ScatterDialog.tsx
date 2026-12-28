import { useEffect, useState } from "react";

import { setOverlay } from "#/editor/canvas/toolOverlay";
import {
	canScatterInside,
	type IScatterOptions,
	scatterDots,
	scatterSpots,
	scatterTarget,
} from "#/editor/commands/scatter";
import { useEditor } from "#/editor/store/store";

import { Button, Dialog, Field, NumberField, SegmentedField } from "../kit";

const ScatterForm = ({ onClose }: { onClose: () => void }) => {
	const [target] = useState(scatterTarget);
	const hasArea = target ? canScatterInside(target) : false;
	const [place, setPlace] = useState<IScatterOptions["place"]>(hasArea ? "inside" : "along");
	const [dotCount, setDotCount] = useState(120);
	const [spread, setSpread] = useState(24);
	const [sizeCount, setSizeCount] = useState(1);
	const [seed, setSeed] = useState(1);
	const options: IScatterOptions = { place, dotCount, spread, sizeCount, seed };
	// Where the dots would land is drawn over the artwork as the settings change.
	useEffect(() => {
		setOverlay({ dots: scatterSpots({ place, dotCount, spread, sizeCount, seed }) });

		return () => setOverlay({ dots: [] });
	}, [place, dotCount, spread, sizeCount, seed]);

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title="Scatter dots"
			showsArtwork
			closeLabel="Cancel"
			confirm={{
				label: "Scatter",
				disabled: target === null,
				onConfirm: () => scatterDots(options),
			}}
		>
			<SegmentedField
				label="Place"
				value={place}
				options={[
					{ value: "along", label: "Along line" },
					{ value: "inside", label: "Inside", disabled: !hasArea },
				]}
				onChange={setPlace}
			/>

			<NumberField
				label="Dots"
				value={dotCount}
				min={1}
				max={2000}
				step={10}
				onChange={(value) => setDotCount(Math.round(value))}
			/>

			<NumberField
				label="Spread"
				hint="How far to either side of the line dots land."
				disabled={place === "inside"}
				value={spread}
				min={0}
				max={2000}
				step={1}
				suffix="px"
				onChange={setSpread}
			/>

			<NumberField
				label="Sizes"
				hint="How many sizes the dots come in, around the brush's dot size. Each size is a layer of its own."
				value={sizeCount}
				min={1}
				max={4}
				step={1}
				onChange={(value) => setSizeCount(Math.round(value))}
			/>

			<Field label="Throw" hint="Another throw of the same dots.">
				<Button size="sm" onClick={() => setSeed(seed + 1)}>
					Shuffle
				</Button>
			</Field>
		</Dialog>
	);
};

/** Object → Scatter dots: many dots along the selected shape's line, or inside it. */
export const ScatterDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "scatter");
	const setDialog = useEditor((s) => s.setDialog);

	// Mounted only while open, so it starts from the same values every time.
	return isOpen ? <ScatterForm onClose={() => setDialog(null)} /> : null;
};
