import { useHotkey } from "@tanstack/react-hotkeys";
import { useRef } from "react";

import { type TGuide } from "#/doc/schema";
import { setGuidePosition } from "#/editor/commands/guides";
import { useEditor } from "#/editor/store/store";

import { Dialog, NumberField } from "../kit";

const GuidePositionForm = ({ guide, onClose }: { guide: TGuide; onClose: () => void }) => {
	const body = useRef<HTMLDivElement>(null);
	// The guide moves as its position is typed, so Enter has nothing left to do but close.
	useHotkey("Enter", onClose, {
		target: body,
		ignoreInputs: false,
		meta: { name: "Close the guide's position" },
	});

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title="Guide position"
			showsArtwork
		>
			<div ref={body}>
				<NumberField
					label={guide.axis === "vertical" ? "From left" : "From top"}
					value={guide.position}
					suffix="px"
					hint={`How far the guide is from the artboard's ${guide.axis === "vertical" ? "left" : "top"} edge.`}
					startsFocused
					onChange={(position) => setGuidePosition(guide.id, position)}
				/>
			</div>
		</Dialog>
	);
};

/** A double click on a guide: where it is, typed. */
export const GuidePositionDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "guidePosition");
	const guide = useEditor((s) => s.doc.guides.find((one) => one.id === s.typedGuideId));
	const onClose = () => {
		useEditor.getState().endCoalescing();
		useEditor.setState({ dialog: null, typedGuideId: null });
	};

	return isOpen && guide ? <GuidePositionForm guide={guide} onClose={onClose} /> : null;
};
