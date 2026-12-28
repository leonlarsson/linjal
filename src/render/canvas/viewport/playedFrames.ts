import type { TDoc } from "#/doc/schema";
import { setPlayedDoc } from "#/editor/canvas/shown";
import { type IEditorState, useEditor } from "#/editor/store/store";
import { IDENTITY, type TMatrix } from "#/lib/math";

import { openPatternPlayer } from "../../playing/openPatternPlayer";

/** How long the playhead has stood still before patterns are drawn from their shapes again, in ms. */
const SETTLE_MS = 300;

/**
 * While the playhead moves, patterns too heavy for the page are shown by pictures of their frames.
 * Once it has stood still a moment, everything is drawn from its shapes again.
 */
export const playedFrames = (schedule: () => void) => {
	const player = openPatternPlayer(schedule);
	let movedAt = Number.NEGATIVE_INFINITY;
	let lastHead: { docId: string; time: number; isPlaying: boolean } | null = null;
	let settling = 0;

	const isHeadMoving = ({ doc, time, isPlaying }: IEditorState) => {
		if (lastHead?.docId !== doc.id) {
			movedAt = Number.NEGATIVE_INFINITY;
		} else if (lastHead.time !== time || lastHead.isPlaying !== isPlaying) {
			movedAt = performance.now();
		}

		lastHead = { docId: doc.id, time, isPlaying };
		window.clearTimeout(settling);
		const isMoving = isPlaying || performance.now() - movedAt < SETTLE_MS;

		if (isMoving && !isPlaying) {
			settling = window.setTimeout(schedule, SETTLE_MS);
		}

		return isMoving;
	};

	return {
		/** What's shown in place of the document just now, or null where it's drawn itself. */
		at: (state: IEditorState, shown: TDoc, view: TMatrix, canvas: HTMLCanvasElement) => {
			const { doc, time, isPlaying, preferences } = state;
			const isPlainly = isPlaying || !preferences.showsOutlines;
			const played =
				isHeadMoving(state) && isPlainly && player
					? player.play({
							doc: shown,
							time,
							isPlaying,
							...(preferences.showsPixels
								? { view: IDENTITY, width: shown.width, height: shown.height }
								: { view, width: canvas.width, height: canvas.height }),
						})
					: null;
			setPlayedDoc(played && { of: [doc, shown], doc: played.doc, time });

			return played;
		},
		/** Told how long the page took over a frame it made itself, in ms. */
		drewItself: ({ time, isPlaying }: IEditorState, shown: TDoc, took: number) =>
			player?.drewItself({ doc: shown, time, isPlaying }, took),
		/** A press works on the shapes themselves, at once. */
		settle: () => {
			const { doc, time, isPlaying } = useEditor.getState();
			lastHead = { docId: doc.id, time, isPlaying };
			movedAt = Number.NEGATIVE_INFINITY;
			setPlayedDoc(null);
		},
		close: () => {
			window.clearTimeout(settling);
			player?.close();
			setPlayedDoc(null);
		},
	};
};

export type TPlayedFrame = ReturnType<ReturnType<typeof playedFrames>["at"]>;
