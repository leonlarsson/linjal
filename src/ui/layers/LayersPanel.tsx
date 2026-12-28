import { formatForDisplay, useHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import { useEffect, useRef, useState } from "react";

import { type IMotionKinds, motionKindsOf } from "#/doc/animation/pose";
import { groupIdsUnder, membersOf, pathOfGroup } from "#/doc/groups";
import { mainColorOf } from "#/doc/look/paint";
import { isBlockLayer } from "#/doc/pixels/schema";
import type { TGroup } from "#/doc/schema";
import type { TShape } from "#/doc/schema/shape";
import { searchTextOf } from "#/doc/search";
import { hotkeyWhen } from "#/editor/asking/typing";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { zoomToSelection } from "#/editor/canvas/view";
import { arrange, dropInLayers } from "#/editor/commands/arranging";
import { deleteSelection, duplicateSelection } from "#/editor/commands/clipboard";
import {
	groupSelection,
	renameGroup,
	selectGroup,
	setGroupHidden,
	setGroupLocked,
} from "#/editor/commands/groups";
import { renameShape, setShapeHidden, setShapeLocked } from "#/editor/commands/hiding";
import { linkCounts } from "#/editor/commands/links";
import { unfoldLayer, usePixelOptions } from "#/editor/pixels/options";
import type { TPixelShape } from "#/editor/pixels/pictures";
import { enteredGroupOf, NO_SELECTION, useEditor } from "#/editor/store/store";

import {
	Icon,
	IconButton,
	InlineText,
	releaseFocusAfterPointerClick,
	SearchField,
	Tooltip,
	useKeepsFocus,
} from "../kit";
import { BlockRow, PixelLayerActions, PixelLayerRow } from "../pixels/PictureLayers";
import { isLayerOpen, pictureRowsOf, type TPictureRow } from "../pixels/pictureRows";
import { useBlocks } from "../pixels/useBlocks";
import { usePicture } from "../pixels/usePicture";

import styles from "./LayersPanel.module.css";

/** Which row of the whole list one is, for a screen reader: only those in view are in the page. */
interface IRowPlace {
	role: "listitem";
	"aria-posinset": number;
	"aria-setsize": number;
}

interface ILayerRowProps {
	shape: TShape;
	place: IRowPlace;
	/** How far down the list it is drawn, in px. */
	top: number;
	/** How many groups it's inside: drawn that many steps in. */
	depth: number;
	/** The bottom shape of a clipped group: what's above it shows only inside it. */
	isMask: boolean;
	/** One of several linked copies of the same drawing. */
	isLinked: boolean;
	isSelected: boolean;
	/** One of its own layers is what's in hand, and wears the stronger color. */
	isRoundInHand: boolean;
	isEditing: boolean;
	/** Whether keyframes move it, and whether effects do. */
	motion: IMotionKinds;
	isRenaming: boolean;
	onRename: (isRenaming: boolean) => void;
	/** Where a dragged row would land: above or below this one. */
	dropSide: "above" | "below" | null;
	onDragOver: (side: "above" | "below" | null) => void;
}

/** What a dragged row carries: a shape's id or a group's. */
const draggedFrom = (data: string) => {
	const [kind, id] = data.split(":");

	if (!id) {
		return null;
	}

	return kind === "group" ? { groupId: id } : kind === "shape" ? { shapeId: id } : null;
};

interface IGroupRowProps {
	group: TGroup;
	place: IRowPlace;
	/** Everything in it, however deep, top first. */
	members: TShape[];
	top: number;
	depth: number;
	isUnfolded: boolean;
	/** Whether keyframes or effects move it or, while it's folded, anything in it. */
	motion: IMotionKinds;
	/** Every one of its shapes is selected. */
	isSelected: boolean;
	/** Some are. */
	isPartlySelected: boolean;
	isRenaming: boolean;
	onRename: (isRenaming: boolean) => void;
	dropSide: "above" | "below" | null;
	onDragOver: (side: "above" | "below" | null) => void;
}

/**
 * Marks at the end of a row: a diamond where there are keyframes, and the inspector's sign for
 * effects where some are on. The place is kept when there are none, so the lock and the eye
 * stay in one column down the list.
 */
const MotionMarks = ({ motion, holder }: { motion: IMotionKinds; holder?: string }) => {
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

/** A group's own row: fold it, pick it, name it, hide or lock everything in it. */
const GroupRow = ({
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
					// Under an open group's row is inside it, on top.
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

const LayerRow = ({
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

type TLayerRow =
	| { kind: "group"; group: TGroup; members: TShape[]; isUnfolded: boolean; depth: number }
	| { kind: "shape"; shape: TShape; depth: number; isMask: boolean; isLinked: boolean }
	| TPictureRow;

/**
 * The list's rows, the top one first: a row for each group over the rows of what's in it,
 * which are left out while it's folded. A search keeps the shapes whose own name (or, for a
 * text, its words) has every word, and everything in a group whose name does, with groups open.
 */
const layerRows = (
	shapes: TShape[],
	groups: TGroup[],
	words: string[],
	unfoldedGroupIds: string[],
): TLayerRow[] => {
	const has = (name: string) => {
		const lowered = name.toLowerCase();

		return words.every((word) => lowered.includes(word));
	};
	const doc = { groups };
	const paths = new Map<string, TGroup[]>();
	const pathOf = (groupId: string | null) => {
		if (groupId === null) {
			return NO_GROUPS;
		}

		let path = paths.get(groupId);

		if (!path) {
			path = pathOfGroup(doc, groupId);
			paths.set(groupId, path);
		}

		return path;
	};
	// Everything in each group, top first, and each clipped group's bottom shape.
	const members = new Map<string, TShape[]>();
	const maskIds = new Set<string>();

	for (let at = shapes.length - 1; at >= 0; at -= 1) {
		for (const group of pathOf(shapes[at].groupId)) {
			members.set(group.id, [...(members.get(group.id) ?? []), shapes[at]]);
		}
	}

	const links = linkCounts(shapes);

	for (const group of groups) {
		const inside = members.get(group.id);

		if (group.isClipped && inside) {
			maskIds.add(inside[inside.length - 1].id);
		}
	}

	const rows: TLayerRow[] = [];
	let open: TGroup[] = [];

	for (let at = shapes.length - 1; at >= 0; at -= 1) {
		const shape = shapes[at];
		const path = pathOf(shape.groupId);

		if (words.length > 0 && !has(searchTextOf(shape)) && !path.some((group) => has(group.name))) {
			continue;
		}

		// The groups this shape is in that the one above it wasn't get their rows first.
		let shared = 0;

		while (shared < path.length && open[shared]?.id === path[shared].id) {
			shared += 1;
		}

		let isShown = path
			.slice(0, shared)
			.every((group) => words.length > 0 || unfoldedGroupIds.includes(group.id));

		for (let depth = shared; depth < path.length; depth += 1) {
			const group = path[depth];
			const isUnfolded = words.length > 0 || unfoldedGroupIds.includes(group.id);

			if (isShown) {
				rows.push({
					kind: "group",
					group,
					members: members.get(group.id) ?? [],
					isUnfolded,
					depth,
				});
			}

			isShown &&= isUnfolded;
		}

		open = path;

		if (isShown) {
			rows.push({
				kind: "shape",
				shape,
				depth: path.length,
				isMask: maskIds.has(shape.id),
				isLinked: shape.linkId !== null && (links.get(shape.linkId) ?? 0) > 1,
			});
		}
	}

	return rows;
};

const idOfRow = (row: TLayerRow) =>
	row.kind === "group"
		? row.group.id
		: row.kind === "pixels"
			? row.layer.id
			: row.kind === "block"
				? row.placed.id
				: row.shape.id;

/** The rows with a picture's own under it. */
const withPictureRows = (
	rows: TLayerRow[],
	picture: TPixelShape | null,
	how: Omit<Parameters<typeof pictureRowsOf>[1], "depth">,
) => {
	const at = rows.findIndex((row) => row.kind === "shape" && row.shape.id === picture?.id);

	if (!picture || at < 0) {
		return rows;
	}

	const inside = pictureRowsOf(picture, { ...how, depth: rows[at].depth + 1 });

	return [...rows.slice(0, at + 1), ...inside, ...rows.slice(at + 1)];
};

const NO_GROUPS: TGroup[] = [];

/** How far each level of grouping is drawn in, in px. */
const STEP_IN = 14;

/** A row's height, in px: the list draws only the rows in view, so it has to know. */
const ROW_HEIGHT = 26;
/** Rows drawn beyond each end of what's in view, so a quick scroll doesn't show a gap. */
const SPARE_ROWS = 8;

/** Scrolls the list to a row that's out of sight. */
const showRow = (list: HTMLElement, at: number) => {
	const top = at * ROW_HEIGHT;

	if (at >= 0 && (top < list.scrollTop || top + ROW_HEIGHT > list.scrollTop + list.clientHeight)) {
		list.scrollTop = top - list.clientHeight / 2 + ROW_HEIGHT / 2;
	}
};

/** Every shape of the document, the top one first: find, pick, name, hide, lock and reorder them. */
export const LayersPanel = () => {
	const isInPixels = useEditor((s) => s.isInPixels);
	const shapes = useEditor((s) => s.doc.shapes);
	const groups = useEditor((s) => s.doc.groups);
	const unfoldedGroupIds = useEditor((s) => s.unfoldedGroupIds);
	const animation = useEditor((s) => s.doc.animation);
	const selection = useEditor((s) => s.selection);
	const select = useEditor((s) => s.select);
	const isFolded = useEditor((s) => s.preferences.isLayersFolded);
	const setPreferences = useEditor((s) => s.setPreferences);
	const [renamingId, setRenamingId] = useState<string | null>(null);
	const [drop, setDrop] = useState<{ id: string; side: "above" | "below" } | null>(null);
	const [query, setQuery] = useState("");
	const [scroll, setScroll] = useState({ top: 0, height: 400 });
	const list = useRef<HTMLDivElement>(null);
	const search = useRef<HTMLInputElement>(null);
	const count = selection.shapeIds.length;

	const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
	const { shape: inHand } = usePicture();
	const picture = isInPixels ? inHand : null;
	const kit = useBlocks();
	const unfolded = usePixelOptions((s) => s.unfoldedLayers);
	const pickedBlockIds = usePixelOptions((s) => s.pickedBlockIds);
	const rows = withPictureRows(layerRows(shapes, groups, words, unfoldedGroupIds), picture, {
		kit,
		words,
		unfolded,
	});
	const found = rows.filter((row) => row.kind === "shape").length;
	const from = Math.max(Math.floor(scroll.top / ROW_HEIGHT) - SPARE_ROWS, 0);
	const to = Math.min(
		Math.ceil((scroll.top + scroll.height) / ROW_HEIGHT) + SPARE_ROWS,
		rows.length,
	);

	// The list's own height, to know how many rows fit.
	useEffect(() => {
		const element = list.current;

		if (!element) {
			return;
		}

		const observer = new ResizeObserver(() => {
			setScroll((known) =>
				known.height === element.clientHeight ? known : { ...known, height: element.clientHeight },
			);
		});
		observer.observe(element);

		return () => observer.disconnect();
	}, []);

	// A shape picked on the canvas is brought into view here, so the two never disagree: its
	// group is opened if only part of it was picked, and the list scrolls to its row.
	const firstSelectedId = selection.shapeIds[0];
	useEffect(() => {
		const element = list.current;
		const state = useEditor.getState();
		const first = state.doc.shapes.find((shape) => shape.id === firstSelectedId);

		if (!element || !first) {
			return;
		}

		const picked = new Set(state.selection.shapeIds);
		// The outermost group that was picked whole stands for the shape; those around it open.
		const path = pathOfGroup(state.doc, first.groupId);
		const wholeAt = path.findIndex((group) =>
			membersOf(state.doc, group.id).every((shape) => picked.has(shape.id)),
		);
		const whole = wholeAt >= 0 ? path[wholeAt] : null;
		let unfolded = state.unfoldedGroupIds;

		for (const group of whole ? path.slice(0, wholeAt) : path) {
			if (!unfolded.includes(group.id)) {
				state.setGroupUnfolded(group.id, true);
				unfolded = [...unfolded, group.id];
			}
		}

		const shown = withPictureRows(
			layerRows(state.doc.shapes, state.doc.groups, words, unfolded),
			picture,
			{ kit, words, unfolded: usePixelOptions.getState().unfoldedLayers },
		);
		const at = shown.findIndex((row) =>
			row.kind === "group" ? row.group.id === whole?.id : row.shape.id === firstSelectedId,
		);
		showRow(element, at);
		// Only when the selection changes: typing in the search mustn't move the list.
	}, [firstSelectedId]);

	// The same for a block picked on the canvas, whose layer is opened.
	const firstPickedId = pickedBlockIds[0];
	useEffect(() => {
		const layer = picture?.pixels.layers.find(
			(one) => isBlockLayer(one) && one.blocks.some(({ id }) => id === firstPickedId),
		);

		if (!picture || !layer || !list.current) {
			return;
		}

		const options = usePixelOptions.getState();
		const opened = isLayerOpen(picture.pixels, layer, options.unfoldedLayers)
			? options.unfoldedLayers
			: { ...options.unfoldedLayers, [layer.id]: true };

		if (opened !== options.unfoldedLayers) {
			options.set({ unfoldedLayers: opened });
		}

		const shown = withPictureRows(layerRows(shapes, groups, words, unfoldedGroupIds), picture, {
			kit,
			words,
			unfolded: opened,
		});
		const element = list.current;
		const at = shown.findIndex((row) => idOfRow(row) === firstPickedId);
		// Once the rows it opened are drawn, so there's as far to scroll.
		const frame = requestAnimationFrame(() => showRow(element, at));

		return () => cancelAnimationFrame(frame);
	}, [firstPickedId]);

	const panel = useRef<HTMLElement>(null);
	useKeepsFocus(panel, "[data-layer-row]", {
		fallback: "input",
		isGone: (item) => !rows.some((row) => idOfRow(row) === item.dataset.layerRow),
	});
	/** The row the keyboard is on, when it's on a row's name. */
	const rowInHand = () => {
		const name = document.activeElement;
		const id = name?.matches("[data-layer-name]")
			? name.closest<HTMLElement>("[data-layer-row]")?.dataset.layerRow
			: undefined;
		const at = rows.findIndex((row) => idOfRow(row) === id);

		return at < 0 ? null : { at, row: rows[at] };
	};
	const focusRow = (id: string) =>
		panel.current
			?.querySelector<HTMLElement>(`[data-layer-row="${CSS.escape(id)}"] [data-layer-name]`)
			?.focus();
	/** Whether a name being changed was begun with the keyboard, which goes back to the row after. */
	const isRenamedByKey = useRef(false);
	const setRenaming = (id: string, isRenaming: boolean) => {
		setRenamingId(isRenaming ? id : null);

		if (isRenaming) {
			isRenamedByKey.current = false;
		} else if (isRenamedByKey.current) {
			requestAnimationFrame(() => {
				if (document.activeElement === document.body) {
					focusRow(id);
				}
			});
		}
	};
	const onRow = (callback: (hand: { at: number; row: TLayerRow }) => void) =>
		hotkeyWhen(
			() => rowInHand() !== null,
			() => {
				const hand = rowInHand();

				if (hand) {
					callback(hand);
				}
			},
		);
	const goBy = (steps: number) =>
		onRow(({ at }) => {
			const next = rows[at + steps];

			if (next) {
				focusRow(idOfRow(next));
			}
		});
	const fold = (isUnfolded: boolean) =>
		onRow(({ row }) => {
			if (row.kind === "group") {
				useEditor.getState().setGroupUnfolded(row.group.id, isUnfolded);
			}

			if (row.kind === "pixels" && row.isOpen !== null) {
				unfoldLayer(row.layer.id, isUnfolded);
			}
		});
	const rename = onRow(({ row }) => {
		if (row.kind === "block") {
			return;
		}

		setRenaming(idOfRow(row), true);
		isRenamedByKey.current = true;
	});
	const withName = ({ callback, options }: ReturnType<typeof hotkeyWhen>, name: string) => ({
		callback,
		options: { ...options, meta: { name, group: "In the layers" } },
	});
	useHotkeys(
		[
			{ hotkey: "ArrowDown", ...withName(goBy(1), "Next layer") },
			{ hotkey: "ArrowUp", ...withName(goBy(-1), "Previous layer") },
			{ hotkey: "ArrowRight", ...withName(fold(true), "Expand group") },
			{ hotkey: "ArrowLeft", ...withName(fold(false), "Collapse group") },
			{ hotkey: "F2", ...withName(rename, "Rename layer") },
		],
		{ target: panel },
	);

	useHotkey(
		"Mod+F",
		() => {
			setPreferences({ isLayersFolded: false });
			// Unfolding draws the box; it can take the keyboard a moment later.
			setTimeout(() => {
				search.current?.focus();
				search.current?.select();
			}, 0);
		},
		{ meta: { name: "Search layers", group: "Select" } },
	);

	return (
		<section
			ref={panel}
			className={styles.panel}
			aria-label="Layers"
			data-part=""
			data-folded={isFolded || undefined}
		>
			<header className={styles.header}>
				<IconButton
					size="sm"
					icon={isFolded ? "chevronRight" : "chevronDown"}
					label={isFolded ? "Expand layers" : "Collapse layers"}
					onClick={() => setPreferences({ isLayersFolded: !isFolded })}
				/>

				<h2 className={styles.title}>Layers</h2>

				<span className={styles.count}>
					{picture ? picture.pixels.layers.length : shapes.length}
				</span>

				<span className={styles.spacer} />

				{picture ? (
					<PixelLayerActions shape={picture} />
				) : (
					<>
						<IconButton
							size="sm"
							icon="group"
							label="Group"
							shortcut={formatForDisplay("Mod+G")}
							disabled={count === 0}
							onClick={groupSelection}
						/>

						<IconButton
							size="sm"
							icon="bringForward"
							label="Bring forward"
							disabled={count === 0}
							onClick={() => arrange("forward")}
						/>

						<IconButton
							size="sm"
							icon="sendBackward"
							label="Send backward"
							disabled={count === 0}
							onClick={() => arrange("backward")}
						/>

						<IconButton
							size="sm"
							icon="duplicate"
							label="Duplicate"
							disabled={count === 0}
							onClick={duplicateSelection}
						/>

						<IconButton
							size="sm"
							icon="trash"
							label="Delete"
							disabled={count === 0}
							onClick={deleteSelection}
						/>
					</>
				)}
			</header>

			{!isFolded && (
				<div className={styles.search}>
					<SearchField
						label="Search layers"
						placeholder="Search layers"
						value={query}
						inputRef={search}
						note={`${found} of ${shapes.length}`}
						onChange={(next) => {
							setQuery(next);

							if (list.current) {
								list.current.scrollTop = 0;
							}
						}}
					/>

					<IconButton
						size="sm"
						icon="target"
						label="Zoom to selection"
						shortcut={formatForDisplay("Shift+2")}
						disabled={count === 0}
						onClick={zoomToSelection}
					/>

					{words.length > 0 && (
						<IconButton
							size="sm"
							icon="check"
							label="Select matching layers"
							disabled={found === 0}
							onClick={() =>
								select({
									...NO_SELECTION,
									shapeIds: rows.flatMap((row) => (row.kind === "shape" ? [row.shape.id] : [])),
								})
							}
						/>
					)}
				</div>
			)}

			{!isFolded && (
				<div
					ref={list}
					className={styles.list}
					// A row scrolled out from under the pointer never hears it leave.
					onPointerLeave={() => setOverlay({ pointedIds: [] })}
					onScroll={(event) => {
						const top = event.currentTarget.scrollTop;
						setScroll((known) => (known.top === top ? known : { ...known, top }));
					}}
				>
					{shapes.length === 0 && (
						<p className={styles.empty}>
							{isInPixels
								? "No layers yet. Draw on the canvas to make a pixel picture."
								: "No layers yet. Select the Pen tool (P) and start drawing."}
						</p>
					)}

					{shapes.length > 0 && found === 0 && words.length > 0 && (
						<p className={styles.empty}>No matching layers.</p>
					)}

					<div
						className={styles.rows}
						role={rows.length > 0 ? "list" : undefined}
						style={{ height: rows.length * ROW_HEIGHT }}
					>
						{rows.slice(from, to).map((row, at) => {
							const top = (from + at) * ROW_HEIGHT;
							const place: IRowPlace = {
								role: "listitem",
								"aria-posinset": from + at + 1,
								"aria-setsize": rows.length,
							};

							if (row.kind === "group") {
								const picked = row.members.filter((shape) => selection.shapeIds.includes(shape.id));
								// Folded, it speaks for all that's in it, whose rows aren't there to say so.
								const under = row.isUnfolded ? null : groupIdsUnder({ groups }, row.group.id);
								const movers = under
									? [...groups.filter((group) => under.has(group.id)), ...row.members]
									: [row.group];

								return (
									<GroupRow
										key={row.group.id}
										group={row.group}
										place={place}
										members={row.members}
										top={top}
										depth={row.depth}
										isUnfolded={row.isUnfolded}
										motion={motionKindsOf({ animation }, movers)}
										isSelected={picked.length === row.members.length}
										isPartlySelected={picked.length > 0}
										isRenaming={renamingId === row.group.id}
										onRename={(isRenaming) => setRenaming(row.group.id, isRenaming)}
										dropSide={drop?.id === row.group.id ? drop.side : null}
										onDragOver={(side) => setDrop(side ? { id: row.group.id, side } : null)}
									/>
								);
							}

							const { shape } = row;

							if (row.kind === "block") {
								const { id } = row.placed;

								return (
									<BlockRow
										key={id}
										shape={row.shape}
										layer={row.layer}
										placed={row.placed}
										name={row.name}
										place={place}
										style={{ top, paddingLeft: 10 + row.depth * STEP_IN }}
										isPicked={pickedBlockIds.includes(id)}
										dropSide={drop?.id === id ? drop.side : null}
										onDragOver={(side) => setDrop(side ? { id, side } : null)}
									/>
								);
							}

							if (row.kind === "pixels") {
								const { id } = row.layer;
								const hasFolds = row.shape.pixels.layers.some(isBlockLayer);

								return (
									<PixelLayerRow
										key={id}
										shape={row.shape}
										layer={row.layer}
										isOpen={row.isOpen}
										hasFolds={hasFolds}
										hasPicked={
											isBlockLayer(row.layer) &&
											row.layer.blocks.some((one) => pickedBlockIds.includes(one.id))
										}
										place={place}
										style={{
											top,
											paddingLeft: (hasFolds ? 4 : 10) + row.depth * STEP_IN,
										}}
										isRenaming={renamingId === id}
										onRename={(isRenaming) => setRenaming(id, isRenaming)}
										dropSide={drop?.id === id ? drop.side : null}
										onDragOver={(side) => setDrop(side ? { id, side } : null)}
									/>
								);
							}

							return (
								<LayerRow
									key={shape.id}
									shape={shape}
									place={place}
									top={top}
									depth={row.depth}
									isMask={row.isMask}
									isLinked={row.isLinked}
									isSelected={selection.shapeIds.includes(shape.id)}
									isRoundInHand={shape.id === picture?.id}
									isEditing={selection.editingId === shape.id}
									motion={motionKindsOf({ animation }, [shape])}
									isRenaming={renamingId === shape.id}
									onRename={(isRenaming) => setRenaming(shape.id, isRenaming)}
									dropSide={drop?.id === shape.id ? drop.side : null}
									onDragOver={(side) => setDrop(side ? { id: shape.id, side } : null)}
								/>
							);
						})}
					</div>
				</div>
			)}
		</section>
	);
};
