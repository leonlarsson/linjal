import { Fragment, type ReactNode } from "react";

import { withDuration } from "#/doc/patterns/motion/keys";
import type { TPatternMotion } from "#/doc/patterns/motion/patternMotion";
import { PATTERN_MOTIONS } from "#/doc/patterns/motion/presets";
import { MOST_PRESET_SPEED } from "#/doc/patterns/motion/presetTypes";
import { presetsOn, startingTune } from "#/doc/patterns/motion/usingPresets";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { Button, SliderField } from "#/ui/kit";

import { MotionPresets, presetSetter } from "./MotionPresets";
import { Searchable } from "./SettingsGroup";
import { PRESET_WORDS } from "./searchWords";

import styles from "./PatternSettings.module.css";

/** How long a loop can be, in seconds. */
const LOOP_RANGE = { min: 1, max: 30 };

interface IMotionSettingsProps {
	moves: IPatternMoves;
	/** As they are at the playhead. */
	settings: TPatternSettings;
	/** Whether each preset's speed and amount, the loop's length and the motion settings show. */
	isAnimate: boolean;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (patch: Partial<TPatternSettings>) => void;
	/** Shows Animate, where the rest of what moves it is: from Simple and All. */
	onShowAnimate: () => void;
}

/**
 * How a pattern moves: Still or a preset, a click each (each greyed with why where it can't
 * move this pattern), and under All the loop's length and the settings made for motion, which
 * the presets keyframe and any diamond can too.
 */
export const MotionSettings = ({
	moves,
	settings,
	isAnimate,
	keyOf,
	onChange,
	onShowAnimate,
}: IMotionSettingsProps) => {
	const { motion, base } = moves;
	const on = presetsOn(base, motion);
	const reasonOf = (id: string) =>
		PATTERN_MOTIONS.find((one) => one.id === id)?.whyOff(settings) ?? null;
	const setPreset = presetSetter(moves);

	return (
		<>
			<Searchable words={PRESET_WORDS}>
				<MotionPresets moves={moves} />
			</Searchable>

			{/* Each preset that's on, its speed and how far it goes. */}
			{isAnimate &&
				PATTERN_MOTIONS.filter((preset) => on.has(preset.id)).map((preset) => {
					const tune = on.get(preset.id) ?? startingTune(preset, base);
					const { amount } = preset;

					return (
						<Fragment key={preset.id}>
							<SliderField
								label={`${preset.name} speed`}
								hint="How many times it goes round in one loop."
								value={tune.speed}
								min={1}
								max={MOST_PRESET_SPEED}
								step={1}
								suffix="×"
								onChange={(speed) => setPreset(preset, { ...tune, speed })}
							/>

							{amount && (
								<SliderField
									label={amount.label}
									hint={amount.hint}
									value={amount.setting ? amount.setting.read(settings) : tune.amount}
									min={amount.min}
									max={amount.max}
									step={amount.step}
									suffix={amount.suffix}
									onChange={(value) =>
										amount.setting
											? onChange(amount.setting.write(value))
											: setPreset(preset, { ...tune, amount: value })
									}
								/>
							)}
						</Fragment>
					);
				})}

			{isAnimate && (
				<SliderField
					label="Loop length"
					hint={
						moves.loopLengthOff ??
						"How long it takes to move once round and come back to the start."
					}
					disabled={!!moves.loopLengthOff}
					value={motion.duration}
					min={LOOP_RANGE.min}
					max={LOOP_RANGE.max}
					step={0.5}
					suffix="s"
					onChange={(duration) => moves.onChange(withDuration(motion, duration))}
				/>
			)}

			{isAnimate && (
				<SliderField
					label="Dash offset"
					hint={
						reasonOf("march") ??
						"Where along the lines the dashes start, in dashes: 100% is one dash and gap on."
					}
					value={Math.round(settings.lineDashOffset * 100)}
					min={-200}
					max={200}
					step={1}
					suffix="%"
					disabled={!!reasonOf("march")}
					action={keyOf("lineDashOffset", "dash offset")}
					onChange={(value) => onChange({ lineDashOffset: value / 100 })}
				/>
			)}

			{isAnimate && (
				<SliderField
					label="Color offset"
					hint={
						reasonOf("cycle") ??
						"How far the colors have turned into each other: 100% is all the way round."
					}
					value={Math.round(settings.colorOffset * 100)}
					min={-200}
					max={200}
					step={1}
					suffix="%"
					disabled={!!reasonOf("cycle")}
					action={keyOf("colorOffset", "color offset")}
					onChange={(value) => onChange({ colorOffset: value / 100 })}
				/>
			)}

			{isAnimate && (
				<SliderField
					label="Drift"
					hint={
						reasonOf("drift") ??
						"How far the land it's drawn from has shifted: at 100% it's back where it started."
					}
					value={Math.round(settings.fieldShift * 100)}
					min={-200}
					max={200}
					step={1}
					suffix="%"
					disabled={!!reasonOf("drift")}
					action={keyOf("fieldShift", "drift")}
					onChange={(value) => onChange({ fieldShift: value / 100 })}
				/>
			)}

			{isAnimate && (
				<SliderField
					label="Flow"
					hint={
						reasonOf("flow") ??
						"How far what runs through the pattern has gone: at 100% it's back where it started."
					}
					value={Math.round(settings.flowShift * 100)}
					min={-200}
					max={200}
					step={1}
					suffix="%"
					disabled={!!reasonOf("flow")}
					action={keyOf("flowShift", "flow")}
					onChange={(value) => onChange({ flowShift: value / 100 })}
				/>
			)}

			{/* The way on to the rest, where the presets end: as Simple's own last line. */}
			{!isAnimate && (
				<div className={styles.motionMore}>
					<span>Want more than presets?</span>

					<Button size="sm" variant="ghost" onClick={onShowAnimate}>
						Show Animate
					</Button>
				</div>
			)}
		</>
	);
};

/**
 * A pattern's motion as its settings show it: the motion, the settings without it (`settings`
 * is then as they are at the playhead), the playhead, and where a changed motion goes.
 */
export interface IPatternMoves {
	motion: TPatternMotion;
	base: TPatternSettings;
	time: number;
	/**
	 * A new motion, and the settings too when they change with it (a setting that stops moving);
	 * `startsOver` when it's a whole new pattern to watch (an example), which waits at its start to be played.
	 */
	onChange: (motion: TPatternMotion, settings?: TPatternSettings, startsOver?: boolean) => void;
	/** Why the loop's length isn't set here (the editor's is the document's), when it isn't. */
	loopLengthOff?: string;
	/** Holds what plays while something covers it (the gallery of examples). */
	onHold?: (isHeld: boolean) => void;
}
