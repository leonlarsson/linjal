import { withDuration } from "#/doc/patterns/motion/keys";
import { STILL } from "#/doc/patterns/motion/patternMotion";
import { PATTERN_MOTIONS } from "#/doc/patterns/motion/presets";
import {
	type IPatternMotionPreset,
	type IPresetTune,
	type TMotionPresetId,
} from "#/doc/patterns/motion/presetTypes";
import {
	hasOwnKeys,
	presetsOn,
	startingTune,
	withPreset,
} from "#/doc/patterns/motion/usingPresets";
import { Hint, Icon, type TIconName, Tooltip } from "#/ui/kit";

import { ImageCanvas } from "../ImageCanvas";

import { type IPatternMoves } from "./MotionSettings";

import styles from "./MotionPresets.module.css";

/** Each preset's picture: an icon that says what it does. */
const MOTION_ICONS: Record<TMotionPresetId, TIconName> = {
	march: "dashes",
	cycle: "palette",
	breathe: "maximize",
	turn: "rotateCw",
	drift: "waves",
	flow: "wind",
	day: "sun",
	draw: "pencil",
	pulse: "zap",
	grain: "spray",
	orbit: "exclude",
	shimmer: "grid",
	light: "sun",
	typing: "text",
	glass: "ribs",
	grow: "sprout",
	roll: "arrowDown",
	fault: "scissors",
	flicker: "zap",
};

/** What moves a pattern, in a few words: its presets' names, or its own keyframes, or Still. */
export const motionSummaryOf = ({ motion, base }: IPatternMoves) => {
	if (motion.tracks.length === 0) {
		return "Still";
	}

	const on = presetsOn(base, motion);
	const names = PATTERN_MOTIONS.filter((preset) => on.has(preset.id)).map((one) => one.name);

	return (hasOwnKeys(base, motion) ? [...names, "Keyframes"] : names).join(", ");
};

/** What switches a preset on, off (null) or to another speed or amount, in a loop as long as it needs. */
export const presetSetter = (moves: IPatternMoves) => {
	const { motion, base } = moves;
	const on = presetsOn(base, motion);
	const isStill = motion.tracks.length === 0;

	return (preset: IPatternMotionPreset, tune: IPresetTune | null) => {
		// The first to be switched on gives the loop the length it needs, unless one was picked.
		const isLengthOpen = isStill && !moves.loopLengthOff && motion.duration === STILL.duration;
		const wanted = preset.lengthFor?.(base) ?? null;
		// Or the others go on in a longer loop, where that's what another preset gave it.
		const isGiven = PATTERN_MOTIONS.some(
			(one) => on.has(one.id) && one.lengthFor?.(base) === motion.duration,
		);
		const isStretched =
			!!tune && !!preset.stretchesLoop && isGiven && !moves.loopLengthOff && !!wanted;
		const length = isLengthOpen || (isStretched && wanted > motion.duration) ? wanted : null;
		moves.onChange(withPreset(length ? withDuration(motion, length) : motion, base, preset, tune));
	};
};

interface IMotionPresetsProps {
	moves: IPatternMoves;
	/** Each as a picture of what it does to the pattern, and only those that do something to it. */
	pictures?: {
		of: (preset: IPatternMotionPreset | null) => ImageBitmap | undefined;
		/** Whether it's shown moving just now. */
		plays: (preset: IPatternMotionPreset | null) => boolean;
		/** Which one is pointed at, or none. */
		onPoint: (preset: IPatternMotionPreset | null) => void;
	};
}

/** Those that can move a pattern, or already do. */
export const presetsMoving = ({ motion, base }: IPatternMoves) => {
	const on = presetsOn(base, motion);

	return PATTERN_MOTIONS.filter((one) => on.has(one.id) || one.whyOff(base) === null);
};

interface IFaceProps {
	icon: TIconName;
	pictures: IMotionPresetsProps["pictures"];
	preset: IPatternMotionPreset | null;
}

/**
 * What a tile shows over its name: its icon, large over its picture where it has one, since a still
 * can't tell a small movement from none. Played, the picture has the tile to itself.
 */
const Face = ({ icon, pictures, preset }: IFaceProps) =>
	pictures ? (
		<span className={styles.pictured} data-plays={pictures.plays(preset) || undefined}>
			<ImageCanvas image={pictures.of(preset)} className={styles.picture} showsWaiting />

			<span className={styles.mark}>
				<Icon name={icon} size={24} />
			</span>
		</span>
	) : (
		<span className={styles.motionIcon}>
			<Icon name={icon} size={16} />
		</span>
	);

/** Still and the presets, a click each: greyed with why where one can't move this pattern. */
export const MotionPresets = ({ moves, pictures }: IMotionPresetsProps) => {
	const { motion, base } = moves;
	const on = presetsOn(base, motion);
	const setPreset = presetSetter(moves);
	const listed = pictures ? presetsMoving(moves) : PATTERN_MOTIONS;

	return (
		<>
			{/* Still stops everything; the rest are switches, so several can move it at once. */}
			<fieldset className={styles.motions} aria-label="Motion">
				<Tooltip label="Doesn't move.">
					<button
						type="button"
						className={styles.motion}
						aria-pressed={motion.tracks.length === 0}
						onClick={() => moves.onChange({ ...motion, tracks: [] })}
					>
						<Face icon="pause" pictures={pictures} preset={null} />

						<span className={styles.name}>Still</span>
					</button>
				</Tooltip>

				{listed.map((preset) => {
					const off = preset.whyOff(base);
					const isOn = on.has(preset.id);

					return (
						<Tooltip key={preset.id} label={off ?? preset.hintOf?.(base) ?? preset.hint}>
							<button
								type="button"
								className={styles.motion}
								aria-pressed={isOn}
								onPointerEnter={(event) => {
									if (event.pointerType === "mouse") {
										pictures?.onPoint(preset);
									}
								}}
								onPointerLeave={() => pictures?.onPoint(null)}
								// One that's on can always be turned off, whatever became of the settings.
								aria-disabled={off && !isOn ? true : undefined}
								onClick={() => {
									if (isOn || !off) {
										setPreset(preset, isOn ? null : startingTune(preset, base));
									}
								}}
							>
								<Face icon={MOTION_ICONS[preset.id]} pictures={pictures} preset={preset} />

								<span className={styles.name}>{preset.name}</span>
							</button>
						</Tooltip>
					);
				})}
			</fieldset>

			{hasOwnKeys(base, motion) && (
				<Hint>Moved by your own keyframes too. A preset takes the place of its setting's.</Hint>
			)}
		</>
	);
};
