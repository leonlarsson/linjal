import { useHotkeys } from "@tanstack/react-hotkeys";
import {
	type PointerEvent as ReactPointerEvent,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { clipTimesOf } from "#/doc/animation/clips";
import { pathOfGroup } from "#/doc/groups";
import { DOCUMENT_ID } from "#/doc/schema";
import { type TTrack } from "#/doc/schema/animation";
import { useClipInHand } from "#/editor/animating/clips";
import { setListedKeyIds, setTimelineInHand } from "#/editor/animating/timelineInHand";
import { hotkeyWhen } from "#/editor/asking/typing";
import { removeTracks } from "#/editor/commands/keyframes";
import { NO_SELECTION, useEditor } from "#/editor/store/store";
import { clamp } from "#/lib/math";

import { Button, IconButton, Unseen, useKeepsFocus } from "../kit";
import { FrameStrip } from "../pixels/FrameStrip";

import { ClipBars } from "./ClipBars";
import { KeyMark, LANE_PADDING, moveKeysBy, pickMark } from "./KeyMark";
import { Playhead, Ruler } from "./Ruler";
import { Transport } from "./Transport";
import { effectsNote, marksOf, ROW_HEIGHT, rowsOf, SPARE_HEIGHT, timesOf } from "./timelineRows";

import styles from "./Timeline.module.css";

/** The animation over time: the playhead, every animated shape, and its keyframes. */
export const Timeline = () => {
	const shapes = useEditor((s) => s.doc.shapes);
	const tracks = useEditor((s) => s.doc.animation.tracks);
	const duration = useEditor((s) => s.doc.animation.duration);
	const selectedIds = useEditor((s) => s.selection.shapeIds);
	const isFolded = useEditor((s) => s.preferences.isTimelineFolded);
	const isInPixels = useEditor((s) => s.isInPixels);
	const animation = useEditor((s) => s.doc.animation);
	const clips = useMemo(() => clipTimesOf({ shapes, animation }), [shapes, animation]);
	const clipId = useClipInHand((s) => s.clipId);
	const ruler = useRef<HTMLDivElement>(null);
	const rows = useRef<HTMLDivElement>(null);
	const [box, setBox] = useState<{
		left: number;
		top: number;
		width: number;
		height: number;
	} | null>(null);

	const showsAll = useEditor((s) => s.preferences.timelineShowsAll);
	const [query, setQuery] = useState("");
	const [foldedIds, setFoldedIds] = useState<string[]>([]);
	const body = useRef<HTMLDivElement>(null);
	const [scroll, setScroll] = useState({ top: 0, height: 400 });
	useEffect(() => {
		const element = body.current;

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
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	const matches = (text: string) => words.every((word) => text.toLowerCase().includes(word));
	const keyedTracks = useMemo(() => {
		const byOwner = new Map<string, TTrack[]>();

		for (const track of tracks) {
			if (track.keys.length > 0) {
				byOwner.set(track.shapeId, [...(byOwner.get(track.shapeId) ?? []), track]);
			}
		}

		return byOwner;
	}, [tracks]);
	const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
	const hasKeys = (id: string) => keyedTracks.has(id);

	// The selected shapes; with nothing selected, or asked for all, every shape that moves.
	const onlySelected = !showsAll && selectedIds.length > 0;
	const groups = useEditor((s) => s.doc.groups);
	const keyedGroups = groups.filter((group) => hasKeys(group.id));
	// Each keyed group's shapes, however deep, from one walk up from every shape.
	const membersByGroup = new Map<string, string[]>(keyedGroups.map((group) => [group.id, []]));

	if (keyedGroups.length > 0) {
		for (const shape of shapes) {
			for (const group of pathOfGroup({ groups }, shape.groupId)) {
				membersByGroup.get(group.id)?.push(shape.id);
			}
		}
	}

	const groupRows = keyedGroups.map((group) => ({
		id: group.id,
		name: group.name,
		effects: group.effects,
		memberIds: membersByGroup.get(group.id) ?? [],
		pattern: group.pattern,
	}));
	// The document's own keyframes have a row too, shown with nothing selected.
	// A click on its name lets go of everything, which is where the document's settings are.
	const documentRows = hasKeys(DOCUMENT_ID)
		? [{ id: DOCUMENT_ID, name: "Document", effects: [], memberIds: [] as string[] }]
		: [];
	const wholeMembers = new Set(
		groupRows
			.filter(
				(group) => group.memberIds.length > 0 && group.memberIds.every((id) => selected.has(id)),
			)
			.flatMap((group) => group.memberIds),
	);
	const listed = [
		...documentRows.filter(() => !onlySelected).map((row) => ({ ...row, isSelected: false })),
		...groupRows
			.filter((group) => !onlySelected || group.memberIds.some((id) => selected.has(id)))
			.map((group) => ({
				...group,
				isSelected: group.memberIds.length > 0 && group.memberIds.every((id) => selected.has(id)),
			})),
		...shapes
			.filter((shape) => {
				const moves = shape.effects.some((effect) => effect.enabled) || hasKeys(shape.id);
				const isInWhole = wholeMembers.has(shape.id);

				return onlySelected
					? selected.has(shape.id) && (moves || !isInWhole)
					: (selected.has(shape.id) && !isInWhole) || moves;
			})
			.reverse()
			.map((shape) => ({
				id: shape.id,
				name: shape.name,
				effects: shape.effects,
				memberIds: [shape.id],
				isSelected: selected.has(shape.id),
			})),
	].map((shape) => {
		const own = keyedTracks.get(shape.id) ?? [];
		const all = rowsOf(own, shape);
		// A search keeps a shape by its name (with all its rows) or by the rows that match.
		const rowsShown =
			words.length === 0 || matches(shape.name) ? all : all.filter((row) => matches(row.label));

		return {
			shape,
			own,
			rows: rowsShown,
			isMatch: words.length === 0 || matches(shape.name) || rowsShown.length > 0,
		};
	});
	const shown = listed.filter((entry) => entry.isMatch);
	// Only the shapes in view (and a few around) are drawn: a document can have hundreds.
	const tops: number[] = [];
	let fullHeight = 0;

	for (const entry of shown) {
		tops.push(fullHeight);
		fullHeight += ROW_HEIGHT * (1 + (foldedIds.includes(entry.shape.id) ? 0 : entry.rows.length));
	}

	const viewTop = scroll.top - SPARE_HEIGHT;
	const viewBottom = scroll.top + scroll.height + SPARE_HEIGHT;
	let from = 0;

	while (from < shown.length && (tops[from + 1] ?? fullHeight) < viewTop) {
		from += 1;
	}

	let to = from;

	while (to < shown.length && tops[to] < viewBottom) {
		to += 1;
	}

	const heightBefore = tops[from] ?? fullHeight;
	const heightAfter = fullHeight - (tops[to] ?? fullHeight);
	const hiddenCount = onlySelected
		? shapes.filter(
				(shape) =>
					!selected.has(shape.id) &&
					(shape.effects.some((effect) => effect.enabled) || hasKeys(shape.id)),
			).length
		: 0;
	// Select all, after a press in here, takes the keyframes listed (see `timelineInHand.ts`).
	const section = useRef<HTMLElement>(null);
	useEffect(() => {
		setListedKeyIds(() =>
			shown.flatMap((entry) =>
				entry.rows.flatMap((row) => row.marks.flatMap((mark) => mark.keyIds)),
			),
		);
	});
	useEffect(() => {
		const onPress = (event: PointerEvent) => {
			setTimelineInHand(section.current?.contains(event.target as Node) === true);
		};
		window.addEventListener("pointerdown", onPress, true);
		const onFocus = (event: FocusEvent) => {
			setTimelineInHand(section.current?.contains(event.target as Node) === true);
		};
		window.addEventListener("focusin", onFocus);

		return () => {
			window.removeEventListener("pointerdown", onPress, true);
			window.removeEventListener("focusin", onFocus);
			setTimelineInHand(false);
		};
	}, []);
	useKeepsFocus(section, "[data-key-ids]", {
		fallback: "input",
		isGone: (item) => timesOf(item.dataset.keyIds?.split(" ") ?? []).size === 0,
	});
	/** Moves the selected keyframes while one has the keyboard, which is selected first if it isn't. */
	const moveOnKey = (frames: number, name: string) => {
		const { callback, options } = hotkeyWhen(
			(target) => target instanceof HTMLElement && target.dataset.keyIds !== undefined,
			(event) => {
				const diamond = event.target as HTMLElement;
				const lane = diamond.parentElement;
				const keyIds = diamond.dataset.keyIds?.split(" ") ?? [];
				const { selectedKeyIds } = useEditor.getState();

				if (!keyIds.every((id) => selectedKeyIds.includes(id))) {
					pickMark(keyIds, false);
				}

				moveKeysBy(frames);
				requestAnimationFrame(() => {
					if (!diamond.isConnected) {
						lane?.querySelector<HTMLElement>(`[data-key-ids~="${keyIds[0]}"]`)?.focus();
					}
				});
			},
		);

		return { callback, options: { ...options, meta: { name, group: "In the timeline" } } };
	};
	useHotkeys(
		[
			{ hotkey: "ArrowLeft", ...moveOnKey(-1, "Move keyframe back") },
			{ hotkey: "ArrowRight", ...moveOnKey(1, "Move keyframe forward") },
			{ hotkey: "Shift+ArrowLeft", ...moveOnKey(-10, "Move keyframe back ×10") },
			{ hotkey: "Shift+ArrowRight", ...moveOnKey(10, "Move keyframe forward ×10") },
		],
		{ target: section },
	);
	const toggleFold = (shapeId: string, isAll: boolean) => {
		const isFoldedNow = foldedIds.includes(shapeId);

		if (isAll) {
			setFoldedIds(isFoldedNow ? [] : shown.map((entry) => entry.shape.id));

			return;
		}

		setFoldedIds(isFoldedNow ? foldedIds.filter((id) => id !== shapeId) : [...foldedIds, shapeId]);
	};

	const timeAt = (clientX: number) => {
		const box = ruler.current?.getBoundingClientRect();

		if (!box) {
			return 0;
		}

		const share = (clientX - box.left - LANE_PADDING) / Math.max(box.width - LANE_PADDING * 2, 1);

		return clamp(share, 0, 1) * duration;
	};

	// Pressing on the ruler moves the playhead there, and dragging scrubs.
	// The keyframes picked stay picked: looking at another moment isn't letting go of them.
	const scrub = {
		onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
			if (event.button !== 0) {
				return;
			}

			event.currentTarget.setPointerCapture(event.pointerId);
			const state = useEditor.getState();
			state.setPlaying(false);
			state.setTime(timeAt(event.clientX));
		},
		onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => {
			if (event.currentTarget.hasPointerCapture(event.pointerId)) {
				useEditor.getState().setTime(timeAt(event.clientX));
			}
		},
	};

	const pick = {
		onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
			if (event.button !== 0) {
				return;
			}

			scrub.onPointerDown(event);

			// A press on a lane, where no keyframe is, lets go of the ones picked.
			if (!event.shiftKey && useEditor.getState().selectedKeyIds.length > 0) {
				useEditor.getState().setSelectedKeyIds([]);
			}

			const startX = event.clientX;
			const startY = event.clientY;
			const kept = event.shiftKey ? useEditor.getState().selectedKeyIds : [];
			const lanes = rows.current;
			let isBoxing = false;
			const onMove = (move: PointerEvent) => {
				if (!isBoxing && Math.hypot(move.clientX - startX, move.clientY - startY) < 4) {
					return;
				}

				isBoxing = true;
				const left = Math.min(startX, move.clientX);
				const top = Math.min(startY, move.clientY);
				const right = Math.max(startX, move.clientX);
				const bottom = Math.max(startY, move.clientY);
				setBox({ left, top, width: right - left, height: bottom - top });
				const ids = new Set(kept);

				for (const mark of lanes?.querySelectorAll<HTMLElement>("[data-key-ids]") ?? []) {
					const at = mark.getBoundingClientRect();
					const x = at.left + at.width / 2;
					const y = at.top + at.height / 2;

					if (x >= left && x <= right && y >= top && y <= bottom) {
						for (const id of (mark.dataset.keyIds ?? "").split(" ")) {
							ids.add(id);
						}
					}
				}

				useEditor.getState().setSelectedKeyIds([...ids]);
			};
			const onUp = () => {
				window.removeEventListener("pointermove", onMove);
				window.removeEventListener("pointerup", onUp);
				setBox(null);
			};
			window.addEventListener("pointermove", onMove);
			window.addEventListener("pointerup", onUp);
		},
	};

	return (
		<section
			ref={section}
			className={styles.timeline}
			aria-label="Timeline"
			data-part=""
			data-folded={isFolded || undefined}
			onPointerEnter={() => useEditor.getState().setOverTimeline(true)}
			onPointerLeave={() => useEditor.getState().setOverTimeline(false)}
		>
			<Unseen as="h2">Timeline</Unseen>

			<Transport query={query} onQueryChange={setQuery} />

			{isInPixels && !isFolded && <FrameStrip />}

			<div
				ref={body}
				className={styles.body}
				onScroll={(event) => {
					const top = event.currentTarget.scrollTop;
					setScroll((known) => (known.top === top ? known : { ...known, top }));
				}}
			>
				<div ref={rows} className={styles.rows}>
					<div className={styles.corner} />

					<div ref={ruler} className={styles.ruler} {...scrub}>
						<Ruler />
					</div>

					{clips.length > 0 && (
						<>
							<div className={styles.clipsLabel}>Animations</div>

							<ClipBars clips={clips} clipId={clipId} duration={duration} timeAt={timeAt} />
						</>
					)}

					{heightBefore > 0 && <div className={styles.spacer} style={{ height: heightBefore }} />}

					{shown.slice(from, to).map(({ shape, own, rows: shapeRows }) => {
						const note = effectsNote(shape);
						const { isSelected } = shape;
						const isShapeFolded = foldedIds.includes(shape.id);

						return (
							<div key={shape.id} className={styles.group}>
								<div className={styles.shapeLabel} data-selected={isSelected || undefined}>
									{shapeRows.length > 0 ? (
										<IconButton
											size="sm"
											icon={isShapeFolded ? "chevronRight" : "chevronDown"}
											label={isShapeFolded ? "Expand tracks" : "Collapse tracks"}
											about="Alt-click for every shape."
											onClick={(event) => toggleFold(shape.id, event.altKey)}
										/>
									) : (
										<span className={styles.noFold} />
									)}

									<button
										type="button"
										className={styles.shapeName}
										onClick={() =>
											useEditor.getState().select({ ...NO_SELECTION, shapeIds: shape.memberIds })
										}
									>
										{shape.name}
									</button>

									{note && <span className={styles.note}>{note}</span>}
								</div>

								<div
									className={styles.lane}
									data-shape=""
									data-selected={isSelected || undefined}
									data-loops={note ? "" : undefined}
									{...pick}
								>
									{marksOf(own).map((mark) => (
										<KeyMark
											key={mark.keyIds.join("+")}
											mark={mark}
											of={shape.name}
											ruler={ruler}
										/>
									))}
								</div>

								{(isShapeFolded ? [] : shapeRows).map((row) => (
									<div key={row.id} className={styles.group}>
										<div className={styles.rowLabel}>
											<span className={styles.rowName}>{row.label}</span>

											<IconButton
												size="sm"
												icon="trash"
												label={`Clear ${row.label.toLowerCase()} keyframes`}
												onClick={() => removeTracks(row.trackIds)}
											/>
										</div>

										<div className={styles.lane} {...pick}>
											{row.marks.map((mark) => (
												<KeyMark
													key={mark.keyIds.join("+")}
													mark={mark}
													of={`${row.label}, ${shape.name}`}
													ruler={ruler}
												/>
											))}
										</div>
									</div>
								))}
							</div>
						);
					})}

					{heightAfter > 0 && <div className={styles.spacer} style={{ height: heightAfter }} />}

					{shown.length === 0 && words.length > 0 && (
						<p className={styles.empty}>No tracks match "{query}".</p>
					)}

					{hiddenCount > 0 && words.length === 0 && (
						<p className={styles.more}>
							<Button
								variant="ghost"
								size="sm"
								onClick={() => useEditor.getState().setPreferences({ timelineShowsAll: true })}
							>
								{`Show ${hiddenCount} more ${hiddenCount === 1 ? "shape" : "shapes"}`}
							</Button>
						</p>
					)}

					{shown.length === 0 && words.length === 0 && (
						<p className={styles.empty}>
							{isInPixels
								? "No animation yet. Draw something, then press Add frame and draw what comes next."
								: "No animation yet. Select a shape and press K to add a keyframe, then move the playhead and change the shape. Effects are added in the inspector."}
						</p>
					)}

					<Playhead />
				</div>
			</div>

			{box && <div className={styles.box} style={box} />}
		</section>
	);
};
