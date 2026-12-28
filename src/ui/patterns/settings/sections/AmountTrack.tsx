import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { useSettingsPanel } from "../settingsPanel";
import { TrackPicture } from "../TrackPicture";

interface IAmountTrackProps {
	/** What the settings are at an amount. */
	at: (value: number) => Partial<TPatternSettings>;
	range: [number, number];
	step?: number;
}

/** The pattern at rest along a slider's track, as each amount would draw it. */
export const AmountTrack = ({ at, range: [min, max], step = 1 }: IAmountTrackProps) => {
	const { base, pictureSize } = useSettingsPanel();

	return (
		<TrackPicture
			settings={base}
			at={(value) => ({ ...base, ...at(value) })}
			min={min}
			max={max}
			step={step}
			picture={pictureSize}
		/>
	);
};
