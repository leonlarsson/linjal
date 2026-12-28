import {
	hasOwnKeys,
	type IPatternMotionPreset,
	type IPresetTune,
	PATTERN_MOTIONS,
	presetsOn,
	STILL,
	startingTune,
	type TMotionPresetId,
	withDuration,
	withPreset,
} from "#/doc/patternMotion";

import { Hint, Icon, type TIconName, Tooltip } from "./kit";
import type { IPatternMoves } from "./PatternSettings";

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
	light: "sun",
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
	/** Those that can move this pattern come first, where few show at once. */
	listsMovingFirst?: boolean;
}

/** Still and the presets, a click each: greyed with why where one can't move this pattern. */
export const MotionPresets = ({ moves, listsMovingFirst }: IMotionPresetsProps) => {
	const { motion, base } = moves;
	const on = presetsOn(base, motion);
	const setPreset = presetSetter(moves);
	const [can, cannot] = [false, true].map((isOff) =>
		PATTERN_MOTIONS.filter((one) => (one.whyOff(base) !== null) === isOff),
	);
	const listed = listsMovingFirst ? [...can, ...cannot] : PATTERN_MOTIONS;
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
						<span className={styles.motionIcon}>
							<Icon name="pause" size={16} />
						</span>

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
								// One that's on can always be turned off, whatever became of the settings.
								aria-disabled={off && !isOn ? true : undefined}
								onClick={() => {
									if (isOn || !off) {
										setPreset(preset, isOn ? null : startingTune(preset, base));
									}
								}}
							>
								<span className={styles.motionIcon}>
									<Icon name={MOTION_ICONS[preset.id]} size={16} />
								</span>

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
