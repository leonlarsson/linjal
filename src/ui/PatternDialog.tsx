import { useEffect, useState } from "react";

import { DEFAULT_PATTERN } from "#/doc/patterns";
import {
	applyPattern,
	askedPatternTarget,
	outlineForPattern,
	patternPreview,
	startingPatternSettings,
	type TPatternSettings,
	type TPatternTarget,
} from "#/editor/patterns";
import { useEditor } from "#/editor/store";

import { Dialog, SegmentedField, SwitchField } from "./kit";
import { PatternSettings } from "./PatternSettings";

import styles from "./PatternDialog.module.css";

const TARGETS: { value: TPatternTarget; label: string }[] = [
	{ value: "artboard", label: "Artboard" },
	{ value: "selection", label: "Box" },
	{ value: "outline", label: "Inside" },
];

const PatternForm = ({ onClose }: { onClose: () => void }) => {
	const palette = useEditor((s) => s.doc.palette);
	const groupId = useEditor((s) => s.patternGroupId);
	const kept = useEditor((s) => s.doc.groups.find((group) => group.id === groupId)?.pattern);
	const hasSelection = useEditor((s) => s.selection.shapeIds.length > 0);
	// Read as the selection changes, which is all that can change it while this is open.
	const hasOutline = useEditor((s) => s.selection.shapeIds.length === 1) && !!outlineForPattern();
	const setPreview = useEditor((s) => s.setPreview);
	const [settings, setSettings] = useState<TPatternSettings>(() => {
		if (kept) {
			const { box: _box, ...own } = kept;
			return { ...DEFAULT_PATTERN, ...own };
		}
		return startingPatternSettings();
	});
	const [wanted, setTarget] = useState<TPatternTarget>(askedPatternTarget);
	const [isBehind, setIsBehind] = useState(false);
	const target =
		wanted === "outline" && !hasOutline
			? "artboard"
			: wanted === "selection" && !hasSelection
				? "artboard"
				: wanted;
	const isChanging = !!kept && !!groupId;
	const place = { target, isBehind, groupId: isChanging ? groupId : null };
	// What it would make is drawn on the artwork as the settings change.
	useEffect(() => {
		setPreview(
			patternPreview(settings, { target, isBehind, groupId: isChanging ? groupId : null }),
		);
		return () => setPreview(null);
	}, [settings, target, isBehind, groupId, isChanging, setPreview]);
	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			title={isChanging ? "Change pattern" : "Generate pattern"}
			showsArtwork
			closeLabel="Cancel"
			confirm={{
				label: isChanging ? "Update" : "Add",
				onConfirm: () => applyPattern(settings, place),
			}}
		>
			{/* Its own column, so the dialog's body scrolls it instead of squeezing its fields. */}
			<div className={styles.settings}>
				<PatternSettings
					settings={settings}
					onChange={setSettings}
					swatches={palette}
					before={
						<SegmentedField
							label="Fills"
							hint={
								isChanging
									? "A pattern keeps the place it was made for."
									: "The whole artboard, the box around what's selected, or the inside of the one selected shape, which then masks it."
							}
							value={target}
							options={TARGETS.map((one) => {
								// Each greyed place says why in its tooltip.
								const disabledReason =
									isChanging && one.value !== target
										? "A pattern keeps the place it was made for. Generate a new one to fill another."
										: one.value === "selection" && !hasSelection
											? "Select something on the canvas first."
											: one.value === "outline" && !hasOutline
												? "Select one closed shape on the canvas first."
												: undefined;
								return { ...one, disabled: !!disabledReason, disabledReason };
							})}
							onChange={setTarget}
						/>
					}
					after={
						<SwitchField
							label="Behind"
							hint="Puts it under everything else, as a background. Off, it goes on top."
							checked={isBehind}
							disabled={isChanging}
							onChange={setIsBehind}
						/>
					}
				/>
			</div>
		</Dialog>
	);
};

/** Object → Generate pattern: a mesh, layers or strewn shapes from settings, shown on the artwork first. */
export const PatternDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "pattern");
	// Mounted only while open, so it starts from the same values every time.
	return isOpen ? (
		<PatternForm onClose={() => useEditor.setState({ dialog: null, patternGroupId: null })} />
	) : null;
};
