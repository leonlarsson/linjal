import { useHotkeys } from "@tanstack/react-hotkeys";
import {
	type CSSProperties,
	type PointerEvent as ReactPointerEvent,
	type RefObject,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";

import { labelOfProperty, pointOfProperty } from "#/doc/animation/animatable";
import { clipTimesOf } from "#/doc/animation/clips";
import { EASES, nameOfEase } from "#/doc/animation/easing";
import { effectInfo } from "#/doc/animation/effects";
import { stretchedTimes } from "#/doc/animation/retimeKeys";
import { pathOfGroup } from "#/doc/groups";
import { DOCUMENT_ID } from "#/doc/schema";
import { type TEase, type TTrack } from "#/doc/schema/animation";
import { type TShape } from "#/doc/schema/shape";
import {
	addClip,
	pickClip,
	removeClip,
	renameClip,
	setClipTimes,
	useClipInHand,
} from "#/editor/animating/clips";
import { setListedKeyIds, setTimelineInHand } from "#/editor/animating/timelineInHand";
import { hotkeyWhen } from "#/editor/asking/typing";
import {
	keySelection,
	moveKeys,
	removeTracks,
	setEaseOfSelectedKeys,
	settleKeys,
} from "#/editor/commands/keyframes";
import {
	fitKeysToLoop,
	keysPastEnd,
	setLoopLength,
	stepFrame,
	togglePlaying,
} from "#/editor/commands/loopLength";
import { addFrame } from "#/editor/pixels/frames";
import { NO_SELECTION, useEditor } from "#/editor/store/store";
import { keepOnHotReload } from "#/lib/hot";
import { clamp } from "#/lib/math";

import {
	Button,
	IconButton,
	InlineNumber,
	Menu,
	MenuItem,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuSeparator,
	MenuTrigger,
	SearchField,
	Tooltip,
	Unseen,
	useKeepsFocus,
} from "../kit";
import { FrameStrip } from "../pixels/FrameStrip";
import { useNarrowLayout } from "../shell/useMediaQuery";

import { ClipBars } from "./ClipBars";
import { ClipMenu } from "./ClipMenu";

import styles from "./Timeline.module.css";

/** Room either side of the lanes, in px, so the first and the last frame can be grabbed. */
const LANE_PADDING = 14;

/** Keyframes of one row that share a moment: one diamond. */
interface IMark {
	time: number;
	keyIds: string[];
}

interface IRow {
	id: string;
	label: string;
	trackIds: string[];
	marks: IMark[];
}

const marksOf = (tracks: TTrack[]): IMark[] => {
	const byMoment = new Map<number, IMark>();

	for (const track of tracks) {
		for (const key of track.keys) {
			const moment = Math.round(key.time * 1000);
			const mark = byMoment.get(moment) ?? { time: key.time, keyIds: [] };
			mark.keyIds.push(key.id);
			byMoment.set(moment, mark);
		}
	}

	return [...byMoment.values()].sort((a, b) => a.time - b.time);
};

/** A shape's rows: one per animated property, and one for all of its points. */
const rowsOf = (tracks: TTrack[], owner: unknown): IRow[] => {
	const rows: IRow[] = [];
	const pointTracks = tracks.filter((track) => pointOfProperty(track.property) !== null);

	for (const track of tracks) {
		if (pointOfProperty(track.property) === null) {
			rows.push({
				id: track.id,
				label: labelOfProperty(track.property, owner),
				trackIds: [track.id],
				marks: marksOf([track]),
			});
		}
	}

	if (pointTracks.length > 0) {
		rows.push({
			id: `points-${pointTracks[0].shapeId}`,
			label: `Points (${pointTracks.length})`,
			trackIds: pointTracks.map((track) => track.id),
			marks: marksOf(pointTracks),
		});
	}

	return rows;
};

const shareOf = (time: number, duration: number) =>
	({ "--t": clamp(time / duration, 0, 1) }) as CSSProperties;

// ---------------------------------------------------------------- keyframes

/** The keyframes picked, with those of one diamond: it alone, or with Shift added or taken out. */
const pickMark = (keyIds: string[], adds: boolean) => {
	const { selectedKeyIds, setSelectedKeyIds } = useEditor.getState();
	const hasAll = keyIds.every((id) => selectedKeyIds.includes(id));
	let ids = selectedKeyIds;

	if (adds) {
		ids = hasAll ? ids.filter((id) => !keyIds.includes(id)) : [...new Set([...ids, ...keyIds])];
	} else if (!hasAll) {
		ids = keyIds;
	}

	setSelectedKeyIds(ids);

	return ids;
};

/** When each of these keyframes is, by its id. */
const timesOf = (keyIds: string[]) => {
	const picked = new Set(keyIds);
	const times = new Map<string, number>();

	for (const track of useEditor.getState().doc.animation.tracks) {
		for (const key of track.keys) {
			if (picked.has(key.id)) {
				times.set(key.id, key.time);
			}
		}
	}

	return times;
};

/** Moves the selected keyframes by so many frames, all by as much: they stop where the first of them meets an end. */
const moveKeysBy = (frames: number) => {
	const { doc, selectedKeyIds } = useEditor.getState();
	const { duration, framesPerSecond } = doc.animation;
	const times = timesOf(selectedKeyIds);
	const [first, last] = [Math.min(...times.values()), Math.max(...times.values())];
	const by = clamp(frames / framesPerSecond, -first, Math.max(duration - last, 0));
	moveKeys(Object.fromEntries([...times].map(([id, time]) => [id, time + by])));
	settleKeys();
};

interface IKeyMarkProps {
	mark: IMark;
	/** Whose keyframe it is: its shape's name, or its track's. */
	of: string;
	/** The lanes' ruler, which says how wide a second is. */
	ruler: RefObject<HTMLDivElement | null>;
}

/**
 * One diamond. Click picks it (Shift adds), dragging moves every picked keyframe along; with the
 * keyboard Enter picks it and the arrow keys move them (registered once, by the timeline).
 */
const KeyMark = ({ mark, of, ruler }: IKeyMarkProps) => {
	const duration = useEditor((s) => s.doc.animation.duration);
	const framesPerSecond = useEditor((s) => s.doc.animation.framesPerSecond);
	const isSelected = useEditor((s) => mark.keyIds.every((id) => s.selectedKeyIds.includes(id)));
	const frame = Math.round(mark.time * framesPerSecond);

	return (
		<button
			type="button"
			className={styles.key}
			style={shareOf(mark.time, duration)}
			data-selected={isSelected || undefined}
			data-key-ids={mark.keyIds.join(" ")}
			aria-pressed={isSelected}
			aria-label={`Keyframe at frame ${frame}${mark.keyIds.length > 1 ? ` (${mark.keyIds.length} values)` : ""}`}
			aria-description={of}
			onClick={(event) => {
				// By the keyboard: a press of the pointer has picked it already.
				if (event.detail === 0) {
					pickMark(mark.keyIds, event.shiftKey);
					useEditor.getState().setTime(mark.time);
				}
			}}
			onPointerDown={(event) => {
				event.stopPropagation();

				if (event.button !== 0) {
					return;
				}

				const startTimes = timesOf(pickMark(mark.keyIds, event.shiftKey));
				const startX = event.clientX;
				const stretches = event.altKey;
				const width = Math.max((ruler.current?.clientWidth ?? 0) - LANE_PADDING * 2, 1);
				let hasMoved = false;
				const draggedId = mark.keyIds[0];
				// The diamond under the pointer is redrawn as its keyframes move, so the drag
				// listens on the window rather than on the diamond.
				const onMove = (move: PointerEvent) => {
					const dx = move.clientX - startX;

					if (!hasMoved && Math.abs(dx) < 3) {
						return;
					}

					hasMoved = true;
					const frames = Math.round((dx / width) * duration * framesPerSecond);

					if (stretches) {
						// With Alt the others stretch with it, about the far end of what's selected.
						const stretched = stretchedTimes(startTimes, mark.time, frames / framesPerSecond);
						moveKeys(stretched);
						showDraggedKey(stretched[draggedId] ?? null);

						return;
					}

					const times: Record<string, number> = {};

					for (const [id, time] of startTimes) {
						times[id] = time + frames / framesPerSecond;
					}

					moveKeys(times);
					showDraggedKey(times[draggedId] ?? null);
				};
				const onUp = () => {
					window.removeEventListener("pointermove", onMove);
					window.removeEventListener("pointerup", onUp);
					showDraggedKey(null);

					if (hasMoved) {
						settleKeys();
					} else {
						useEditor.getState().setTime(mark.time);
					}
				};
				window.addEventListener("pointermove", onMove);
				window.addEventListener("pointerup", onUp);
			}}
		/>
	);
};

// ---------------------------------------------------------------- the ruler and the playhead

/**
 * How many frames apart the ruler's numbers are: a step an animator counts in (a quarter, a
 * half or a whole second, then round numbers of seconds), the smallest that leaves room for
 * the numbers.
 */
const labelStepOf = (frameCount: number, framesPerSecond: number) => {
	const steps = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60]
		.map((seconds) => seconds * framesPerSecond)
		.filter((frames) => Number.isInteger(frames) && frames >= 1);

	return steps.find((frames) => frameCount / frames <= 12) ?? steps[steps.length - 1] ?? 1;
};

