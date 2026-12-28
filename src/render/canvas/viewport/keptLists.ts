import { buildDisplayList } from "#/doc/display/buildDisplayList";
import type { IDisplayList } from "#/doc/display/drawList";
import { membersOf } from "#/doc/groups";
import type { TDoc } from "#/doc/schema";
import { enteredGroupOf, type IEditorState } from "#/editor/store/store";

import { withPictures } from "../../playing/patternPlayer";

import type { TPlayedFrame } from "./playedFrames";

/** How much of what's outside the group being worked in still shows. */
const FAINT = 0.25;

/**
 * The display lists of the last frame, kept while what they're made from is the same.
 * So a frame that only moves the view, points at something or selects it builds nothing again.
 */
export const keptLists = () => {
	let built: { doc: TDoc; time: number; pictures: string; list: IDisplayList } | null = null;
	let faint: { of: IDisplayList; inside: string; list: IDisplayList } | null = null;

	return {
		/** `onBuilt` is told how long one took that no player's pictures are in, in ms. */
		of: (
			shown: TDoc,
			time: number,
			played: TPlayedFrame,
			onBuilt: (took: number) => void,
		): { list: IDisplayList; isAsBefore: boolean } => {
			const doc = played?.doc ?? shown;
			const pictures = played?.key ?? "";

			if (built?.doc === doc && built.time === time && built.pictures === pictures) {
				return { list: built.list, isAsBefore: true };
			}

			const started = performance.now();
			let list = buildDisplayList(doc, time);

			if (played) {
				list = withPictures(list, played.pictures);
			} else {
				onBuilt(performance.now() - started);
			}

			built = { doc, time, pictures, list };

			return { list, isAsBefore: false };
		},
		/** The list with everything faint that's outside the group being worked in. */
		withFaint: (list: IDisplayList, state: IEditorState): IDisplayList => {
			const inside = state.isPlaying ? null : enteredGroupOf(state);

			if (inside === null) {
				return list;
			}

			if (faint?.of !== list || faint.inside !== inside) {
				const within = new Set(membersOf(state.doc, inside).map((shape) => shape.id));
				faint = {
					of: list,
					inside,
					list: {
						...list,
						groups: list.groups.map((group) =>
							within.has(group.drawnWithId ?? group.shapeId)
								? group
								: { ...group, opacity: group.opacity * FAINT, blend: "normal" as const },
						),
					},
				};
			}

			return faint.list;
		},
		forget: () => {
			built = null;
		},
	};
};
