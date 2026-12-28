import { formatForDisplay, useHotkey, useHotkeys } from "@tanstack/react-hotkeys";
import { useEffect, useRef, useState } from "react";

import { motionKindsOf } from "#/doc/animation/pose";
import { groupIdsUnder, membersOf, pathOfGroup } from "#/doc/groups";
import { isBlockLayer } from "#/doc/pixels/schema";
import { hotkeyWhen } from "#/editor/asking/typing";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import { zoomToSelection } from "#/editor/canvas/view";
import { arrange } from "#/editor/commands/arranging";
import { deleteSelection, duplicateSelection } from "#/editor/commands/clipboard";
import { groupSelection } from "#/editor/commands/groups";
import { unfoldLayer, usePixelOptions } from "#/editor/pixels/options";
import { NO_SELECTION, useEditor } from "#/editor/store/store";

import { IconButton, SearchField, useKeepsFocus } from "../kit";
import { BlockRow, PixelLayerActions, PixelLayerRow } from "../pixels/PictureLayers";
import { isLayerOpen } from "../pixels/pictureRows";
import { useBlocks } from "../pixels/useBlocks";
import { usePicture } from "../pixels/usePicture";

import { GroupRow } from "./GroupRow";
import { type IRowPlace, LayerRow, STEP_IN } from "./LayerRow";
import {
	idOfRow,
	layerRows,
	ROW_HEIGHT,
	showRow,
	type TLayerRow,
	withPictureRows,
} from "./layerRows";

import styles from "./LayersPanel.module.css";

/** Rows drawn beyond each end of what's in view, so a quick scroll doesn't show a gap. */
const SPARE_ROWS = 8;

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

	// A shape picked on the canvas is brought into view here, so the two never disagree.
	// Its group is opened if only part of it was picked, and the list scrolls to its row.
	const firstSelectedId = selection.shapeIds[0];
	useEffect(() => {
		const element = list.current;
		const state = useEditor.getState();
		const first = state.doc.shapes.find((shape) => shape.id === firstSelectedId);

		if (!element || !first) {
			return;
		}

		const picked = new Set(state.selection.shapeIds);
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