const Ruler = () => {
	const duration = useEditor((s) => s.doc.animation.duration);
	const framesPerSecond = useEditor((s) => s.doc.animation.framesPerSecond);
	const frameCount = Math.max(Math.round(duration * framesPerSecond), 1);
	// A narrow window has room for a quarter of the numbers.
	const isNarrow = useNarrowLayout();
	const labelEvery = labelStepOf(frameCount, framesPerSecond) * (isNarrow ? 4 : 1);
	// About a hundred ticks at most, however long the loop, on a step the numbers fall on.
	let step = 1;

	while (frameCount / step > 100 || labelEvery % step !== 0) {
		step += 1;
	}

	const ticks: number[] = [];

	for (let frame = 0; frame <= frameCount; frame += step) {
		ticks.push(frame);
	}

	return (
		<>
			{ticks.map((frame) => (
				<span
					key={frame}
					className={styles.tick}
					data-second={frame % framesPerSecond === 0 || undefined}
					data-labelled={frame % labelEvery === 0 || undefined}
					data-last={frame + labelEvery > frameCount || undefined}
					style={shareOf(frame / framesPerSecond, duration)}
				>
					{frame % labelEvery === 0 && <span className={styles.tickLabel}>{frame}</span>}
				</span>
			))}
		</>
	);
};

