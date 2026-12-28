import { produce } from "immer";

import { type TDoc } from "#/doc/schema";
import { valueAt, writeAnimated } from "#/editor/animating/animate";
import { gizmoOf } from "#/editor/canvas/gizmo";
import { type IFollowingSide } from "#/editor/commands/guides";
import { editor, type IEditorState, shapeById } from "#/editor/store/store";
import { degToRad, type TVec } from "#/lib/math";

import { type TDrag } from "../select";

import { type IStart } from "./moving";

export const numberAt = (shapeId: string, property: string) => {
	const { doc, time } = editor();
	const shape = shapeById(doc, shapeId);
	const value = shape ? valueAt(doc, shape, property, time) : null;

	return typeof value === "number" ? value : 0;
};

/** Makes what's being resized so many times as wide and as tall as it was, around the anchor. */
export const resizeStarts = (
	doc: TDoc,
	starts: Map<string, IStart>,
	anchor: TVec,
	[fx, fy]: TVec,
) => {
	for (const [id, start] of starts) {
		const onItsSide = Math.abs(Math.sin(degToRad(start.rotation))) > Math.SQRT1_2;
		writeAnimated(doc, id, "transform.scaleX", start.scaleX * (onItsSide ? fy : fx));
		writeAnimated(doc, id, "transform.scaleY", start.scaleY * (onItsSide ? fx : fy));
		const shape = doc.shapes.find((candidate) => candidate.id === id);

		if (!shape) {
			continue;
		}

		const origin: TVec = [
			anchor[0] + (start.originOnPage[0] - anchor[0]) * fx,
			anchor[1] + (start.originOnPage[1] - anchor[1]) * fy,
		];
		writeAnimated(doc, id, "transform.x", origin[0] - shape.origin[0]);
		writeAnimated(doc, id, "transform.y", origin[1] - shape.origin[1]);
	}
};

/**
 * The sides of the selection's box that follow the pointer while it's resized, for guides to pull.
 * Where a side comes is read off the box as it would be.
 * So it's right for shapes at an angle and in groups that move them too.
 */
export const followingSides = (
	state: IEditorState,
	{ handle, starts, from }: Extract<TDrag, { kind: "resize" }>,
	{ anchor, factors, isHeld }: { anchor: TVec; factors: TVec; isHeld: boolean },
): IFollowingSide[] => {
	const boxAt = (at: TVec) => {
		const doc = produce(state.doc, (draft) => resizeStarts(draft, starts, anchor, at));

		return gizmoOf({ ...state, doc })?.bounds;
	};
	const sideOf = (index: 0 | 1): IFollowingSide[] => {
		const span = from[index] - anchor[index];
		const isAcross = index === 0;

		if (!(isAcross ? /[ew]/ : /[ns]/).test(handle) || Math.abs(span) < 1e-6) {
			return [];
		}

		const main = Math.abs(factors[index]) || 1;

		return [
			{
				axis: isAcross ? "vertical" : "horizontal",
				along: isHeld ? [factors[0] / main, factors[1] / main] : isAcross ? [1, 0] : [0, 1],
				span: isHeld ? span * Math.sign(factors[index] || 1) : span,
				at: (now) => {
					const box = boxAt(now);
					const isFar = span > 0 === now[index] >= 0;

					if (!box) {
						return Number.NaN;
					}

					return isAcross ? (isFar ? box.maxX : box.minX) : isFar ? box.maxY : box.minY;
				},
			},
		];
	};

	return [...sideOf(0), ...sideOf(1)];
};
