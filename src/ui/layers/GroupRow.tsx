import { type IMotionKinds } from "#/doc/animation/pose";
import { type TGroup } from "#/doc/schema";
import { type TShape } from "#/doc/schema/shape";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { dropInLayers } from "#/editor/commands/arranging";
import { renameGroup, selectGroup, setGroupHidden, setGroupLocked } from "#/editor/commands/groups";
import { enteredGroupOf, useEditor } from "#/editor/store/store";

import { Icon, IconButton, InlineText, releaseFocusAfterPointerClick } from "../kit";

import { draggedFrom, type IRowPlace, MotionMarks, STEP_IN } from "./LayerRow";

import styles from "./LayersPanel.module.css";

interface IGroupRowProps {
	group: TGroup;
	place: IRowPlace;
	/** Everything in it, however deep, top first. */
	members: TShape[];
	top: number;
	depth: number;
	isUnfolded: boolean;
	motion: IMotionKinds;
	isSelected: boolean;
	isPartlySelected: boolean;
	isRenaming: boolean;
	onRename: (isRenaming: boolean) => void;
	dropSide: "above" | "below" | null;
	onDragOver: (side: "above" | "below" | null) => void;
}

export const GroupRow = ({
	group,
	place,
	members,
	top,
	depth,
	isUnfolded,
	motion,
	isSelected,
	isPartlySelected,
	isRenaming,
	onRename,
	dropSide,
	onDragOver,
}: IGroupRowProps) => {
	const setGroupUnfolded = useEditor((s) => s.setGroupUnfolded);
	const isEntered = useEditor((s) => enteredGroupOf(s) === group.id);
	const areHidden = members.every((shape) => shape.isHidden);
	const areLocked = members.every((shape) => shape.isLocked);

	return (
		<div
			className={styles.row}
			{...place}
			data-layer-row={group.id}
			data-group-row=""
			style={{ top, paddingLeft: 4 + depth * STEP_IN }}
			data-selected={isSelected || undefined}
			data-partly-selected={(!isSelected && isPartlySelected) || undefined}
			data-hidden={areHidden || undefined}
			data-drop={dropSide ?? undefined}
			onPointerEnter={() => setOverlay({ pointedIds: members.map((shape) => shape.id) })}
			onPointerLeave={() => setOverlay({ pointedIds: [] })}
			draggable={!isRenaming}
			onDragStart={(event) => {
				event.dataTransfer.setData("text/plain", `group:${group.id}`);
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

				if (!dragged || !dropSide || ("groupId" in dragged && dragged.groupId === group.id)) {
					return;
				}

				if (dropSide === "below" && isUnfolded) {
					dropInLayers(dragged, { intoGroupId: group.id });
				} else {
					dropInLayers(dragged, { besideGroupId: group.id, side: dropSide });
				}
			}}
		>
			<button
				type="button"
				className={styles.fold}
				aria-label={isUnfolded ? `Collapse ${group.name}` : `Expand ${group.name}`}
				aria-expanded={isUnfolded}
				onClick={() => setGroupUnfolded(group.id, !isUnfolded)}
			>
				<Icon name={isUnfolded ? "chevronDown" : "chevronRight"} size={12} />
			</button>

			<span className={styles.groupIcon}>
				<Icon name={group.isClipped ? "mask" : "folder"} size={12} />
			</span>

			{isRenaming ? (
				<InlineText
					label={`Name of ${group.name}`}
					value={group.name}
					startsFocused
					onChange={(name) => renameGroup(group.id, name)}
					onDone={() => onRename(false)}
				/>
			) : (
				<button
					type="button"
					className={styles.name}
					data-layer-name=""
					data-group-name=""
					aria-pressed={isSelected || (isPartlySelected && "mixed")}
					aria-keyshortcuts="F2"
					onClick={(event) => {
						selectGroup(group.id, event.shiftKey || event.metaKey || event.ctrlKey);
						releaseFocusAfterPointerClick(event);
					}}
					onDoubleClick={() => onRename(true)}
				>
					{group.name}
				</button>
			)}

			{isEntered && <span className={styles.note}>editing</span>}

			<span className={styles.count}>{members.length}</span>

			<MotionMarks motion={motion} holder={isUnfolded ? undefined : "in this group"} />

			<span className={styles.switches} data-set={areLocked || areHidden || undefined}>
				<IconButton
					size="sm"
					icon={areLocked ? "lock" : "unlock"}
					label={areLocked ? `Unlock ${group.name}` : `Lock ${group.name}`}
					isBare
					isActive={areLocked}
					isSaidByLabel
					onClick={() => setGroupLocked(group.id, !areLocked)}
				/>

				<IconButton
					size="sm"
					icon={areHidden ? "eyeOff" : "eye"}
					label={areHidden ? `Show ${group.name}` : `Hide ${group.name}`}
					isBare
					isActive={areHidden}
					isSaidByLabel
					onClick={() => setGroupHidden(group.id, !areHidden)}
				/>
			</span>
		</div>
	);
};
