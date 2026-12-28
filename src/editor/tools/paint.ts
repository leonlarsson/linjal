import { poseBackground } from "#/doc/animation/pose";
import { mainColorOf } from "#/doc/look/paint";
import type { TPaint } from "#/doc/schema/paint";

import { copiesOfPosed, hitInShape, shapeAt } from "../canvas/hitTest";
import { setOverlay, toolOverlay } from "../canvas/toolOverlay";
import { editor } from "../store/store";

import { editShape, pickReach, sceneNow } from "./shared";
import type { IPointer, ITool } from "./types";

/** The topmost surface under the pointer, in any shape that can be picked, filled or not. */
const surfaceUnder = (pointer: IPointer) => {
	const scene = sceneNow();

	for (let i = scene.shapes.length - 1; i >= 0; i--) {
		const posed = scene.shapes[i];

		if (posed.base.isHidden || posed.base.isLocked) {
			continue;
		}

		for (const copy of copiesOfPosed(posed)) {
			const hit = hitInShape(copy, pointer.doc, 0, {
				surfaces: "all",
				points: false,
				edges: false,
			});

			if (hit?.kind === "surface") {
				return {
					shapeId: posed.base.id,
					key: hit.key,
					paint: posed.base.surfaces[hit.key] ?? null,
				};
			}
		}
	}

	return null;
};

/** What the bucket pours: the brush's fill, or its stroke colour when it has none. */
const bucketPaint = (): TPaint => {
	const { brush } = editor();

	return brush.fill ?? { kind: "solid", color: mainColorOf(brush.stroke.paint) };
};

let pour: { key: string; done: Set<string> } | null = null;
let gestureCount = 0;

const paintAt = (pointer: IPointer) => {
	const found = surfaceUnder(pointer);

	if (!found || !pour) {
		return;
	}

	const id = `${found.shapeId}/${found.key}`;

	if (pour.done.has(id)) {
		return;
	}

	pour.done.add(id);
	const state = editor();

	if (pointer.alt) {
		// Alt picks the surface's fill up instead of pouring.
		if (found.paint) {
			state.setBrush({ fill: found.paint });
		}

		return;
	}

	const paint = bucketPaint();
	editShape(
		found.shapeId,
		(shape) => {
			if (pointer.shift && shape.fill) {
				// Under the shape's own fill, empty is something to say: the surface is kept empty.
				shape.surfaces[found.key] = null;
			} else if (pointer.shift) {
				delete shape.surfaces[found.key];
			} else {
				shape.surfaces[found.key] = paint;
			}
		},
		{ coalesce: pour.key },
	);
};

export const bucketTool: ITool = {
	id: "bucket",
	name: "Fill surfaces",
	key: "G",
	hint: "Click: fill a surface · Drag: fill several · Shift+click: clear · Alt+click: sample",
	cursor: "cell",
	onDown: (pointer) => {
		gestureCount++;
		pour = { key: `bucket-${gestureCount}`, done: new Set() };
		paintAt(pointer);
	},
	onMove: (pointer, isDown) => {
		if (isDown && pour) {
			paintAt(pointer);

			return;
		}

		const found = surfaceUnder(pointer);
		const next = found ? { shapeId: found.shapeId, surfaceKey: found.key } : null;

		if (JSON.stringify(next) !== JSON.stringify(toolOverlay().hover)) {
			setOverlay({ hover: next });
		}
	},
	onUp: () => {
		pour = null;
		editor().endCoalescing();
	},
};

/** The shape under the pointer and the fill a click there takes: the surface's own, or the shape's. */
const styleUnder = (pointer: IPointer) => {
	const posed = shapeAt(sceneNow(), pointer.doc, pickReach());

	if (!posed) {
		return null;
	}

	const surface = surfaceUnder(pointer);

	return {
		posed,
		fill: surface?.shapeId === posed.base.id && surface.paint ? surface.paint : posed.base.fill,
	};
};

/** What's shown beside the pointer: the fill and the stroke's color a click takes. */
const sampleOf = (
	pointer: IPointer,
	found: NonNullable<ReturnType<typeof styleUnder>>,
	isTaken: boolean,
) => {
	const { stroke } = found.posed.base;

	return {
		at: pointer.doc,
		fill: found.fill ? mainColorOf(found.fill) : null,
		stroke: stroke.enabled ? mainColorOf(stroke.paint) : null,
		isTaken,
	};
};

/** The background's color where the pointer is on the artboard and nothing is drawn over it. */
const backgroundUnder = (pointer: IPointer) => {
	const { doc, time } = editor();
	const [x, y] = pointer.doc;

	if (x < 0 || y < 0 || x > doc.width || y > doc.height) {
		return null;
	}

	const background = poseBackground(doc, time);

	return background.isTransparent ? null : background.color;
};

const backgroundSample = (pointer: IPointer, color: string, isTaken: boolean) => ({
	at: pointer.doc,
	fill: color,
	stroke: null,
	isTaken,
});

/** What's shown by the pointer: a shape's colors, or the background's. */
const sampleUnder = (pointer: IPointer, isTaken: boolean) => {
	const found = styleUnder(pointer);

	if (found) {
		return sampleOf(pointer, found, isTaken);
	}

	const background = backgroundUnder(pointer);

	return background ? backgroundSample(pointer, background, isTaken) : null;
};

export const eyedropperTool: ITool = {
	id: "eyedropper",
	name: "Eyedropper",
	key: "I",
	hint: "Click a shape: copy its style for new shapes · Click a filled surface: copy that fill · Click the background: copy its color as the fill · The square by the pointer is the fill, edged with the stroke",
	cursor: "copy",
	onDown: (pointer) => {
		const state = editor();
		const found = styleUnder(pointer);

		if (!found) {
			// On the artboard's background: its color, as a fill for new shapes.
			const background = backgroundUnder(pointer);

			if (background) {
				state.setBrush({ fill: { kind: "solid", color: background } });
				state.setStatus("Copied the background color");
				setOverlay({ sample: backgroundSample(pointer, background, true) });
			}

			return;
		}

		const { stroke, glow, dots, stamps } = found.posed.base;
		state.setBrush({ stroke, glow, dots, stamps, fill: found.fill });
		state.setStatus(`Copied style from ${found.posed.base.name}`);
		setOverlay({ sample: sampleOf(pointer, found, true) });
	},
	onMove: (pointer, isDown) => {
		setOverlay({ sample: sampleUnder(pointer, isDown) });
	},
	onUp: (pointer) => {
		setOverlay({ sample: sampleUnder(pointer, false) });
	},
	onLeave: () => {
		setOverlay({ sample: null });
	},
};
