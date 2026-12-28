import { lightReachOf } from "#/doc/display/lights";
import { type IPosedShape, type IScene } from "#/doc/display/posed";
import { localBoundsOf } from "#/doc/display/reach";
import { sceneOf } from "#/doc/display/scene";
import { stampsOf } from "#/doc/display/stamps";
import { curveOfEdge, type TCurve } from "#/doc/geometry/bezier";
import { polygonsOfSurface } from "#/doc/geometry/topology";
import { pathOfGroup } from "#/doc/groups";
import { mirrorAxesOf } from "#/doc/operations";
import { type IDrawnPixels, type IPixelPicture, NOTHING, pictureOf } from "#/doc/pixels/draw";
import type { TToolSets } from "#/doc/pixels/tools";
import { draggedFrame } from "#/editor/canvas/artboardFrame";
import { cornerHandlesOf } from "#/editor/canvas/cornerHandles";
import { gizmoOf, ROOM_FOR_MIDDLE } from "#/editor/canvas/gizmo";
import { gradientGeometryOf } from "#/editor/canvas/gradientHandles";
import { boundsOfShapes, handlePosition } from "#/editor/canvas/hitTest";
import { coneHandlesOf } from "#/editor/canvas/lightCone";
import { sceneShown } from "#/editor/canvas/shown";
import { textBoxHandleOf } from "#/editor/canvas/textBoxHandle";
import { guideDrag, hoveredGuide, shownGuides } from "#/editor/commands/guides";
import { blockGizmoOf } from "#/editor/pixels/blockGizmo";
import { edgesFor } from "#/editor/pixels/edges";
import { useOnionSkin } from "#/editor/pixels/frames";
import { pixelOptions, pixelToolOf } from "#/editor/pixels/options";
import { pictureInHand } from "#/editor/pixels/pictures";
import { selectedOutline } from "#/editor/pixels/selection";
import { editor, type IEditorState, toScreen } from "#/editor/store/store";
import { pointsOfSelection } from "#/editor/tools/edit";
import { pickedOutline } from "#/editor/tools/pixelBlocks";
import type { IToolOverlay } from "#/editor/tools/types";
import { parseColor, withAlpha } from "#/lib/color";
import { chromeFont } from "#/lib/look";
import { applyMatrix, clamp, isEmptyBounds, multiply, TAU, type TVec } from "#/lib/math";

import { spareCanvas } from "./context";
import { drawPixelGrid } from "./pixelGrid";
import { drawPixelLights } from "./pixelLights";
import { changedSince, pixelCanvasOf } from "./pixelPictures";
import { canvasTokens } from "./tokens";

/**
 * The editor's own marks over the artwork: the artboard's frame, the grid, selections,
 * points and handles, and whatever the tool in hand is previewing. Drawn straight to the
 * canvas in screen pixels; none of it is part of the document or of any export.
 */

type TContext = CanvasRenderingContext2D;

type TState = Pick<
	IEditorState,
	"doc" | "time" | "selection" | "view" | "preferences" | "tool" | "viewportSize" | "isInPixels"
>;

/**
 * A shape's edges as a path on screen. `isAsDrawn` follows its rounded corners (the outline of
 * what's seen); without it the edges run to their points, which is what editing works on.
 */
/** Adds a shape's edges to the path being built, through `matrix` (its own, by default). */
const traceEdges = (
	ctx: TContext,
	state: TState,
	posed: IPosedShape,
	edgeIds?: Set<string>,
	isAsDrawn = false,
	matrix = posed.matrix,
) => {
	const { shape, index } = posed;
	const corners = isAsDrawn ? index.corners : null;
	const trace = (curve: TCurve) => {
		const [from, one, two, to] = curve.map((p) => toScreen(state.view, applyMatrix(matrix, p)));
		ctx.moveTo(from[0], from[1]);
		ctx.bezierCurveTo(one[0], one[1], two[0], two[1], to[0], to[1]);
	};

	for (const edge of shape.edges) {
		if (edgeIds && !edgeIds.has(edge.id)) {
			continue;
		}

		const a = index.pointById.get(edge.a);
		const b = index.pointById.get(edge.b);

		if (!a || !b) {
			continue;
		}

		trace(corners?.curveByEdge.get(edge.id) ?? curveOfEdge(edge, [a.x, a.y], [b.x, b.y]));
	}

	for (const corner of corners?.cornerByPoint.values() ?? []) {
		trace(corner.curve);
	}
};

const edgePath = (
	ctx: TContext,
	state: TState,
	posed: IPosedShape,
	edgeIds?: Set<string>,
	isAsDrawn = false,
) => {
	ctx.beginPath();
	traceEdges(ctx, state, posed, edgeIds, isAsDrawn);
};

/** The most stamps outlined on the overlay; past that, the line alone shows what's selected. */
const MAX_OUTLINED_STAMPS = 400;

/** A shape's lines as drawn, and the outlines of its stamps, so what it draws shows as it. */
const outlinePath = (ctx: TContext, state: TState, scene: IScene, posed: IPosedShape) => {
	edgePath(ctx, state, posed, undefined, true);
	const stamped = stampsOf(scene, posed);

	if (!stamped || stamped.placements.length > MAX_OUTLINED_STAMPS) {
		return;
	}

	for (const placement of stamped.placements) {
		for (const member of stamped.members) {
			for (const copy of member.copies) {
				traceEdges(ctx, state, member, undefined, true, multiply(placement, copy));
			}
		}
	}
};

/**
 * The most lines of a shape outlined one by one where no two of them meet. Past that they're the
 * rows a pattern is drawn in, and outlined they'd hide it.
 */
const MAX_OUTLINED_LINES = 60;

const isRows = ({ shape }: IPosedShape) =>
	shape.edges.length > MAX_OUTLINED_LINES && shape.points.length === shape.edges.length * 2;