/** The time of the keyframe being dragged in the timeline, which the readout shows, or null. */
const draggedKey = keepOnHotReload("timeline-dragged-key", () => ({
	time: null as number | null,
	listeners: new Set<() => void>(),
}));

const showDraggedKey = (time: number | null) => {
	if (draggedKey.time !== time) {
		draggedKey.time = time;

		for (const listener of draggedKey.listeners) {
			listener();
		}
	}
};

const watchDraggedKey = (listener: () => void) => {
	draggedKey.listeners.add(listener);

	return () => {
		draggedKey.listeners.delete(listener);
	};
};

const Playhead = () => {
	const time = useEditor((s) => s.time);
	const duration = useEditor((s) => s.doc.animation.duration);

	return <div className={styles.playhead} style={shareOf(time, duration)} />;
};

const Readout = () => {
	const playhead = useEditor((s) => s.time);
	const duration = useEditor((s) => s.doc.animation.duration);
	const framesPerSecond = useEditor((s) => s.doc.animation.framesPerSecond);
	const frameCount = Math.max(Math.round(duration * framesPerSecond), 1);
	// While a keyframe is dragged, where it's going, in place of the playhead.
	const dragged = useSyncExternalStore(
		watchDraggedKey,
		() => draggedKey.time,
		() => null,
	);
	const time = clamp(dragged ?? playhead, 0, duration);

	return (
		<span className={styles.readout} data-key={dragged !== null || undefined}>
			{dragged !== null && <span className={styles.readoutKey}>Keyframe</span>}

			<span className={styles.readoutFrame}>{Math.floor(time * framesPerSecond + 1e-6)}</span>

			<span className={styles.readoutTotal}>/ {frameCount}</span>

			<span className={styles.readoutSeconds}>{time.toFixed(2)} s</span>
		</span>
	);
};

