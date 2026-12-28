import { hasStops } from "#/doc/look/paint";
import { type TGradientStop, type TPaint } from "#/doc/schema/paint";
import { mixColors, withAlpha } from "#/lib/color";
import { distance, radToDeg, type TVec } from "#/lib/math";

import {
	boxOfTarget,
	gradientGeometryOf,
	gradientTargetOf,
	type IGradientGeometry,
	localOfSpot,
	paintOfTarget,
	setPaintOfTarget,
	shareOfSpot,
	type TGradient,
	takeInHand,
} from "../canvas/gradientHandles";
import { copiesOfPosed, hitInShape } from "../canvas/hitTest";
import { reachScale } from "../canvas/pointer";
import { setOverlay, toolOverlay } from "../canvas/toolOverlay";
import { editor, NO_SELECTION } from "../store/store";

import { pickableAt, sceneNow } from "./shared";
import type { IPointer, ITool } from "./types";

/**
 * The Gradient tool: a gradient's line is dragged on the shape itself. Its two ends place the
 * first and the last colour, each stop slides along it, a double click on the line adds a
 * stop and a stop dragged well off the line is taken out. A drag across a shape lays a new
 * gradient from where the drag starts to where it ends.
 */

type TDrag =
	| { kind: "start" | "end"; key: string }
	| { kind: "stop"; index: number; key: string; isOff: boolean }
	| { kind: "lay"; from: TVec; key: string; hasMoved: boolean }
	/**
	 * Pressed where a stop sits on an end of the line: which of the two is dragged is told by
	 * the way the pointer first goes (inward along the line, the stop; any other way, the end).
	 */
	| { kind: "either"; end: "start" | "end"; index: number; from: TVec; key: string };

let drag: TDrag | null = null;
let gestureCount = 0;

/** How far from the line, in screen pixels, a stop is dragged to take it out. */
const OFF_LINE = 36;

const reach = (pixels: number) => (pixels * reachScale()) / editor().view.zoom;

/** How far along the line a spot is (0 at its start, 1 at its end) and how far from it. */
const alongLine = (geometry: IGradientGeometry, at: TVec) => {
	const dx = geometry.end[0] - geometry.start[0];
	const dy = geometry.end[1] - geometry.start[1];
	const size = dx * dx + dy * dy;
	const t =
		size > 0 ? ((at[0] - geometry.start[0]) * dx + (at[1] - geometry.start[1]) * dy) / size : 0;
	const clamped = Math.min(Math.max(t, 0), 1);
	const on: TVec = [geometry.start[0] + dx * clamped, geometry.start[1] + dy * clamped];

	return { t: clamped, away: distance(on, at) };
};

/** What of the gradient in hand is under the pointer. */
const partAt = (geometry: IGradientGeometry, at: TVec) => {
	// A stop sitting on an end is taken with it: the drag's first direction says which is meant.
	// Else stops, the topmost drawn (the last) first.
	const stop = [...geometry.stops].reverse().find((one) => distance(one.at, at) <= reach(8));
	const end = distance(geometry.end, at) <= reach(9);
	const start = distance(geometry.start, at) <= reach(9);

	if (end || start) {
		return { kind: end ? ("end" as const) : ("start" as const), stopIndex: stop?.index ?? null };
	}

	if (stop) {
		return { kind: "stop" as const, index: stop.index };
	}

	return alongLine(geometry, at).away <= reach(5) ? { kind: "line" as const } : null;
};

/** The gradient's line as shares of its box, whether it was placed by hand or fitted by its angle. */
const lineOf = (geometry: IGradientGeometry): [TVec, TVec] => [
	shareOfSpot(geometry.posed, geometry.box, geometry.start),
	shareOfSpot(geometry.posed, geometry.box, geometry.end),
];

const angleOf = (posed: IGradientGeometry["posed"], from: TVec, to: TVec) => {
	const a = localOfSpot(posed, from);
	const b = localOfSpot(posed, to);

	return Math.round(radToDeg(Math.atan2(b[1] - a[1], b[0] - a[0])));
};

/** The radius of a radial gradient whose middle and edge are at these spots, as its paint keeps it. */
const radiusShare = (
	geometry: Pick<IGradientGeometry, "posed" | "box">,
	middle: TVec,
	edge: TVec,
) => {
	const { box, posed } = geometry;
	const longer = Math.max(box.maxX - box.minX, box.maxY - box.minY, 1e-6);
	const far = distance(localOfSpot(posed, middle), localOfSpot(posed, edge));

	return Math.min(Math.max(far / longer, 0.01), 4);
};

const withStops = (paint: TGradient, stops: TGradientStop[]): TGradient => ({ ...paint, stops });

/** The stops a new gradient starts with: the old one's, or the paint's colour fading out. */
const stopsFrom = (paint: TPaint | null): TGradientStop[] => {
	if (hasStops(paint)) {
		return paint.stops;
	}

	const { brush } = editor();
	const color =
		paint?.color ??
		(brush.fill && "color" in brush.fill ? brush.fill.color : null) ??
		("color" in brush.stroke.paint ? brush.stroke.paint.color : "#ffffff");

	return [
		{ offset: 0, color },
		{ offset: 1, color: withAlpha(color, 0) },
	];
};