/** Outlines shapes in the accent, each as it's drawn, and those that are rows by one box round them all. */
const outlineShapes = (
	ctx: TContext,
	state: TState,
	scene: IScene,
	shapes: IPosedShape[],
	{ alpha, width }: { alpha: number; width: number },
) => {
	ctx.strokeStyle = withAlpha(canvasTokens().accent, alpha);
	ctx.lineWidth = width;
	const rows = shapes.filter(isRows);

	for (const posed of rows.length > 0 ? shapes.filter((one) => !isRows(one)) : shapes) {
		outlinePath(ctx, state, scene, posed);
		ctx.stroke();
	}

	if (rows.length > 0) {
		const { minX, minY, maxX, maxY } = boundsOfShapes(rows);
		const [left, top] = toScreen(state.view, [minX, minY]);
		const [right, bottom] = toScreen(state.view, [maxX, maxY]);
		ctx.strokeRect(left, top, right - left, bottom - top);
	}
};

/** How what's pointed at is outlined, on the canvas and from its row in the layers list. */
const POINTED = { alpha: 0.6, width: 1.5 };

const surfacePath = (ctx: TContext, state: TState, posed: IPosedShape, key: string) => {
	const surface = posed.topology.surfaces.find((candidate) => candidate.key === key);
	ctx.beginPath();

	if (!surface) {
		return;
	}

	for (const polygon of polygonsOfSurface(surface, posed.index)) {
		polygon.forEach((p, i) => {
			const [x, y] = toScreen(state.view, applyMatrix(posed.matrix, p));

			if (i === 0) {
				ctx.moveTo(x, y);
			} else {
				ctx.lineTo(x, y);
			}
		});
		ctx.closePath();
	}
};

const square = (ctx: TContext, at: TVec, size: number) => {
	ctx.beginPath();
	ctx.rect(Math.round(at[0] - size / 2) + 0.5, Math.round(at[1] - size / 2) + 0.5, size, size);
};

const drawArtboard = (ctx: TContext, state: TState) => {
	const { doc, view, preferences } = state;
	const tokens = canvasTokens();
	const [x, y] = toScreen(view, [0, 0]);
	const width = doc.width * view.zoom;
	const height = doc.height * view.zoom;

	if (preferences.showsGrid && preferences.gridSize * view.zoom >= 5) {
		ctx.beginPath();

		for (let gx = 0; gx <= doc.width + 1e-6; gx += preferences.gridSize) {
			const sx = Math.round(x + gx * view.zoom) + 0.5;
			ctx.moveTo(sx, y);
			ctx.lineTo(sx, y + height);
		}

		for (let gy = 0; gy <= doc.height + 1e-6; gy += preferences.gridSize) {
			const sy = Math.round(y + gy * view.zoom) + 0.5;
			ctx.moveTo(x, sy);
			ctx.lineTo(x + width, sy);
		}

		ctx.strokeStyle = withAlpha(tokens.text, 0.05);
		ctx.lineWidth = 1;
		ctx.stroke();
	}

	ctx.strokeStyle = withAlpha(tokens.text, 0.16);
	ctx.lineWidth = 1;
	ctx.strokeRect(
		Math.round(x) - 0.5,
		Math.round(y) - 0.5,
		Math.round(width) + 1,
		Math.round(height) + 1,
	);
};

const drawOrigin = (ctx: TContext, state: TState, posed: IPosedShape) => {
	const tokens = canvasTokens();
	const { origin } = posed.shape;
	const [x, y] = toScreen(state.view, applyMatrix(posed.matrix, origin));
	ctx.strokeStyle = tokens.amber;
	ctx.lineWidth = 1;
	// The lines a mirror reflects across, dashed through the origin and a little past the shape.
	const box = localBoundsOf(posed.shape);
	const past = 24 / state.view.zoom;
	ctx.setLineDash([5, 4]);

	for (const axis of isEmptyBounds(box) ? [] : mirrorAxesOf(posed.shape.symmetry.kind)) {
		const ends: TVec[] =
			axis === 0
				? [
						[origin[0], Math.min(box.minY, origin[1]) - past],
						[origin[0], Math.max(box.maxY, origin[1]) + past],
					]
				: [
						[Math.min(box.minX, origin[0]) - past, origin[1]],
						[Math.max(box.maxX, origin[0]) + past, origin[1]],
					];
		const [from, to] = ends.map((end) => toScreen(state.view, applyMatrix(posed.matrix, end)));
		ctx.beginPath();
		ctx.moveTo(from[0], from[1]);
		ctx.lineTo(to[0], to[1]);
		ctx.stroke();
	}

	ctx.setLineDash([]);
	ctx.beginPath();
	ctx.arc(x, y, 3.5, 0, TAU);
	ctx.moveTo(x - 7, y);
	ctx.lineTo(x + 7, y);
	ctx.moveTo(x, y - 7);
	ctx.lineTo(x, y + 7);
	ctx.stroke();
};

/** A spotlight's cone: its two edges and an arc between them, as far as its light reaches. */
const drawLightCone = (ctx: TContext, state: TState, posed: IPosedShape) => {
	const cone = coneHandlesOf(posed, state.view.zoom);

	if (!cone) {
		return;
	}

	const from = toScreen(state.view, cone.from);
	const { turn } = cone;
	const length = lightReachOf(state.doc, posed.shape) * state.view.zoom;
	ctx.strokeStyle = withAlpha(canvasTokens().accent, 0.9);
	ctx.lineWidth = 1;
	ctx.setLineDash([5, 4]);
	ctx.beginPath();

	if (cone.halfWidth < Math.PI) {
		ctx.moveTo(from[0], from[1]);
		ctx.lineTo(
			from[0] + Math.cos(turn - cone.halfWidth) * length,
			from[1] + Math.sin(turn - cone.halfWidth) * length,
		);
	}

	ctx.arc(from[0], from[1], length, turn - cone.halfWidth, turn + cone.halfWidth);

	if (cone.halfWidth < Math.PI) {
		ctx.lineTo(from[0], from[1]);
	}

	ctx.stroke();
	ctx.setLineDash([]);
	// Its handles: a ring on the middle line that aims it, a dot on each edge that opens it.
	const tokens = canvasTokens();
	const aim = toScreen(state.view, cone.aim);
	ctx.strokeStyle = withAlpha(tokens.accent, 0.5);
	ctx.beginPath();
	ctx.moveTo(from[0], from[1]);
	ctx.lineTo(aim[0], aim[1]);
	ctx.stroke();
	ctx.strokeStyle = tokens.accent;
	ctx.lineWidth = 1.5;
	ctx.fillStyle = tokens.bg;
	ctx.beginPath();
	ctx.arc(aim[0], aim[1], 5, 0, TAU);
	ctx.fill();
	ctx.stroke();
	ctx.fillStyle = tokens.accent;

	for (const edge of cone.edges) {
		const at = toScreen(state.view, edge);
		ctx.beginPath();
		ctx.arc(at[0], at[1], 3.5, 0, TAU);
		ctx.fill();
	}

	ctx.lineWidth = 1;
};

