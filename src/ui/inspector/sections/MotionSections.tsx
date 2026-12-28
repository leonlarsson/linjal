import { EASES } from "#/doc/animation/easing";
import { poseGroup, poseShape } from "#/doc/animation/pose";
import { readyMotionOf } from "#/doc/readyMotions";
import type { TEase } from "#/doc/schema/animation";
import type { TFollow } from "#/doc/schema/shape";
import { changeAnimated } from "#/editor/animating/change";
import {
	motionsOn,
	openReadyMotions,
	startingTarget,
	useReadyMotionsCommandName,
	whyNoReadyMotions,
} from "#/editor/animating/readyMotions";
import { setOverlay } from "#/editor/canvas/toolOverlay";
import {
	canBeFollowed,
	changeFollow,
	changeTrail,
	followLine,
	linesToRide,
	releaseFollow,
	ridersOf,
} from "#/editor/commands/follow";
import { useEditor } from "#/editor/store/store";
import { pickLine } from "#/editor/tools/select";
import {
	Button,
	ColorField,
	Hint,
	IconButton,
	More,
	NumberField,
	PickField,
	Section,
	SegmentedField,
	SelectField,
	SliderField,
	SwitchField,
	Tooltip,
	VectorField,
} from "#/ui/kit";

import { Actions } from "../Actions";
import { BLENDS } from "../blends";
import { KeyButton } from "../KeyButton";

/** A text shape's words and how they're set. Its outline is drawn again as they change. */
const FOLLOW_STATUS = "Click the line to move along · Esc: cancel";

const PACES: { value: TFollow["pace"]; label: string }[] = [
	{ value: "even", label: "Even" },
	{ value: "byPoints", label: "By points" },
];

/** How a lap can be paced: every ease but the one that stands still and jumps. */
const LAP_EASES: { value: TEase; label: string }[] = [
	...EASES.filter((one) => one.value !== "hold"),
	{ value: "custom", label: "Custom" },
];

/**
 * What's selected as a rider, as keyframes have it at the playhead: how it follows its line
 * (null when it rides none) and whose keyframes those settings are (the group's, or the shapes').
 */
const useRiders = () => {
	const doc = useEditor((s) => s.doc);
	const selection = useEditor((s) => s.selection);
	const enteredGroupId = useEditor((s) => s.enteredGroupId);
	const time = useEditor((s) => (s.isPlaying ? 0 : s.time));
	const riders = ridersOf({ doc, selection, enteredGroupId });
	const first = riders.shapes[0];
	const follow = riders.group
		? poseGroup(doc, riders.group, time).follow
		: first
			? poseShape(doc, first, time, false).follow
			: null;
	const ids = riders.group ? [riders.group.id] : riders.shapes.map((shape) => shape.id);

	return { doc, selection, follow, ids };
};

/** What a rider draws behind itself on its line. */
const TrailSection = ({ follow, ids }: { follow: TFollow; ids: string[] }) => {
	const palette = useEditor((s) => s.doc.palette);
	const { trail } = follow;
	const change = changeTrail;

	return (
		<Section
			title="Trail"
			id="trail"
			toggle={{ checked: trail.enabled, onChange: (enabled) => change({ enabled }) }}
		>
			<VectorField
				label="Size"
				labels={["L", "W"]}
				hint="How much of the path behind it is drawn, and how wide it is where it meets what leaves it."
				value={[trail.length, trail.width]}
				min={0.5}
				step={1}
				disabled={!trail.enabled}
				action={
					<KeyButton
						shapeIds={ids}
						property={["follow.trail.length", "follow.trail.width"]}
						name="trail size"
					/>
				}
				onChange={([length, width]) => {
					if (length !== trail.length) {
						changeAnimated(ids, "follow.trail.length", Math.max(length, 1));
					}

					if (width !== trail.width) {
						changeAnimated(ids, "follow.trail.width", width);
					}
				}}
			/>

			<ColorField
				label="Color"
				value={trail.color}
				swatches={palette}
				disabled={!trail.enabled}
				action={<KeyButton shapeIds={ids} property="follow.trail.color" name="trail color" />}
				onChange={(color) => changeAnimated(ids, "follow.trail.color", color)}
			/>

			<SwitchField
				label="Taper"
				hint="Narrows to a point at its far end."
				checked={trail.tapers}
				disabled={!trail.enabled}
				onChange={(tapers) => change({ tapers })}
			/>

			<SwitchField
				label="Fade"
				hint="Fades out towards its far end."
				checked={trail.fades}
				disabled={!trail.enabled}
				onChange={(fades) => change({ fades })}
			/>

			<NumberField
				label="Glow"
				hint="How far the trail glows around itself. 0 is no glow."
				value={trail.glowRadius}
				min={0}
				max={200}
				step={1}
				suffix="px"
				disabled={!trail.enabled}
				action={<KeyButton shapeIds={ids} property="follow.trail.glowRadius" name="trail glow" />}
				onChange={(glowRadius) => changeAnimated(ids, "follow.trail.glowRadius", glowRadius)}
			/>

			<More id="trail-more">
				<SwitchField
					label="Stretch with speed"
					hint="Longer while it moves fast and shorter while it moves slowly."
					checked={trail.stretchesWithSpeed}
					disabled={!trail.enabled}
					onChange={(stretchesWithSpeed) => change({ stretchesWithSpeed })}
				/>

				<SelectField
					label="Blend"
					hint="How the trail mixes with what's under it."
					value={trail.blend}
					options={BLENDS}
					disabled={!trail.enabled}
					onChange={(blend) => change({ blend })}
				/>
			</More>
		</Section>
	);
};

