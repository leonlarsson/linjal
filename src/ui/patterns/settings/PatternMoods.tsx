import { useRef } from "react";

import { withHeld } from "#/doc/patterns/holds";
import {
	type IPatternMood,
	moodOf,
	PATTERN_MOODS,
	whyMoodIsOff,
	withMood,
} from "#/doc/patterns/moods";
import { STILL, type TPatternMotion } from "#/doc/patterns/motion/patternMotion";
import { withMovedKept } from "#/doc/patterns/motion/usingPresets";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { TPatternMood } from "#/doc/patterns/settings/kinds";
import { withSkyKeptInSight } from "#/doc/patterns/sky";
import { BetweenField } from "#/ui/kit";

import { useHeld } from "./PatternHolds";
import { TrackPicture } from "./TrackPicture";

/** The pattern a mood was moved from, and where it stands now. */
interface IMoved {
	from: TPatternSettings;
	motion: TPatternMotion;
	/** The settings it gave, and where the slider was for them. */
	to: TPatternSettings;
	value: number;
}

const isSameColors = (one: TPatternSettings, other: TPatternSettings) =>
	one.kind === other.kind &&
	one.variant === other.variant &&
	one.coloring === other.coloring &&
	one.lineColor === other.lineColor &&
	one.colors.join() === other.colors.join();

interface IPatternMoodsProps {
	/** The settings at rest: a moving pattern's without its motion. */
	settings: TPatternSettings;
	motion?: TPatternMotion;
	/** The picture it fills, which says how fine it can get. */
	picture?: { width: number; height: number };
	onChange: (settings: TPatternSettings, motion: TPatternMotion) => void;
}

/**
 * The moods as sliders, each between two words and starting where the pattern is. A slider works
 * from the pattern as it was when it was first moved, for as long as nothing else changes, so it
 * can go to an end and back and be where it was: colors drawn together have lost what they were.
 */
export const PatternMoods = ({
	settings,
	motion = STILL,
	picture,
	onChange,
}: IPatternMoodsProps) => {
	const held = useHeld();
	const moved = useRef(new Map<TPatternMood, IMoved>());

	/** What a mood is worked from: the pattern as this slider found it, or as it is. */
	const startOf = ({ id, changes }: IPatternMood) => {
		const last = moved.current.get(id);

		if (last?.to === settings) {
			return last;
		}

		// Only its layout was changed since, so its colors are still on their way from where they were.
		if (last && changes === "colors" && isSameColors(last.to, settings)) {
			const { colors, lineColor } = last.from;

			return { ...last, from: { ...settings, colors, lineColor }, motion };
		}

		return null;
	};
	/** A pattern with a mood of it moved, and what's held as it was. */
	const movedTo = (from: TPatternSettings, { id }: IPatternMood, value: number) =>
		withSkyKeptInSight(from, withHeld(from, withMood(from, id, value, picture), held), picture);

	return PATTERN_MOODS.map((mood) => {
		const start = startOf(mood);
		const isHeld = held[mood.changes];
		const why = isHeld
			? `${mood.changes === "colors" ? "Colors are" : "Layout is"} held: release it to move this.`
			: whyMoodIsOff(start?.from ?? settings, mood.id, picture);

		return (
			<BetweenField
				key={mood.id}
				from={mood.from}
				to={mood.to}
				hint={why ?? mood.about}
				disabled={!!why}
				value={start?.value ?? moodOf(settings, mood.id, picture)}
				track={
					picture && (
						<TrackPicture
							settings={settings}
							at={(value) => movedTo(start?.from ?? settings, mood, value)}
							min={0}
							max={1}
							step={0.01}
							picture={picture}
						/>
					)
				}
				onChange={(value) => {
					const { from, motion: wasMotion } = start ?? { from: settings, motion };
					const kept = withMovedKept(wasMotion, from, movedTo(from, mood, value));
					moved.current.set(mood.id, { from, motion: wasMotion, to: kept.settings, value });
					onChange(kept.settings, kept.motion);
				}}
			/>
		);
	});
};