const drawSelection = (ctx: TContext, state: TState) => {
	const tokens = canvasTokens();
	const scene = sceneOf(state.doc, state.time);
	const selected = state.selection.shapeIds.flatMap((id) => scene.byId.get(id) ?? []);
	outlineShapes(ctx, state, scene, selected, { alpha: 0.9, width: 1 });
	const own = gizmoOf(state);
	// Blocks picked in a picture have handles of their own in place of the picture's.
	const gizmo = own ?? blockGizmoOf(state);

	if (!gizmo) {
		return;
	}

	const [x1, y1] = toScreen(state.view, [gizmo.bounds.minX, gizmo.bounds.minY]);
	const [x2, y2] = toScreen(state.view, [gizmo.bounds.maxX, gizmo.bounds.maxY]);

	// Scaled down to nothing: there's no box to draw handles on.
	if (Math.abs(x2 - x1) < 0.5 && Math.abs(y2 - y1) < 0.5) {
		return;
	}

	ctx.strokeStyle = withAlpha(tokens.accent, 0.55);
	ctx.setLineDash([4, 3]);
	ctx.strokeRect(
		Math.round(x1) - 0.5,
		Math.round(y1) - 0.5,
		Math.round(x2 - x1) + 1,
		Math.round(y2 - y1) + 1,
	);
	ctx.setLineDash([]);

	if (state.tool !== "select") {
		return;
	}

	const turn = toScreen(state.view, gizmo.turnAt);
	const top = toScreen(state.view, [gizmo.center[0], gizmo.bounds.minY]);
	ctx.beginPath();
	ctx.moveTo(top[0], top[1]);
	ctx.lineTo(turn[0], turn[1]);
	ctx.stroke();
	ctx.fillStyle = tokens.bg;
	ctx.strokeStyle = tokens.accent;
	ctx.beginPath();
	ctx.arc(turn[0], turn[1], 4.5, 0, TAU);
	ctx.fill();
	ctx.stroke();

	for (const handle of gizmo.handles) {
		square(ctx, toScreen(state.view, handle.at), 7);
		ctx.fill();
		ctx.stroke();
	}

	if (!own) {
		return;
	}

	if (selected.length === 1) {
		drawOrigin(ctx, state, selected[0]);
		drawLightCone(ctx, state, selected[0]);
	}

	const textBox = textBoxHandleOf(state);

	if (textBox) {
		// Where the text wraps, and the bar that moves it: solid once the text has a box.
		const from = toScreen(state.view, textBox.line[0]);
		const to = toScreen(state.view, textBox.line[1]);
		const [x, y] = toScreen(state.view, textBox.at);
		const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
		const along: TVec = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
		ctx.strokeStyle = tokens.accent;

		if (textBox.isWrapped) {
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(from[0], from[1]);
			ctx.lineTo(to[0], to[1]);
			ctx.stroke();
		}

		ctx.lineCap = "round";
		ctx.lineWidth = 6;
		ctx.strokeStyle = tokens.accent;
		ctx.beginPath();
		ctx.moveTo(x - along[0] * 7, y - along[1] * 7);
		ctx.lineTo(x + along[0] * 7, y + along[1] * 7);
		ctx.stroke();

		if (!textBox.isWrapped) {
			ctx.lineWidth = 3;
			ctx.strokeStyle = tokens.bg;
			ctx.stroke();
		}

		ctx.lineCap = "butt";
		ctx.lineWidth = 1;
	}
};

