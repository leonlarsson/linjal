import { useLayoutEffect, useRef, useState } from "react";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { useTrackPicture } from "#/render/pictures/usePatternPieces";
import { useIsNear } from "#/ui/shell/useIsNear";

import { ImageCanvas } from "../ImageCanvas";

import styles from "./TrackPicture.module.css";

/** How tall a pictured track is, in px: a slider's number box. */
const TRACK_HEIGHT = 24;

interface ITrackPictureProps {
	/** The pattern in hand, at rest where it moves. */
	settings: TPatternSettings;
	/** The same with the slider at another value. */
	at: (value: number) => TPatternSettings;
	min: number;
	max: number;
	step: number;
	/** The size of the picture the pattern fills. */
	picture: { width: number; height: number };
}

/**
 * A slider's track that shows the pattern in hand at the values along it, for a `SliderField`'s
 * `track`. Where the pattern doesn't show by so little what the setting does, the track is plain.
 */
export const TrackPicture = ({ settings, at, min, max, step, picture }: ITrackPictureProps) => {
	const element = useRef<HTMLSpanElement>(null);
	const isNear = useIsNear(element);
	const [width, setWidth] = useState(0);
	useLayoutEffect(() => {
		const room = element.current;

		if (!room) {
			return;
		}

		const observer = new ResizeObserver(() => setWidth(room.clientWidth));
		observer.observe(room);

		return () => observer.disconnect();
	}, []);
	const size = isNear && width > 0 ? { width, height: TRACK_HEIGHT } : null;
	const image = useTrackPicture({ settings, at, min, max, step, picture, size });

	return (
		<span
			ref={element}
			className={styles.track}
			data-pictured={image ? "" : undefined}
			// The slider says its name and value: what's along it is for the eye alone.
			aria-hidden="true"
		>
			{image && <ImageCanvas image={image} className={styles.picture} />}
		</span>
	);
};
