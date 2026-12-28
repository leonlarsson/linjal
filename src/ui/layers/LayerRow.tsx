import { type IMotionKinds } from "#/doc/animation/pose";
import { mainColorOf } from "#/doc/look/paint/paintToCss";
import { type TShape } from "#/doc/schema/shape";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { dropInLayers } from "#/editor/commands/arranging";
import { renameShape, setShapeHidden, setShapeLocked } from "#/editor/commands/hiding";
import { NO_SELECTION, useEditor } from "#/editor/store/store";

import { Icon, IconButton, InlineText, releaseFocusAfterPointerClick, Tooltip } from "../kit";

import styles from "./LayersPanel.module.css";

/** Which row of the whole list one is, for a screen reader: only those in view are in the page. */
export interface IRowPlace {
	role: "listitem";
	"aria-posinset": number;
	"aria-setsize": number;
}

interface ILayerRowProps {
	shape: TShape;
	place: IRowPlace;
	/** How far down the list it is drawn, in px. */
	top: number;
	depth: number;
	/** The bottom shape of a clipped group: what's above it shows only inside it. */
	isMask: boolean;
	isLinked: boolean;
	isSelected: boolean;
	isRoundInHand: boolean;
	isEditing: boolean;
	motion: IMotionKinds;
	isRenaming: boolean;
	onRename: (isRenaming: boolean) => void;
	/** Where a dragged row would land: above or below this one. */
	dropSide: "above" | "below" | null;
	onDragOver: (side: "above" | "below" | null) => void;
}

export const draggedFrom = (data: string) => {
	const [kind, id] = data.split(":");

	if (!id) {
		return null;
	}

	return kind === "group" ? { groupId: id } : kind === "shape" ? { shapeId: id } : null;
};

/**
 * Marks at the end of a row.
 * A diamond where there are keyframes, and the inspector's sign for effects where some are on.
 * The place is kept when there are none, so the lock and the eye stay in one column down the list.
 */
export const MotionMarks = ({ motion, holder }: { motion: IMotionKinds; holder?: string }) => {
	if (!motion.hasKeyframes && !motion.hasEffects) {
		return <span className={styles.motion} aria-hidden="true" />;
	}

	const kinds = !motion.hasEffects
		? "Keyframes"
		: motion.hasKeyframes
			? "Keyframes and effects"
			: "Effects";
	const label = holder ? `${kinds} ${holder}` : kinds;

	return (
		<Tooltip label={label}>
			<span className={styles.motion} role="img" aria-label={label}>
				{motion.hasKeyframes && <Icon name="keyframeFilled" size={8} />}

				{motion.hasEffects && <Icon name="wand" size={10} />}
			</span>
		</Tooltip>
	);
};

export const LayerRow = ({
	shape,
	place,
	top,
	depth,
	isMask,
	isLinked,
	isSelected,
	isRoundInHand,
	isEditing,
	motion,
	isRenaming,
	onRename,
	dropSide,
	onDragOver,
}: ILayerRowProps) => {
	const select = useEditor((s) => s.select);
	const color = shape.stroke.enabled
		? mainColorOf(shape.stroke.paint)
		: shape.fill
			? mainColorOf(shape.fill)
			: null;
	// What a text says, beside its name, unless its name already is that.
	const said = shape.text?.content.replace(/\s+/g, " ").trim() ?? "";
	const words = said !== "" && said.toLowerCase() !== shape.name.trim().toLowerCase() ? said : null;

	return (
		<div
			className={styles.row}
			{...place}
			data-layer-row={shape.id}
			style={{ top, paddingLeft: 10 + depth * STEP_IN }}
			data-selected={(isSelected && !isRoundInHand) || undefined}
			data-hidden={shape.isHidden || undefined}
			data-drop={dropSide ?? undefined}
			onPointerEnter={() => setOverlay({ pointedIds: [shape.id] })}
			onPointerLeave={() => setOverlay({ pointedIds: [] })}
			draggable={!isRenaming}
			onDragStart={(event) => {
				event.dataTransfer.setData("text/plain", `shape:${shape.id}`);
				event.dataTransfer.effectAllowed = "move";
			}}
			onDragOver={(event) => {
				event.preventDefault();
				const box = event.currentTarget.getBoundingClientRect();
				onDragOver(event.clientY < box.top + box.height / 2 ? "above" : "below");
			}}
			onDragLeave={() => onDragOver(null)}
			onDrop={(event) => {
				event.preventDefault();
				const dragged = draggedFrom(event.dataTransfer.getData("text/plain"));
				onDragOver(null);

				if (dragged && dropSide) {
					dropInLayers(dragged, { besideShapeId: shape.id, side: dropSide });
				}
			}}
		>
			{shape.text ? (
				// Text says so by a letter in its colour, where other shapes have a dot.
				<span className={styles.letter} style={{ color: color ?? undefined }} aria-hidden="true">
					T
				</span>
			) : shape.pixels ? (
				<span className={styles.letter}>
					<Icon name="grid" size={10} />
				</span>
			) : (
				<span
					className={styles.chip}
					style={{ background: color ?? "transparent" }}
					data-none={color === null || undefined}
				/>
			)}

			{isRenaming ? (
				<InlineText
					label={`Name of ${shape.name}`}
					value={shape.name}
					startsFocused
					onChange={(name) => renameShape(shape.id, name)}
					onDone={() => onRename(false)}
				/>
			) : (
				<button
					type="button"
					className={styles.name}
					data-layer-name=""
					aria-pressed={isSelected}
					aria-keyshortcuts="F2"
					onClick={(event) => {
						releaseFocusAfterPointerClick(event);
						const { selection } = useEditor.getState();

						if (event.shiftKey || event.metaKey || event.ctrlKey) {
							const has = selection.shapeIds.includes(shape.id);
							select({
								...NO_SELECTION,
								shapeIds: has
									? selection.shapeIds.filter((id) => id !== shape.id)
									: [...selection.shapeIds, shape.id],
							});
						} else {
							select({ ...NO_SELECTION, shapeIds: [shape.id] });
						}
					}}
					onDoubleClick={() => onRename(true)}
				>
					{shape.name}

					{words !== null && (
						<span className={styles.words} data-layer-words="">
							{words}
						</span>
					)}
				</button>
			)}

			{isEditing && <span className={styles.tag}>editing</span>}

			{isMask && !isEditing && <span className={styles.note}>mask</span>}

			{isLinked && !isEditing && (
				<span className={styles.note} data-layer-linked="">
					linked
				</span>
			)}

			<MotionMarks motion={motion} />

			<span className={styles.switches} data-set={shape.isLocked || shape.isHidden || undefined}>
				<IconButton
					size="sm"
					icon={shape.isLocked ? "lock" : "unlock"}
					label={shape.isLocked ? `Unlock ${shape.name}` : `Lock ${shape.name}`}
					isBare
					isActive={shape.isLocked}
					isSaidByLabel
					onClick={() => setShapeLocked(shape.id, !shape.isLocked)}
				/>

				<IconButton
					size="sm"
					icon={shape.isHidden ? "eyeOff" : "eye"}
					label={shape.isHidden ? `Show ${shape.name}` : `Hide ${shape.name}`}
					isBare
					isActive={shape.isHidden}
					isSaidByLabel
					onClick={() => setShapeHidden(shape.id, !shape.isHidden)}
				/>
			</span>
		</div>
	);
};

/** How far each level of grouping is drawn in, in px. */
export const STEP_IN = 14;