/** The surface of a shape under a spot, when that surface has a fill of its own. */
const ownSurfaceAt = (posed: IGradientGeometry["posed"], at: TVec) => {
	for (const copy of copiesOfPosed(posed)) {
		const hit = hitInShape(copy, at, 0, { surfaces: "all", points: false, edges: false });

		if (hit?.kind === "surface") {
			return (posed.base.surfaces[hit.key] ?? null) !== null ? hit.key : null;
		}
	}

	return null;
};

/** The shape whose paint is in hand, as posed. */
const geometryTarget = (state: ReturnType<typeof editor>) => {
	const target = gradientTargetOf(state);

	return target ? (sceneNow().byId.get(target.shapeId) ?? null) : null;
};

/** Whether a spot is in any surface of a shape, filled or not. */
const isInside = (posed: IGradientGeometry["posed"], at: TVec) =>
	copiesOfPosed(posed).some(
		(copy) =>
			hitInShape(copy, at, 0, { surfaces: "all", points: false, edges: false })?.kind === "surface",
	);

const onDown = (pointer: IPointer) => {
	const state = editor();
	gestureCount++;
	const key = `gradient-${gestureCount}`;
	const geometry = gradientGeometryOf(state);
	const part = geometry ? partAt(geometry, pointer.doc) : null;

	if (geometry && part?.kind === "stop") {
		state.setPickedStop(part.index);
		drag = { kind: "stop", index: part.index, key, isOff: false };

		return;
	}

	if (geometry && (part?.kind === "start" || part?.kind === "end")) {
		// A radial or conic gradient's middle is moved by a plain drag whichever way it goes:
		// a stop that sits on it is picked, and dragged off it with Alt.
		const isMiddle = part.kind === "start" && geometry.paint.kind !== "linear";

		if (part.stopIndex !== null && isMiddle) {
			state.setPickedStop(part.stopIndex);
			drag = pointer.alt
				? { kind: "stop", index: part.stopIndex, key, isOff: false }
				: { kind: "start", key };

			return;
		}

		if (part.stopIndex !== null) {
			state.setPickedStop(part.stopIndex);
			drag = { kind: "either", end: part.kind, index: part.stopIndex, from: pointer.doc, key };

			return;
		}

		drag = { kind: part.kind, key };

		return;
	}

	if (geometry && part?.kind === "line" && pointer.clickCount >= 2) {
		// A new stop where the line was double-clicked, in the colour the gradient has there.
		const { t } = alongLine(geometry, pointer.doc);
		const sorted = [...geometry.paint.stops].sort((a, b) => a.offset - b.offset);
		const after = sorted.find((stop) => stop.offset >= t) ?? sorted[sorted.length - 1];
		const before = [...sorted].reverse().find((stop) => stop.offset <= t) ?? sorted[0];
		const span = after.offset - before.offset;
		const color =
			span > 0 ? mixColors(before.color, after.color, (t - before.offset) / span) : after.color;
		setPaintOfTarget(
			geometry.target,
			withStops(geometry.paint, [...geometry.paint.stops, { offset: t, color }]),
		);
		state.setPickedStop(geometry.paint.stops.length);
		drag = null;

		return;
	}

	if (part?.kind === "line") {
		// A press on the line itself does nothing by itself: it's a double click that adds a stop.
		drag = null;

		return;
	}

	// A press inside the shape in hand is for it, filled or not, whatever lies over or under it.
	const inHand = geometryTarget(state);
	const [hit] = inHand && isInside(inHand, pointer.doc) ? [inHand] : pickableAt(pointer.doc);

	if (!hit) {
		if (!state.selection.editingId) {
			state.select(NO_SELECTION);
		}

		drag = null;

		return;
	}

	const id = hit.base.id;
	takeInHand(id, ownSurfaceAt(hit, pointer.doc));

	if (
		state.selection.editingId !== id &&
		!(state.selection.shapeIds.length === 1 && state.selection.shapeIds[0] === id)
	) {
		state.select({ ...NO_SELECTION, shapeIds: [id] });
	}

	drag = { kind: "lay", from: pointer.doc, key, hasMoved: false };
};

const hover = (pointer: IPointer) => {
	const geometry = gradientGeometryOf(editor());
	const part = geometry ? partAt(geometry, pointer.doc) : null;
	const cursor = part ? (part.kind === "line" ? "copy" : "grab") : null;

	if (toolOverlay().cursor !== cursor) {
		setOverlay({ cursor });
	}
};