const drawEditing = (ctx: TContext, state: TState, overlay: IToolOverlay) => {
	const tokens = canvasTokens();
	const { selection } = state;
	const posed = sceneOf(state.doc, state.time).byId.get(selection.editingId ?? "");

	if (!posed) {
		return;
	}

	const { shape, index, matrix } = posed;
	const onScreen = (p: TVec) => toScreen(state.view, applyMatrix(matrix, p));

	// Selected surfaces, tinted.
	for (const key of selection.surfaceKeys) {
		surfacePath(ctx, state, posed, key);
		ctx.fillStyle = withAlpha(tokens.accent, 0.22);
		ctx.fill("evenodd");
	}

	const hover = overlay.hover && overlay.hover.shapeId === shape.id ? overlay.hover : null;

	if (hover?.surfaceKey !== undefined && !selection.surfaceKeys.includes(hover.surfaceKey)) {
		surfacePath(ctx, state, posed, hover.surfaceKey);
		ctx.fillStyle = withAlpha(tokens.accent, 0.1);
		ctx.fill("evenodd");
	}

	// Every edge as a hairline, so hidden and unstroked ones can be found too.
	edgePath(ctx, state, posed);
	ctx.strokeStyle = withAlpha(tokens.accent, 0.55);
	ctx.lineWidth = 1;
	ctx.stroke();

	if (hover?.edgeId !== undefined) {
		edgePath(ctx, state, posed, new Set([hover.edgeId]));
		ctx.strokeStyle = withAlpha(tokens.text, 0.9);
		ctx.lineWidth = 2;
		ctx.stroke();
	}

	if (selection.edgeIds.length > 0) {
		edgePath(ctx, state, posed, new Set(selection.edgeIds));
		ctx.strokeStyle = tokens.amber;
		ctx.lineWidth = 2;
		ctx.stroke();
	}

	// Curve handles of whatever is selected.
	const taken = pointsOfSelection(shape, selection);
	ctx.lineWidth = 1;

	for (const edge of shape.edges) {
		for (const end of ["a", "b"] as const) {
			const pointId = end === "a" ? edge.a : edge.b;
			const point = index.pointById.get(pointId);
			const spot = taken.has(pointId) ? handlePosition(posed, edge.id, end) : null;

			if (!point || !spot) {
				continue;
			}

			const from = onScreen([point.x, point.y]);
			const to = onScreen(spot);
			ctx.strokeStyle = withAlpha(tokens.amber, 0.8);
			ctx.beginPath();
			ctx.moveTo(from[0], from[1]);
			ctx.lineTo(to[0], to[1]);
			ctx.stroke();
			ctx.fillStyle = tokens.bg;
			ctx.beginPath();
			ctx.arc(to[0], to[1], 3.5, 0, TAU);
			ctx.fill();
			ctx.stroke();
		}
	}

	// Points: hollow squares, filled when selected. Too many to tell apart are left out.
	if (shape.points.length <= 4000) {
		const picked = new Set(selection.pointIds);

		for (const point of shape.points) {
			const at = onScreen([point.x, point.y]);
			const isPicked = picked.has(point.id);
			const isHovered = hover?.pointId === point.id;
			square(ctx, at, isPicked || isHovered ? 7 : 5);
			ctx.fillStyle = isPicked ? tokens.amber : isHovered ? tokens.text : tokens.bg;
			ctx.strokeStyle = isPicked ? tokens.amber : tokens.accent;
			ctx.fill();
			ctx.stroke();
		}
	}

	// A ring inside each selected corner, to drag its round larger or smaller.
	ctx.lineWidth = 1.5;

	for (const handle of cornerHandlesOf(posed, selection.pointIds, state.view.zoom)) {
		const at = toScreen(state.view, handle.at);
		ctx.fillStyle = handle.radius > 0 ? tokens.accent : tokens.bg;
		ctx.strokeStyle = tokens.accent;
		ctx.beginPath();
		ctx.arc(at[0], at[1], 3.5, 0, TAU);
		ctx.fill();
		ctx.stroke();
	}

	ctx.lineWidth = 1;

	if (shape.symmetry.kind !== "none") {
		drawOrigin(ctx, state, posed);
	}
};

/** The lines being drawn where they repeat, fainter than under the pointer. */
const drawCopies = (
	ctx: TContext,
	state: TState,
	{ lines, curves, trail, copies }: IToolOverlay,
) => {
	ctx.save();
	ctx.strokeStyle = withAlpha(canvasTokens().accent, 0.55);
	ctx.lineWidth = 1;
	ctx.beginPath();

	for (const copy of copies) {
		const onScreen = (p: TVec) => toScreen(state.view, applyMatrix(copy, p));

		for (const [from, to] of lines) {
			ctx.moveTo(...onScreen(from));
			ctx.lineTo(...onScreen(to));
		}

		for (const [a, b, c, d] of curves) {
			ctx.moveTo(...onScreen(a));
			ctx.bezierCurveTo(...onScreen(b), ...onScreen(c), ...onScreen(d));
		}

		trail.forEach((p, i) => {
			ctx[i === 0 ? "moveTo" : "lineTo"](...onScreen(p));
		});
	}

	ctx.stroke();
	ctx.restore();
};

/** A brush's pixels in one color, a pixel to a pixel: put there in one go, however many there are. */
const pictureOfTip = ({ size, inked }: { size: number; inked: Uint8Array }, color: string) => {
	const picture = spareCanvas();
	picture.width = size;
	picture.height = size;
	const ctx = picture.getContext("2d");

	if (ctx) {
		const image = ctx.createImageData(size, size);
		inked.forEach((one, i) => {
			image.data[i * 4 + 3] = one * 255;
		});
		ctx.putImageData(image, 0, 0);
		ctx.globalCompositeOperation = "source-in";
		ctx.fillStyle = color;
		ctx.fillRect(0, 0, size, size);
	}

	return picture;
};

/** What a brush touches: a thin line round its pixels, dark under light so it shows on any color. */
const drawBrush = (
	ctx: TContext,
	state: TState,
	{ outline, resizing }: NonNullable<IToolOverlay["brush"]>,
) => {
	const tokens = canvasTokens();
	const onScreen = (p: TVec) => toScreen(state.view, p);
	ctx.save();

	if (resizing) {
		if ("tip" in resizing) {
			const { size, place } = resizing.tip;
			ctx.save();
			const { zoom, x, y } = state.view;
			ctx.transform(...multiply([zoom, 0, 0, zoom, x, y], place));
			ctx.imageSmoothingEnabled = false;
			ctx.drawImage(pictureOfTip(resizing.tip, withAlpha(tokens.hot, 0.65)), 0, 0, size, size);
			ctx.restore();
		} else {
			ctx.fillStyle = withAlpha(tokens.hot, 0.65);
			ctx.beginPath();

			for (const cell of resizing.cells) {
				cell.forEach((p, i) => {
					ctx[i === 0 ? "moveTo" : "lineTo"](...onScreen(p));
				});
				ctx.closePath();
			}

			ctx.fill();
		}
	}

	ctx.lineCap = "square";

	for (const [color, width] of [
		[withAlpha(tokens.bg, 0.8), 3],
		[tokens.text, 1],
	] as const) {
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.beginPath();

		for (const [from, to] of outline) {
			ctx.moveTo(...onScreen(from));
			ctx.lineTo(...onScreen(to));
		}

		ctx.stroke();
	}

	if (resizing) {
		const ends = outline.map(([from]) => onScreen(from));
		const right = Math.max(...ends.map(([x]) => x));
		const middle = (Math.min(...ends.map(([, y]) => y)) + Math.max(...ends.map(([, y]) => y))) / 2;
		ctx.font = chromeFont(11);
		const width = Math.ceil(Math.max(...resizing.words.map((one) => ctx.measureText(one).width)));
		const height = resizing.words.length * 16 + 8;
		const { viewportSize } = state;
		// Beside the brush, and always in the window however large it gets.
		const left = Math.round(clamp(right + 12, 4, Math.max(viewportSize.width - width - 20, 4)));
		const top = Math.round(
			clamp(middle - height / 2, 4, Math.max(viewportSize.height - height - 4, 4)),
		);
		ctx.fillStyle = tokens.surface;
		ctx.fillRect(left, top, width + 16, height);
		ctx.fillStyle = tokens.text;
		ctx.textBaseline = "middle";
		resizing.words.forEach((one, i) => {
			ctx.fillText(one, left + 8, top + 12 + i * 16 + 0.5);
		});
	}

	ctx.restore();
};

