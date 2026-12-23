import { useEffect, useMemo, useState } from "react";

import { motionOfGroup, STILL, settingsAt, withSettingsEdit } from "#/doc/patternMotion";
import { DEFAULT_PATTERN } from "#/doc/patterns";
import { setDialogUndo } from "#/editor/dialogUndo";
import { thrownWithWords } from "#/editor/names/throws";
import { DEFAULT_GRID } from "#/editor/patternLink";
import {
	applyPattern,
	askedPatternTarget,
	outlineForPattern,
	patternBox,
	patternPreview,
	startingPatternSettings,
	type TPatternSettings,
	type TPatternTarget,
} from "#/editor/patterns";
import { editor, useEditor } from "#/editor/store";
import { useWordsRead } from "#/editor/useWordsRead";

import { Dialog, SegmentedField, SwitchField } from "./kit";
import { PatternSettings } from "./PatternSettings";
import { usePictureHistory } from "./usePictureHistory";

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
	const startsFrom = (): TPatternSettings => {
		if (kept) {
			const { box: _box, ...own } = kept;
			return { ...DEFAULT_PATTERN, ...own };
		}
		return startingPatternSettings();
	};
	// How its settings are keyframed: the group's own, changed here and written back on Update.
	// The column shows the settings as they are at the playhead, as the inspector shows a shape.
	// Both are one picture, as on the patterns page, so they're undone and redone as there; its size
	// and grid say nothing here.
	const [opening] = useState(() => ({
		settings: startsFrom(),
		motion: {
			...(kept && groupId ? motionOfGroup(editor().doc, groupId) : STILL),
			duration: editor().doc.animation.duration,
		},
		grid: DEFAULT_GRID,
		width: 1,
		height: 1,
	}));
	const { picture, setPicture, undoneTo, redoneTo, undo, redo } = usePictureHistory(opening);
	const { settings, motion = STILL } = picture;
	// Ctrl+Z is for the pattern in hand while this is open, not for the drawing behind it.
	useEffect(() => {
		setDialogUndo({ undo, redo });
		return () => setDialogUndo(null);
	}, []);
	const time = useEditor((s) => s.time);
	const duration = useEditor((s) => s.doc.animation.duration);
	const loop = { ...motion, duration };
	const shown = useMemo(() => settingsAt(settings, loop, time), [settings, motion, duration, time]);
	const [wanted, setTarget] = useState<TPatternTarget>(askedPatternTarget);
	const [isBehind, setIsBehind] = useState(false);
	const target =
		wanted === "outline" && !hasOutline
			? "artboard"
			: wanted === "selection" && !hasSelection
				? "artboard"
				: wanted;
	const isChanging = !!kept && !!groupId;
	// Its words are drawn once their font is read; till then it can't be added without them.
	const canDraw = useWordsRead([settings]);
	const place = { target, isBehind, groupId: isChanging ? groupId : null };
	// What it would make is drawn on the artwork as the settings change.
	useEffect(() => {
		setPreview(
			patternPreview(settings, { target, isBehind, groupId: isChanging ? groupId : null }, loop),
		);
		return () => setPreview(null);
	}, [settings, motion, duration, target, isBehind, groupId, isChanging, setPreview, canDraw]);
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
			isColumn
			closeLabel="Cancel"
			confirm={{
				label: isChanging ? "Update" : "Add",
				disabled: !canDraw,
				onConfirm: () => applyPattern(settings, place, loop),
			}}
		>
			{/* Its own column, so the dialog's body scrolls it instead of squeezing its fields. */}
			<div className={styles.settings}>
				<PatternSettings
					settings={shown}
					onChange={(next) => {
						const edit = withSettingsEdit(settings, loop, shown, next, time);
						setPicture({ ...picture, settings: edit.settings, motion: edit.motion });
					}}
					moves={{
						motion: loop,
						base: settings,
						time,
						onChange: (next, base) =>
							setPicture({ ...picture, motion: next, settings: base ?? settings }),
						loopLengthOff: "In the editor, the timeline's Length is the loop's.",
					}}
					swatches={palette}
					randomWithWords={(worded, seed) => {
						const box = kept?.box ?? patternBox(target);
						return thrownWithWords(
							worded,
							{ width: box.maxX - box.minX, height: box.maxY - box.minY },
							seed,
						);
					}}
					undo={{ canUndo: !!undoneTo, canRedo: !!redoneTo, onUndo: undo, onRedo: redo }}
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