// ---------------------------------------------------------------- the bar

const EaseMenu = () => {
	const tracks = useEditor((s) => s.doc.animation.tracks);
	const selectedKeyIds = useEditor((s) => s.selectedKeyIds);
	const eases = new Set<TEase>();

	for (const track of tracks) {
		for (const key of track.keys) {
			if (selectedKeyIds.includes(key.id)) {
				eases.add(key.ease);
			}
		}
	}

	const [only] = eases.size === 1 ? [...eases] : [];
	const name = eases.size === 0 ? "—" : only ? nameOfEase(only) : "mixed";
	const setDialog = useEditor((s) => s.setDialog);

	return (
		<span className={styles.ease}>
			<Menu>
				<MenuTrigger
					label={`Ease ${name}, of selected keyframes`}
					tooltip={
						eases.size === 0
							? "Select keyframes to set how they speed up and slow down"
							: "How it speeds up and slows down after the selected keyframes"
					}
					disabled={eases.size === 0}
				>
					<span className={styles.easeLabel}>Ease</span>

					<span className={eases.size === 0 ? styles.easeNone : undefined}>{name}</span>
				</MenuTrigger>

				<MenuPopup side="top" align="start">
					<MenuRadioGroup value={only ?? ("" as TEase)} onValueChange={setEaseOfSelectedKeys}>
						{EASES.map((ease) => (
							<MenuRadioItem
								key={ease.value}
								value={ease.value}
								label={ease.label}
								disabled={eases.size === 0}
							/>
						))}
					</MenuRadioGroup>

					<MenuSeparator />

					<MenuItem
						label="Custom curve…"
						disabled={eases.size === 0}
						onClick={() => setDialog("ease")}
					/>
				</MenuPopup>
			</Menu>
		</span>
	);
};

/** The parts of the loop with a name; a picture's frames have theirs in the strip. */
const LoopClips = () => {
	const doc = useEditor((s) => s.doc);
	const clipId = useClipInHand((s) => s.clipId);
	const selectsKeys = useEditor((s) => s.selectedKeyIds.length > 1);
	const clips = clipTimesOf(doc).filter(({ shapeId }) => shapeId === null);
	const clip = clips.find(({ id }) => id === clipId);
	const setAtPlayhead = (end: "start" | "end") =>
		clip && setClipTimes(clip.id, { [end]: useEditor.getState().time });

	return (
		<ClipMenu
			clips={clips}
			clipId={clip?.id ?? null}
			onPick={pickClip}
			onRename={renameClip}
			onRemove={removeClip}
			wholeName="Whole loop"
			partsOf="loop"
			add={{
				label: selectsKeys ? "New around selected keyframes" : "New from the playhead",
				description: "Drag its ends in the timeline to change what it holds.",
				onClick: addClip,
			}}
			stays="The keyframes stay."
		>
			<MenuItem label="Start at playhead" disabled={!clip} onClick={() => setAtPlayhead("start")} />

			<MenuItem label="End at playhead" disabled={!clip} onClick={() => setAtPlayhead("end")} />
		</ClipMenu>
	);
};