/** The last ghosts drawn: the same pixels are drawn into again. */
const ghosts = new Map<string, { of: IPixelPicture; under: IPixelPicture; ghost: IPixelPicture }>();

/** A picture in one color, where another has nothing: it never covers what's being drawn. */
const ghostOf = (key: string, of: IPixelPicture, under: IPixelPicture, color: string) => {
	const known = ghosts.get(key);

	if (known?.of === of && known.under === under) {
		return known.ghost;
	}

	const { width, height } = of;
	const isSameSize = known?.ghost.at.length === of.at.length && known.ghost.width === width;
	const at = isSameSize ? known.ghost.at : new Uint16Array(width * height);
	const whole = { left: 0, top: 0, right: width, bottom: height };
	// At a stroke's every move, only the little that it changed.
	const box = (isSameSize && known.of === of && changedSince(under, known.under)) || whole;

	for (let y = box.top; y < box.bottom; y++) {
		for (let i = y * width + box.left; i < y * width + box.right; i++) {
			at[i] = under.at[i] === NOTHING && of.at[i] !== NOTHING ? 0 : NOTHING;
		}
	}

	const { r, g, b } = parseColor(color);
	const ghost: IPixelPicture = {
		width,
		height,
		at,
		table: Uint8Array.from([r, g, b]),
		since: isSameSize ? { picture: known.ghost, box } : undefined,
	};
	ghosts.set(key, { of, under, ghost });

	return ghost;
};

const NO_SETS: TToolSets = {};

/** Puts a picture as large as a shape's own right over it. */
const putOver = (
	ctx: TContext,
	state: TState,
	posed: IPosedShape,
	picture: IPixelPicture,
	opacity: number,
) => {
	const { minX, minY, maxX, maxY } = localBoundsOf(posed.shape);
	ctx.save();
	ctx.translate(...toScreen(state.view, [0, 0]));
	ctx.scale(state.view.zoom, state.view.zoom);
	ctx.transform(...posed.matrix);
	ctx.imageSmoothingEnabled = false;
	ctx.globalAlpha = opacity;
	ctx.drawImage(pixelCanvasOf(picture), minX, minY, maxX - minX, maxY - minY);
	ctx.restore();
};

/** The frames next to the one that's drawn on, faint, where it has nothing itself. */
const drawOnionSkin = (ctx: TContext, state: TState) => {
	const { showsBefore, showsAfter } = useOnionSkin.getState();
	const inHand = state.isInPixels && state.tool === "pixels" ? pictureInHand(state) : null;

	if (!inHand || inHand.pixels.frames.length < 2 || (!showsBefore && !showsAfter)) {
		return;
	}

	const posed = sceneShown(state).byId.get(inHand.id);
	const pixels = posed?.shape.pixels;
	// As the document has them: the picture that's shown is another one at every move of a stroke.
	const kept = pictureInHand(editor())?.pixels;

	if (!posed || !pixels || !kept) {
		return;
	}

	const { frames } = kept;
	const at = frames.findIndex(({ id }) => id === posed.pixelFrameId);
	const tokens = canvasTokens();
	const under = pictureOf(pixels, posed.pixelFrameId);

	for (const [key, frame, color] of [
		["before", showsBefore ? frames[at - 1] : undefined, tokens.hot],
		["after", showsAfter ? frames[at + 1] : undefined, tokens.accent],
	] as const) {
		if (frame) {
			const ghost = ghostOf(key, pictureOf(kept, frame.id), under, color);
			putOver(ctx, state, posed, ghost, 0.35);
		}
	}
};

/** The marked edges as a picture, kept with the edges they're of. */
const edgePictures = new WeakMap<IDrawnPixels, IPixelPicture>();

/** Where the tool in hand can work, for one that only works along edges. */
const drawPixelEdges = (ctx: TContext, state: TState) => {
	const options = pixelOptions();
	const inHand = state.isInPixels && state.tool === "pixels" ? pictureInHand(editor()) : null;
	const tool = pixelToolOf(options);
	const posed = inHand && sceneShown(state).byId.get(inHand.id);

	if (!inHand || !posed || !tool?.worksAt || !options.showsEdges) {
		return;
	}

	// As the document has it: a stroke goes by what was there when it began.
	const edges = edgesFor(inHand.pixels, {
		tool,
		sets: options.toolSets[tool.id] ?? NO_SETS,
		frameId: posed.pixelFrameId ?? inHand.pixels.frames[0].id,
		layerId: options.layerId,
	});
	let picture = edgePictures.get(edges);

	if (!picture) {
		const { r, g, b } = parseColor(canvasTokens().hot);
		picture = { ...edges, table: Uint8Array.from([r, g, b]) };
		edgePictures.set(edges, picture);
	}

	putOver(ctx, state, posed, picture, 0.85);
};

