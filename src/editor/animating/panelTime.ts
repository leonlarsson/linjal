import type { IEditorState } from "../store/store";

/** How many times a second the settings in a panel follow the playhead while it plays. */
const FOLLOWS_PER_SECOND = 4;

/**
 * The time whose settings a panel with very many fields shows: the playhead's, but while it plays
 * only a whole frame a few times a second. Numbers can't be read any faster, and drawing every
 * field again for each frame leaves the page no time for what's being dragged.
 */
export const panelTimeOf = ({ time, isPlaying, doc }: IEditorState): number => {
	if (!isPlaying) {
		return time;
	}

	const { framesPerSecond } = doc.animation;
	const step = Math.max(Math.round(framesPerSecond / FOLLOWS_PER_SECOND), 1);

	return (Math.floor((time * framesPerSecond) / step + 1e-6) * step) / framesPerSecond;
};