/** The ready-made motions of what's selected, or of the whole drawing it's in, and the way to them. */
export const ReadyMotionsSection = () => {
	const doc = useEditor((s) => s.doc);
	const selection = useEditor((s) => s.selection);
	const command = useReadyMotionsCommandName();
	const { motions } = motionsOn({ doc, selection }, startingTarget({ doc, selection }));
	const names = motions.map(({ motionId }) => readyMotionOf(motionId)?.name ?? motionId);
	const whyNot = whyNoReadyMotions(doc);

	return (
		<Section title="Ready-made motion" id="ready-motions" keywords="animate preset logo loop">
			<Hint>
				{names.length > 0
					? `It moves by ${names.join(" and ")}.`
					: "See your drawing move in many ways, and pick one."}
			</Hint>

			<Actions>
				<Button
					size="sm"
					icon="film"
					disabled={whyNot !== null}
					disabledReason={whyNot ?? undefined}
					onClick={openReadyMotions}
				>
					{command}
				</Button>
			</Actions>
		</Section>
	);
};

/** Riding a line: which one, how many times a loop, from where, and which way it faces. */
export const FollowSection = () => {
	const setDialog = useEditor((s) => s.setDialog);
	const { doc, selection, follow, ids } = useRiders();
	const line = follow ? doc.shapes.find((shape) => shape.id === follow.lineId) : undefined;
	const pick = () => pickLine(FOLLOW_STATUS, canBeFollowed, (lineId) => void followLine(lineId));
	// Every line it could ride, by name, the top of the layer list first.
	const lines = linesToRide({ doc, selection })
		.map((shape) => ({ value: shape.id, label: shape.name }))
		.reverse();
	const path = (
		<PickField
			label="Path"
			hint="The line it rides: choose one by name here, or click one on the canvas. Moving or reshaping that line moves what rides it."
			value={line?.id ?? null}
			placeholder={follow ? "Line deleted" : "None"}
			options={lines}
			onChange={(lineId) => void followLine(lineId)}
			onHighlight={(lineId) => setOverlay({ pointedIds: lineId ? [lineId] : [] })}
			action={
				<IconButton
					size="sm"
					icon="target"
					label="Pick on canvas"
					about="Then click a line: this rides along it once per loop, and keeps to it as it's reshaped."
					onClick={pick}
				/>
			}
		/>
	);

	if (!follow) {
		return (
			<Section title="Motion path" id="follow">
				{path}
			</Section>
		);
	}

	return (
		<Section title="Motion path" id="follow">
			{path}

			<NumberField
				label="Laps"
				hint="How many times it goes along the line during one loop."
				value={follow.lapCount}
				min={1}
				max={64}
				step={1}
				onChange={(lapCount) => changeFollow({ lapCount: Math.round(lapCount) }, "follow-laps")}
			/>

			<SliderField
				label="Start"
				hint="Where on the line it is when the loop starts."
				value={Math.round(follow.startShare * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				action={<KeyButton shapeIds={ids} property="follow.startShare" name="path start" />}
				onChange={(value) => changeAnimated(ids, "follow.startShare", value / 100)}
			/>

			<SegmentedField
				label="Pace"
				hint="Even keeps one speed all along the line. By points takes the same time between each pair of the line's points, so points set closer together slow it down."
				value={follow.pace}
				options={PACES}
				onChange={(pace) => changeFollow({ pace })}
			/>

			<SelectField
				label="Ease"
				hint="How each trip along the line is paced: slow at its ends, fast in the middle, or by a curve of your own."
				value={follow.ease}
				options={LAP_EASES}
				action={
					<IconButton icon="spline" label="Edit ease curve" onClick={() => setDialog("lapEase")} />
				}
				onChange={(ease) => {
					if (ease === "custom") {
						setDialog("lapEase");
					} else {
						// A named ease has no curve of its own.
						changeFollow({ ease, easeCurve: null });
					}
				}}
			/>

			<SwitchField
				label="Turn with path"
				hint="Turns to face where it's going. Draw it facing right."
				checked={follow.turnsWithLine}
				onChange={(turnsWithLine) => changeFollow({ turnsWithLine })}
			/>

			<Actions>
				<Tooltip label="Takes it off the line, where it is now. Ctrl while dragging it does the same.">
					<Button size="sm" onClick={() => releaseFollow()}>
						Release
					</Button>
				</Tooltip>
			</Actions>

			<More id="follow-more">
				<VectorField
					label="Offset"
					hint="How far from the line it rides, across and down."
					value={follow.offset}
					step={1}
					action={<KeyButton shapeIds={ids} property="follow.offset" name="path offset" />}
					onChange={([x, y]) => changeAnimated(ids, "follow.offset", [x, y])}
				/>

				<SwitchField
					label="Reverse"
					hint="Goes along the line from its end to its start."
					checked={follow.isReversed}
					onChange={(isReversed) => changeFollow({ isReversed })}
				/>

				<SwitchField
					label="Back and forth"
					hint="Goes to the end and comes back, instead of starting over."
					checked={follow.goesBackAndForth}
					onChange={(goesBackAndForth) => changeFollow({ goesBackAndForth })}
				/>
			</More>
		</Section>
	);
};

/** The trail of whatever selected rides a line; nothing when nothing does. */
export const TrailSectionOfSelection = () => {
	const { follow, ids } = useRiders();

	// Without a path there's nothing to leave a trail along: shown, greyed, saying why.
	return follow ? (
		<TrailSection follow={follow} ids={ids} />
	) : (
		<Section
			title="Trail"
			id="trail"
			toggle={{ checked: false, onChange: () => {}, disabledReason: "Set a motion path first." }}
		>
			{null}
		</Section>
	);
};