const drawToolOverlay = (ctx: TContext, state: TState, overlay: IToolOverlay) => {
	const tokens = canvasTokens();
	const onScreen = (p: TVec) => toScreen(state.view, p);
	ctx.lineWidth = 1.5;
	ctx.strokeStyle = tokens.accent;
	ctx.lineJoin = "round";
	ctx.beginPath();

	for (const [from, to] of overlay.lines) {
		const a = onScreen(from);
		const b = onScreen(to);
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
	}

	for (const curve of overlay.curves) {
		const [a, b, c, d] = curve.map(onScreen);
		ctx.moveTo(a[0], a[1]);
		ctx.bezierCurveTo(b[0], b[1], c[0], c[1], d[0], d[1]);
	}

	overlay.trail.forEach((p, i) => {
		const [x, y] = onScreen(p);

		if (i === 0) {
			ctx.moveTo(x, y);
		} else {
			ctx.lineTo(x, y);
		}
	});
	ctx.stroke();

	if (overlay.copies.length > 0) {
		drawCopies(ctx, state, overlay);
	}

	drawOnionSkin(ctx, state);

	const selected = selectedOutline(state);

	if (selected.length > 0) {
		ctx.save();
		ctx.beginPath();

		for (const [from, to] of selected) {
			ctx.moveTo(...onScreen(from));
			ctx.lineTo(...onScreen(to));
		}

		// Dark and light dashes: seen on any color, and it holds still.
		ctx.lineWidth = 1;
		ctx.strokeStyle = tokens.bg;
		ctx.stroke();
		ctx.setLineDash([4, 4]);
		ctx.strokeStyle = tokens.text;
		ctx.stroke();
		ctx.restore();
	}

	// With a brush in hand it's the block its stroke stays with; one that's picked shows fainter then.
	const onBlock = overlay.brush?.onBlock;

	for (const [outline, color] of [
		[pickedOutline(state), onBlock ? withAlpha(tokens.accent, 0.35) : tokens.accent],
		[onBlock ?? [], tokens.accent],
	] as const) {
		if (outline.length === 0) {
			continue;
		}

		ctx.save();
		ctx.strokeStyle = color;
		ctx.lineWidth = 2;
		ctx.lineCap = "square";
		ctx.beginPath();

		for (const [from, to] of outline) {
			ctx.moveTo(...onScreen(from));
			ctx.lineTo(...onScreen(to));
		}

		ctx.stroke();
		ctx.restore();
	}

	if (overlay.brush) {
		drawBrush(ctx, state, overlay.brush);
	}

	if (overlay.sample) {
		drawSample(ctx, tokens, toScreen(state.view, overlay.sample.at), overlay.sample);
	}

	if (overlay.dots.length > 0) {
		ctx.fillStyle = tokens.accent;
		ctx.beginPath();

		for (const dot of overlay.dots) {
			const [x, y] = onScreen(dot);
			ctx.moveTo(x + 2, y);
			ctx.arc(x, y, 2, 0, Math.PI * 2);
		}

		ctx.fill();
	}

	for (const [from, to] of overlay.handles) {
		const a = onScreen(from);
		const b = onScreen(to);
		ctx.strokeStyle = withAlpha(tokens.amber, 0.9);
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		ctx.stroke();
		ctx.fillStyle = tokens.bg;
		ctx.beginPath();
		ctx.arc(b[0], b[1], 3.5, 0, TAU);
		ctx.fill();
		ctx.stroke();
	}

	if (overlay.box) {
		const [x1, y1] = onScreen([overlay.box.minX, overlay.box.minY]);
		const [x2, y2] = onScreen([overlay.box.maxX, overlay.box.maxY]);
		ctx.lineWidth = 1;
		ctx.strokeStyle = tokens.accent;

		if (overlay.isSelectionBox) {
			ctx.fillStyle = withAlpha(tokens.accent, 0.08);
			ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
			ctx.setLineDash([4, 3]);
		}

		ctx.strokeRect(
			Math.round(x1) + 0.5,
			Math.round(y1) + 0.5,
			Math.round(x2 - x1),
			Math.round(y2 - y1),
		);
		ctx.setLineDash([]);
	}

	if (overlay.snap) {
		// What the pointer has caught on: a ring for a point, a diamond for an edge, a cross for the grid.
		const [x, y] = onScreen(overlay.snap.at);
		ctx.strokeStyle = tokens.amber;
		ctx.lineWidth = 1.5;
		ctx.beginPath();

		if (overlay.snap.kind === "point") {
			ctx.arc(x, y, 7, 0, TAU);
		} else if (overlay.snap.kind === "edge") {
			ctx.moveTo(x, y - 7);
			ctx.lineTo(x + 7, y);
			ctx.lineTo(x, y + 7);
			ctx.lineTo(x - 7, y);
			ctx.closePath();
		} else {
			ctx.moveTo(x - 5, y);
			ctx.lineTo(x + 5, y);
			ctx.moveTo(x, y - 5);
			ctx.lineTo(x, y + 5);
		}

		ctx.stroke();
	}
};

/**
 * The gradient in hand, with the Gradient tool: its line from the first colour to the last, a
 * ring at its start, a square at its end, and each stop as a dot of its own colour.
 */
