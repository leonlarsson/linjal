import { rampOf } from "#/doc/patterns/shared/parts";
import type { TSpectrogramVoice } from "#/doc/patterns/spectrogram/spectrogramSound";

import styles from "../PatternSettings.module.css";

/** What each sound looks like in a spectrogram, small. */
const PATHS: Record<TSpectrogramVoice["sound"], string> = {
	call: "M7 3C8 11 10 13 13 12S19 7 21 4",
	voice: "M5 14Q14 10 23 14M5 11Q14 5 23 11M5 8Q14 0 23 8",
	glide: "M3 13C9 13 10 4 15 4S21 8 25 8",
	string: "M3 13H25M3 10H25M3 7H25M3 4H25",
	beat: "M8 2V14M10.5 4V14M13 7V14M15.5 10V14M18 12V14",
	hiss: "M9 3V6M9 9V13M12 2V8M12 11V14M15 4V7M15 10V13M18 2V5M18 8V12",
	signal: "M3 8H9M11.5 8H13M15.5 8H21M23.5 8H25",
	data: "M7 4V12M9.5 4V12M12 4V12M14.5 4V12M17 4V12M19.5 4V12M22 4V12",
};

/** A sound's picture in its row, on the pattern's ground, in its loudest color. */
export const SoundSample = ({
	sound,
	colors,
}: Pick<TSpectrogramVoice, "sound"> & { colors: string[] }) => (
	<span className={styles.hotspotChip} style={{ background: colors[0] }}>
		<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
			<path d={PATHS[sound]} fill="none" stroke={rampOf(colors, 0.8)} strokeLinecap="round" />
		</svg>
	</span>
);
