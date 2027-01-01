import { useSyncExternalStore } from "react";

import { clipTimesOf } from "#/doc/animation/clips";
import { EASES, nameOfEase } from "#/doc/animation/easing";
import { type TEase } from "#/doc/schema/animation";
import {
	addClip,
	pickClip,
	removeClip,
	renameClip,
	setClipTimes,
	useClipInHand,
} from "#/editor/animating/clips";
import { keySelection, setEaseOfSelectedKeys } from "#/editor/commands/keyframes";
import {
	fitKeysToLoop,
	keysPastEnd,
	setLoopLength,
	setSpeed,
	stepFrame,
	togglePlaying,
} from "#/editor/commands/loopLength";
import { addFrame } from "#/editor/pixels/frames";
import { useEditor } from "#/editor/store/store";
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
} from "../kit";

import { ClipMenu } from "./ClipMenu";
import { draggedKey, watchDraggedKey } from "./KeyMark";
import { SpeedMenu } from "./SpeedMenu";

import styles from "./Timeline.module.css";

const Readout = () => {
	const playhead = useEditor((s) => s.time);
	const duration = useEditor((s) => s.doc.animation.duration);
	const framesPerSecond = useEditor((s) => s.doc.animation.framesPerSecond);
	const frameCount = Math.max(Math.round(duration * framesPerSecond), 1);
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

export const Transport = ({ query, onQueryChange }: ITransportProps) => {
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
	const speed = useEditor((s) => s.doc.animation.speed ?? 1);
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

			<SpeedMenu speed={speed} onChange={setSpeed} />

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