interface ITransportProps {
	query: string;
	onQueryChange: (query: string) => void;
}

const Transport = ({ query, onQueryChange }: ITransportProps) => {
	const showsAll = useEditor((s) => s.preferences.timelineShowsAll);
	const stretchesKeys = useEditor((s) => s.preferences.lengthStretchesKeys);
	const isPlaying = useEditor((s) => s.isPlaying);
	const autoKey = useEditor((s) => s.autoKey);
	const setAutoKey = useEditor((s) => s.setAutoKey);
	const hasSelection = useEditor((s) => s.selection.shapeIds.length > 0);
	const playsInFrames = useEditor((s) => s.preferences.playsInFrames);
	const setPreferences = useEditor((s) => s.setPreferences);
	const isFolded = useEditor((s) => s.preferences.isTimelineFolded);
	const duration = useEditor((s) => s.doc.animation.duration);
	const framesPerSecond = useEditor((s) => s.doc.animation.framesPerSecond);
	const commit = useEditor((s) => s.commit);
	const doc = useEditor((s) => s.doc);
	const pastEnd = keysPastEnd(doc);
	const isInPixels = useEditor((s) => s.isInPixels);

	return (
		<div className={styles.transport}>
			<IconButton
				icon="skipBack"
				label="Go to start"
				shortcut="Home"
				onClick={() => {
					const state = useEditor.getState();
					state.setPlaying(false);
					state.setTime(0);
				}}
			/>

			<IconButton
				icon="chevronLeft"
				label="Previous frame"
				shortcut=","
				onClick={() => stepFrame(-1)}
			/>

			<IconButton
				icon={isPlaying ? "pause" : "play"}
				label={isPlaying ? "Pause" : "Play"}
				shortcut="Space"
				isActive={isPlaying}
				isSaidByLabel
				onClick={togglePlaying}
			/>

			<IconButton
				icon="chevronRight"
				label="Next frame"
				shortcut="."
				onClick={() => stepFrame(1)}
			/>

			<Readout />

			<span className={styles.gap} />

			<IconButton
				icon="film"
				label="Play in whole frames"
				isActive={playsInFrames}
				onClick={() => setPreferences({ playsInFrames: !playsInFrames })}
			/>

			<IconButton
				icon="record"
				tone="hot"
				label="Auto-key"
				isBare
				isActive={autoKey}
				onClick={() => setAutoKey(!autoKey)}
			/>

			<Tooltip
				label="Add keyframe"
				shortcut={isInPixels ? undefined : "K"}
				about="Marks where what's selected is and how it looks at the playhead. Move the playhead, change it and add another, and it moves from one to the other."
			>
				<Button
					size="md"
					variant="ghost"
					icon="keyframe"
					disabled={!hasSelection}
					disabledReason="Select a shape or a group first."
					onClick={keySelection}
				>
					Add keyframe
				</Button>
			</Tooltip>

			<EaseMenu />

			{!isInPixels && <LoopClips />}

			{isInPixels && (
				<Tooltip
					label="Add frame"
					shortcut="Alt+N"
					about="Another drawing after this one, starting as a copy of it. Change it a little each time and they play as an animation."
				>
					<Button size="md" variant="ghost" icon="plus" onClick={() => addFrame()}>
						Add frame
					</Button>
				</Tooltip>
			)}

			<span className={styles.spacer} />

			{pastEnd > 0 && (
				<Tooltip
					label="Fit keyframes to loop"
					about={`${pastEnd} keyframe${pastEnd === 1 ? " is" : "s are"} past the end of the loop. This squeezes every keyframe into it.`}
				>
					<Button size="sm" variant="ghost" icon="warning" onClick={fitKeysToLoop}>
						Fit {pastEnd} keyframe{pastEnd === 1 ? "" : "s"}
					</Button>
				</Tooltip>
			)}

			<span className={styles.search}>
				<SearchField
					label="Search tracks"
					placeholder="Search tracks"
					value={query}
					onChange={onQueryChange}
				/>
			</span>

			<IconButton
				icon="layers"
				label="Show all shapes"
				about="Lists every shape that moves. Off, the timeline lists the selected shapes only."
				isActive={showsAll}
				onClick={() => setPreferences({ timelineShowsAll: !showsAll })}
			/>

			<InlineNumber
				label="Length"
				about="How long the animation is before it starts over."
				value={duration}
				min={0.25}
				max={120}
				step={0.25}
				suffix="s"
				width={92}
				onChange={setLoopLength}
			/>

			<IconButton
				icon={stretchesKeys ? "link" : "unlink"}
				label="Stretch keyframes with length"
				about="Changing Length moves every keyframe with it, so the animation slows down or speeds up. Off, keyframes keep their times."
				isActive={stretchesKeys}
				onClick={() => setPreferences({ lengthStretchesKeys: !stretchesKeys })}
			/>

			<InlineNumber
				label="FPS"
				about="Frames per second: how many steps a second it's divided in. Keyframes and Previous and Next frame go by them."
				value={framesPerSecond}
				min={1}
				max={60}
				width={72}
				onChange={(value) => {
					commit(
						(doc) => {
							doc.animation.framesPerSecond = clamp(Math.round(value), 1, 60);
						},
						{ coalesce: "animation-fps" },
					);
					const state = useEditor.getState();
					state.setTime(state.time);
				}}
			/>

			<IconButton
				icon={isFolded ? "chevronUp" : "chevronDown"}
				label={isFolded ? "Expand timeline" : "Collapse timeline"}
				onClick={() => setPreferences({ isTimelineFolded: !isFolded })}
			/>
		</div>
	);
};