const drawGradient = (ctx: TContext, state: IEditorState) => {
	const geometry = gradientGeometryOf(state);

	if (!geometry) {
		return;
	}

	const tokens = canvasTokens();
	const a = toScreen(state.view, geometry.start);
	const b = toScreen(state.view, geometry.end);

	// Dark under light, so the line reads on any colour.
	for (const [color, width] of [
		[tokens.bg, 3.5],
		[tokens.text, 1.5],
	] as const) {
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.beginPath();
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		ctx.stroke();
	}

	if (geometry.paint.kind === "radial" || geometry.paint.kind === "conic") {
		// How far a radial gradient reaches, on the page.
		const { box, posed, paint } = geometry;
		const longer = Math.max(box.maxX - box.minX, box.maxY - box.minY);
		const middle: TVec = [
			box.minX + (box.maxX - box.minX) * paint.gradientCenter[0],
			box.minY + (box.maxY - box.minY) * paint.gradientCenter[1],
		];
		const radius = Math.max(longer * paint.gradientRadius, 0.01);
		ctx.beginPath();

		for (let i = 0; i <= 64; i++) {
			const angle = (i / 64) * TAU;
			const [x, y] = toScreen(
				state.view,
				applyMatrix(posed.matrix, [
					middle[0] + Math.cos(angle) * radius,
					middle[1] + Math.sin(angle) * radius,
				]),
			);

			if (i === 0) {
				ctx.moveTo(x, y);
			} else {
				ctx.lineTo(x, y);
			}
		}

		ctx.setLineDash([4, 3]);
		ctx.strokeStyle = withAlpha(tokens.text, 0.7);
		ctx.lineWidth = 1;
		ctx.stroke();
		ctx.setLineDash([]);
	}

	ctx.lineWidth = 1.5;
	ctx.strokeStyle = tokens.text;
	ctx.fillStyle = tokens.bg;
	ctx.beginPath();
	ctx.arc(a[0], a[1], 7, 0, TAU);
	ctx.fill();
	ctx.stroke();
	ctx.beginPath();
	ctx.rect(b[0] - 6.5, b[1] - 6.5, 13, 13);
	ctx.fill();
	ctx.stroke();
	const picked = Math.min(state.pickedStop, geometry.stops.length - 1);

	for (const stop of geometry.stops) {
		const [x, y] = toScreen(state.view, stop.at);
		const isPicked = stop.index === picked;
		// A stop that's see-through still shows: the dark of the handle is under it.
		ctx.fillStyle = tokens.bg;
		ctx.beginPath();
		ctx.arc(x, y, isPicked ? 5.5 : 4.5, 0, TAU);
		ctx.fill();
		ctx.fillStyle = stop.color;
		ctx.fill();
		ctx.strokeStyle = isPicked ? tokens.accent : tokens.text;
		ctx.lineWidth = isPicked ? 2.5 : 1.5;
		ctx.stroke();
	}
};

/** Draws everything of the editor's own. `ctx` is in screen pixels. */
/** The guides, each a hairline across the whole canvas; the one in hand is solid. */
const drawGuides = (ctx: TContext, state: TState) => {
	const guides = shownGuides();

	if (guides.length === 0) {
		return;
	}

	const tokens = canvasTokens();
	const { width, height } = state.viewportSize;
	const inHand = guideDrag();
	const hovered = hoveredGuide()?.id;
	ctx.lineWidth = 1;

	for (const guide of guides) {
		const isHeld = inHand !== null && (inHand.id ?? "new") === guide.id;
		ctx.strokeStyle = withAlpha(tokens.guide, isHeld || guide.id === hovered ? 1 : 0.7);
		ctx.beginPath();

		if (guide.axis === "vertical") {
			const x = Math.round(toScreen(state.view, [guide.position, 0])[0]) + 0.5;
			ctx.moveTo(x, 0);
			ctx.lineTo(x, height);
		} else {
			const y = Math.round(toScreen(state.view, [0, guide.position])[1]) + 0.5;
			ctx.moveTo(0, y);
			ctx.lineTo(width, y);
		}

		ctx.stroke();
	}
};

/**
 * The eyedropper's sample: a square of the fill beside the pointer, edged with the stroke's
 * color, and a second edge in the chrome's own colors so it shows on any artwork. A color
 * that isn't there is a struck-through blank. Larger once taken.
 */
const drawSample = (
	ctx: TContext,
	tokens: ReturnType<typeof canvasTokens>,
	[x, y]: TVec,
	sample: NonNullable<IToolOverlay["sample"]>,
) => {
	const size = sample.isTaken ? 30 : 22;
	const left = x + 16;
	const top = y + 16;
	const edge = 4;
	ctx.save();
	ctx.lineJoin = "miter";
	// The chrome's edge, then the stroke's color, then the fill.
	ctx.fillStyle = tokens.bg;
	ctx.fillRect(left - 2, top - 2, size + 4, size + 4);
	ctx.fillStyle = tokens.text;
	ctx.fillRect(left - 1, top - 1, size + 2, size + 2);
	ctx.fillStyle = sample.stroke ?? tokens.bg;
	ctx.fillRect(left, top, size, size);
	ctx.fillStyle = sample.fill ?? tokens.bg;
	ctx.fillRect(left + edge, top + edge, size - edge * 2, size - edge * 2);

	if (!sample.fill) {
		ctx.strokeStyle = tokens.text;
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(left + edge, top + size - edge);
		ctx.lineTo(left + size - edge, top + edge);
		ctx.stroke();
	}

	ctx.restore();
};

/** What a size in px reads as beside the artboard being resized. */
const SIZE_LABEL_HEIGHT = 18;

/**
 * The Artboard tool's frame: a handle at each corner and the middle of each side. While one is
 * dragged it's the artboard to be, with what falls outside it dimmed, its size under it, and the
 * line it has snapped to across the canvas.
 */