const onMove = (pointer: IPointer, isDown: boolean) => {
	const state = editor();

	if (!isDown || !drag) {
		hover(pointer);

		return;
	}

	if (drag.kind === "lay") {
		if (!drag.hasMoved && distance(drag.from, pointer.doc) < reach(4)) {
			return;
		}

		drag.hasMoved = true;
		const target = gradientTargetOf(state);
		const placed = target ? boxOfTarget(state, target) : null;

		if (!target || !placed) {
			return;
		}

		const before = paintOfTarget(state, target);
		const span = before && "span" in before ? before.span : "surface";
		const stops = stopsFrom(before);
		const from = shareOfSpot(placed.posed, placed.box, drag.from);
		// A radial gradient stays one: the drag is from its middle to its edge.
		const paint: TGradient =
			before?.kind === "conic"
				? {
						...before,
						gradientCenter: from,
						gradientRadius: radiusShare(placed, drag.from, pointer.doc),
						gradientAngle: angleOf(placed.posed, drag.from, pointer.doc),
					}
				: before?.kind === "radial"
					? {
							...before,
							gradientCenter: from,
							gradientRadius: radiusShare(placed, drag.from, pointer.doc),
						}
					: {
							kind: "linear",
							stops,
							span,
							gradientAngle: angleOf(placed.posed, drag.from, pointer.doc),
							gradientLine: [from, shareOfSpot(placed.posed, placed.box, pointer.doc)],
						};
		setPaintOfTarget(target, paint, drag.key);

		return;
	}

	const geometry = gradientGeometryOf(state);

	if (!geometry) {
		return;
	}

	if (drag.kind === "either") {
		const moved: TVec = [pointer.doc[0] - drag.from[0], pointer.doc[1] - drag.from[1]];

		if (Math.hypot(moved[0], moved[1]) < reach(4)) {
			return;
		}

		const sign = drag.end === "start" ? 1 : -1;
		const axis: TVec = [
			(geometry.end[0] - geometry.start[0]) * sign,
			(geometry.end[1] - geometry.start[1]) * sign,
		];
		const length = Math.hypot(axis[0], axis[1]) || 1;
		const along = (moved[0] * axis[0] + moved[1] * axis[1]) / length;
		const across = Math.abs(moved[0] * axis[1] - moved[1] * axis[0]) / length;
		drag =
			along > 0 && along > across * 1.5
				? { kind: "stop", index: drag.index, key: drag.key, isOff: false }
				: { kind: drag.end, key: drag.key };
	}

	const { paint, posed, box, target } = geometry;

	if (drag.kind === "stop") {
		const { index } = drag;
		const { t, away } = alongLine(geometry, pointer.doc);
		drag.isOff = paint.stops.length > 2 && away > reach(OFF_LINE);
		state.setStatus(drag.isOff ? "Release to remove this stop" : `Stop at ${Math.round(t * 100)}%`);
		setPaintOfTarget(
			target,
			withStops(
				paint,
				paint.stops.map((stop, i) => (i === index ? { ...stop, offset: t } : stop)),
			),
			drag.key,
		);

		return;
	}

	if (paint.kind === "conic") {
		// Its middle, and the end of its first colour's line: which way that points and how far it reaches.
		setPaintOfTarget(
			target,
			drag.kind === "start"
				? { ...paint, gradientCenter: shareOfSpot(posed, box, pointer.doc) }
				: {
						...paint,
						gradientRadius: radiusShare(geometry, geometry.start, pointer.doc),
						gradientAngle: angleOf(posed, geometry.start, pointer.doc),
					},
			drag.key,
		);

		return;
	}

	if (paint.kind === "radial") {
		setPaintOfTarget(
			target,
			drag.kind === "start"
				? { ...paint, gradientCenter: shareOfSpot(posed, box, pointer.doc) }
				: { ...paint, gradientRadius: radiusShare(geometry, geometry.start, pointer.doc) },
			drag.key,
		);

		return;
	}

	const [from, to] = lineOf(geometry);
	const here = shareOfSpot(posed, box, pointer.doc);
	const start = drag.kind === "start" ? pointer.doc : geometry.start;
	const end = drag.kind === "end" ? pointer.doc : geometry.end;
	setPaintOfTarget(
		target,
		{
			...paint,
			gradientLine: drag.kind === "start" ? [here, to] : [from, here],
			gradientAngle: angleOf(posed, start, end),
		},
		drag.key,
	);
};

const onUp = () => {
	const state = editor();

	if (drag?.kind === "stop" && drag.isOff) {
		const geometry = gradientGeometryOf(state);
		const { index } = drag;

		if (geometry && geometry.paint.stops.length > 2) {
			setPaintOfTarget(
				geometry.target,
				withStops(
					geometry.paint,
					geometry.paint.stops.filter((_, i) => i !== index),
				),
				drag.key,
			);
			state.setPickedStop(Math.max(index - 1, 0));
		}
	}

	drag = null;
	state.endCoalescing();
	state.setStatus(null);
};

export const gradientTool: ITool = {
	id: "gradient",
	name: "Gradient",
	key: "L",
	hint: "Drag across a shape: lay a gradient · Drag an end or a stop: move it (a stop on an end: drag it inward; on a middle: Alt+drag) · Double-click the line: add a stop · Drag a stop off the line: remove it",
	cursor: "crosshair",
	onDown,
	onMove,
	onUp,
	onCancel: () => {
		const had = drag !== null;
		drag = null;

		return had;
	},
};