// ---------------------------------------------------------------- the panel

const effectsNote = (shape: Pick<TShape, "effects">) =>
	shape.effects
		.filter((effect) => effect.enabled)
		.map((effect) => `${effectInfo(effect.kind).label} ×${effect.cycleCount}`)
		.join(" · ");

/** A row's height: must match `--row-height` in the stylesheet. */
const ROW_HEIGHT = 26;
/** How far past the view rows are still drawn, so a scroll never shows a gap. */
const SPARE_HEIGHT = ROW_HEIGHT * 12;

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
	// The shapes whose tracks are folded away under their own row.
	const [foldedIds, setFoldedIds] = useState<string[]>([]);
	const body = useRef<HTMLDivElement>(null);
	const [scroll, setScroll] = useState({ top: 0, height: 400 });
	// The list's own height, to know how many rows fit.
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
	// Each owner's tracks that have keyframes, and what's selected, looked up once: a document
	// can have hundreds of shapes, and this runs on every edit.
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
	// A group with keyframes of its own (its opacity) has a row too, like a shape: it stands
	// for the group in the list, named for it, and a click on its name selects what's in it.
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
		// A pattern's tracks are named as its fields are, by its settings.
		pattern: group.pattern,
	}));
	// The document's own keyframes (its background) have a row too, shown with nothing selected:
	// a click on its name lets go of everything, which is where the document's settings are.
	const documentRows = hasKeys(DOCUMENT_ID)
		? [{ id: DOCUMENT_ID, name: "Document", effects: [], memberIds: [] as string[] }]
		: [];
	// The shapes in each group that has a row and is selected whole.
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
				// Selected as part of a group selected whole, which has its own row, a shape that
				// doesn't move adds an empty row (a pattern's shape, after Change pattern).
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
		// Reached with the keyboard, it's in hand as much.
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
				// One that lands where another of its row is, or leaves it, is another diamond now.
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
			// With Alt: every shape's tracks at once.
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

	// Pressing on the ruler moves the playhead there, and dragging scrubs. The keyframes picked
	// stay picked: looking at another moment isn't letting go of them.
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

	// On a lane, a press moves the playhead and a drag draws a box that picks the keyframes in it.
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