const drawArtboardFrame = (ctx: TContext, state: TState) => {
	const { doc, view, viewportSize } = state;
	const tokens = canvasTokens();
	const dragged = draggedFrame();
	const box = dragged?.box ?? { minX: 0, minY: 0, maxX: doc.width, maxY: doc.height };
	const [x1, y1] = toScreen(view, [box.minX, box.minY]);
	const [x2, y2] = toScreen(view, [box.maxX, box.maxY]);
	const width = x2 - x1;
	const height = y2 - y1;

	if (dragged) {
		ctx.beginPath();
		ctx.rect(0, 0, viewportSize.width, viewportSize.height);
		ctx.rect(x1, y1, width, height);
		ctx.fillStyle = withAlpha(tokens.bg, 0.6);
		ctx.fill("evenodd");
		ctx.beginPath();

		if (dragged.snappedX !== null) {
			const x = Math.round(toScreen(view, [dragged.snappedX, 0])[0]) + 0.5;
			ctx.moveTo(x, 0);
			ctx.lineTo(x, viewportSize.height);
		}

		if (dragged.snappedY !== null) {
			const y = Math.round(toScreen(view, [0, dragged.snappedY])[1]) + 0.5;
			ctx.moveTo(0, y);
			ctx.lineTo(viewportSize.width, y);
		}

		ctx.strokeStyle = tokens.guide;
		ctx.lineWidth = 1;
		ctx.stroke();
	}

	ctx.strokeStyle = tokens.accent;
	ctx.lineWidth = 1;
	ctx.strokeRect(
		Math.round(x1) - 0.5,
		Math.round(y1) - 0.5,
		Math.round(width) + 1,
		Math.round(height) + 1,
	);
	ctx.fillStyle = tokens.bg;
	const middle: TVec = [(x1 + x2) / 2, (y1 + y2) / 2];
	const handles: TVec[] = [
		[x1, y1],
		[x2, y1],
		[x2, y2],
		[x1, y2],
	];

	if (width >= ROOM_FOR_MIDDLE) {
		handles.push([middle[0], y1], [middle[0], y2]);
	}

	if (height >= ROOM_FOR_MIDDLE) {
		handles.push([x1, middle[1]], [x2, middle[1]]);
	}

	for (const at of handles) {
		square(ctx, at, 7);
		ctx.fill();
		ctx.stroke();
	}

	if (dragged) {
		const label = `${box.maxX - box.minX} × ${box.maxY - box.minY}`;
		ctx.font = chromeFont(11);
		const labelWidth = Math.ceil(ctx.measureText(label).width) + 12;
		// Under the frame, or at the window's foot when the frame runs past it.
		const left = Math.round(
			clamp(middle[0] - labelWidth / 2, 4, Math.max(viewportSize.width - labelWidth - 4, 4)),
		);
		const top = Math.round(
			clamp(y2 + 10, 4, Math.max(viewportSize.height - SIZE_LABEL_HEIGHT - 4, 4)),
		);
		ctx.fillStyle = tokens.surface;
		ctx.fillRect(left, top, labelWidth, SIZE_LABEL_HEIGHT);
		ctx.fillStyle = tokens.text;
		ctx.textBaseline = "middle";
		ctx.fillText(label, left + 6, top + SIZE_LABEL_HEIGHT / 2 + 0.5);
		ctx.textBaseline = "alphabetic";
	}
};

export const drawOverlay = (ctx: TContext, state: IEditorState, overlay: IToolOverlay) => {
	const tokens = canvasTokens();
	const scene = sceneOf(state.doc, state.time);
	drawArtboard(ctx, state);
	drawGuides(ctx, state);

	// What the pointer is over, when it's a whole shape or another shape's surface.
	const hover = overlay.hover;
	const hovered = hover ? scene.byId.get(hover.shapeId) : undefined;

	if (hover && hovered && hover.shapeId !== state.selection.editingId) {
		if (hover.surfaceKey !== undefined) {
			surfacePath(ctx, state, hovered, hover.surfaceKey);
			ctx.fillStyle = withAlpha(tokens.accent, 0.16);
			ctx.fill("evenodd");
			ctx.strokeStyle = withAlpha(tokens.accent, 0.8);
			ctx.lineWidth = 1;
			ctx.stroke();
		} else if (hover.isTarget) {
			// Over any line, whatever its color or width: a dark edge under a solid accent line.
			edgePath(ctx, state, hovered, undefined, true);
			ctx.lineCap = "round";
			ctx.strokeStyle = tokens.bg;
			ctx.lineWidth = 6;
			ctx.stroke();
			ctx.strokeStyle = tokens.accent;
			ctx.lineWidth = 3;
			ctx.stroke();
			ctx.lineCap = "butt";
		} else if (!state.selection.shapeIds.includes(hover.shapeId)) {
			outlineShapes(ctx, state, scene, [hovered], POINTED);
		}
	}

	// The line a selected text is set along, so what the text follows shows.
	const linesShown = new Set<string>();

	for (const id of state.selection.editingId ? [] : state.selection.shapeIds) {
		const base = scene.byId.get(id)?.base;
		// Its own line, or the line a group it's in rides.
		const lineId =
			base?.text?.onPath?.lineId ??
			base?.follow?.lineId ??
			pathOfGroup(state.doc, base?.groupId ?? null).find((group) => group.follow)?.follow?.lineId;
		const line = lineId && !linesShown.has(lineId) ? scene.byId.get(lineId) : undefined;

		if (line && !line.base.isHidden && !state.selection.shapeIds.includes(line.base.id)) {
			linesShown.add(line.base.id);
			edgePath(ctx, state, line, undefined, true);
			ctx.setLineDash([4, 3]);
			ctx.strokeStyle = withAlpha(tokens.accent, 0.8);
			ctx.lineWidth = 1;
			ctx.stroke();
			ctx.setLineDash([]);
		}
	}

	// What's pointed at in the layers list: the same outline, on every shape of a group's row.
	const pointed = overlay.pointedIds
		.filter((id) => !state.selection.shapeIds.includes(id))
		.flatMap((id) => scene.byId.get(id) ?? []);
	outlineShapes(ctx, state, scene, pointed, POINTED);

	if (state.selection.editingId) {
		drawEditing(ctx, state, overlay);
	} else {
		drawSelection(ctx, state);
	}

	if (state.tool === "gradient") {
		drawGradient(ctx, state);
	}

	if (state.tool === "artboard") {
		drawArtboardFrame(ctx, state);
	}

	drawPixelEdges(ctx, state);
	drawPixelGrid(ctx, state);
	drawPixelLights(ctx, state);
	drawToolOverlay(ctx, state, overlay);
};
