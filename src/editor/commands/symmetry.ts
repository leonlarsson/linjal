import { newEffect } from "#/doc/animation/effects";
import { docMoves, poseShape } from "#/doc/animation/pose";
import { type IPosedShape, matrixOfShape } from "#/doc/display/posed";
import { sceneOf } from "#/doc/display/scene";
import { newId } from "#/doc/ids";
import { mainColorOf } from "#/doc/look/paint";
import { DEFAULT_BRUSH, newShape } from "#/doc/makers";
import { type TDoc } from "#/doc/schema";
import { AnimationSchema, type TEffect } from "#/doc/schema/animation";
import { type TShape, type TSymmetry } from "#/doc/schema/shape";
import {
	type ISymmetryFrame,
	symmetryFrameAt,
	symmetryFrameOf,
	turnOfFrame,
	turnStepOf,
} from "#/doc/symmetry";
import { lightnessOf } from "#/lib/color";
import {
	applyMatrix,
	applyToDirection,
	clamp,
	distance,
	invert,
	mod,
	multiply,
	radToDeg,
	type TMatrix,
	type TVec,
} from "#/lib/math";

import { sceneShown } from "../canvas/shown";
import {
	editor,
	enteredGroupOf,
	type IEditorState,
	NO_SELECTION,
	type TToolId,
} from "../store/store";

import { DEFAULT_SYMMETRY, type INextLine, type ISymmetryOptions } from "./symmetryOptions";

/**
 * Drawing with symmetry: what the drawing tools make repeats round one center, live, and each
 * line is an ordinary shape of its own with that `symmetry` and its origin at the center, so
 * the inspector, keyframes and exports know it as any other. This says where the copies go,
 * makes the shapes and holds the mode's settings; the tools draw, `render/canvas/drawnShape.ts` shows
 * the line in hand and `render/canvas/symmetryGuides.ts` the center and its lines.
 */

/** The tools whose shapes repeat. */
const REPEATING_TOOLS: ReadonlySet<TToolId> = new Set([
	"pen",
	"pencil",
	"dot",
	"rect",
	"ellipse",
	"polygon",
	"star",
	"grid",
]);

/** The key that switches it on and off. */
export const SYMMETRY_KEY = "Shift+S";

export const canRepeat = (tool: TToolId) => REPEATING_TOOLS.has(tool);

// ---------------------------------------------------------------- where the copies go

/** Where the center is on the page now. */
export const symmetryCenterOf = ({
	doc,
	time,
	toolOptions,
}: Pick<IEditorState, "doc" | "time" | "toolOptions">): TVec => {
	const { center, centerShapeId } = toolOptions.symmetry;
	const shape = centerShapeId ? sceneShown({ doc, time }).byId.get(centerShapeId) : null;

	return shape
		? applyMatrix(shape.matrix, shape.shape.origin)
		: (center ?? [doc.width / 2, doc.height / 2]);
};

/** The symmetry new shapes get. */
export const symmetryOf = ({
	kind,
	copyCount,
	isMirrored,
}: Pick<ISymmetryOptions, "kind" | "copyCount" | "isMirrored">): TSymmetry =>
	kind === "radial" && copyCount < 2
		? { kind: "none", copyCount: 2, isMirrored: false }
		: { kind, copyCount, isMirrored };

const frameOfPosed = ({ shape, matrix }: IPosedShape) =>
	symmetryFrameOf(shape.symmetry, shape.origin, matrix);

/** The frame of a shape's own symmetry, or null when it has none. */
export const frameOfShape = (posed: IPosedShape | null | undefined): ISymmetryFrame | null =>
	posed && posed.shape.symmetry.kind !== "none" ? frameOfPosed(posed) : null;

export interface ISymmetryInHand {
	frame: ISymmetryFrame;
	/** The shape being edited, which has a symmetry of its own: a new line goes into it. */
	into: IPosedShape | null;
}

/**
 * How what's drawn next repeats, or null when it doesn't. A shape being edited that has a
 * symmetry takes new lines into itself, so they repeat as it does, whatever the mode says;
 * otherwise it's the mode's settings, and each line is a shape of its own.
 */
export const symmetryInHand = (state: IEditorState = editor()): ISymmetryInHand | null => {
	const { editingId } = state.selection;
	const editing = editingId ? sceneShown(state).byId.get(editingId) : null;
	const frame = editing?.base.isLocked ? null : frameOfShape(editing);

	if (editing && frame) {
		return { frame, into: editing };
	}

	const { symmetry } = state.toolOptions;

	return symmetry.enabled
		? {
				frame: symmetryFrameAt(symmetryOf(symmetry), symmetryCenterOf(state), symmetry.turn),
				into: null,
			}
		: null;
};

// ---------------------------------------------------------------- the shapes it makes

/** From the page into the space of a shape made for a frame. */
export const intoFrame = ({ center, rotation }: ISymmetryFrame): TMatrix =>
	invert(
		matrixOfShape({ transform: { x: 0, y: 0, rotation, scaleX: 1, scaleY: 1 }, origin: center }),
	);

/** A shape that repeats as a frame says, with nothing in it yet. Its points are `intoFrame()`. */
export const repeatedShape = (frame: ISymmetryFrame, look: Partial<TShape>): TShape =>
	newShape({
		blend: editor().toolOptions.symmetry.lineBlend,
		...look,
		symmetry: { ...frame.symmetry },
		origin: frame.center,
		transform: { x: 0, y: 0, rotation: frame.rotation, scaleX: 1, scaleY: 1 },
	});

/** A shape's points and handles through a matrix. */
export const networkThrough = (shape: Pick<TShape, "points" | "edges">, matrix: TMatrix) => ({
	points: shape.points.map((point) => {
		const [x, y] = applyMatrix(matrix, [point.x, point.y]);

		return { ...point, x, y };
	}),
	edges: shape.edges.map((edge) => ({
		...edge,
		handleA: edge.handleA && applyToDirection(matrix, edge.handleA),
		handleB: edge.handleB && applyToDirection(matrix, edge.handleB),
	})),
});

/** How fast a line that spins turns, about, in degrees a second. */
const SPIN_SPEED = 15;
/** The longest loop a first line that spins asks for, in seconds. */
const LONGEST_LOOP = 12;

/**
 * How far a line spins in one loop, in turns: a whole number of the steps after which its
 * copies lie where others did, so the loop has no jump, and as near a calm pace as that allows.
 */
export const spinFor = (symmetry: TSymmetry, duration: number) => {
	const step = turnStepOf(symmetry);

	return step * Math.max(Math.round((SPIN_SPEED * duration) / 360 / step), 1);
};

/** Only what turns round its center can spin without the picture tumbling over. */
export const canSpin = ({ kind }: Pick<ISymmetryOptions, "kind">) => kind === "radial";

const spinsNow = (options: ISymmetryOptions) => options.spins && canSpin(options);

/** Whether new lines move by themselves, by a spin or by the effects they get. */
export const linesMove = (options: ISymmetryOptions) =>
	spinsNow(options) || options.lineEffects.length > 0;

/**
 * How long the loop should be for the first thing in it that moves: long enough for one step
 * of the spin at its pace, unless a length was picked or something moves already.
 */
const loopFor = (doc: TDoc, symmetry: TSymmetry) => {
	const { duration } = doc.animation;
	const isUsual = duration === AnimationSchema.parse({}).duration;

	return isUsual && !docMoves(doc)
		? clamp((turnStepOf(symmetry) * 360) / SPIN_SPEED, duration, LONGEST_LOOP)
		: duration;
};

/** The other way from the last shape that spins, so lines turn against each other; null for the first. */
const spinDirection = (doc: TDoc) => {
	for (let i = doc.shapes.length - 1; i >= 0; i--) {
		const spin = doc.shapes[i].effects.find((effect) => effect.kind === "spin" && effect.enabled);

		if (spin) {
			return spin.amount > 0 ? -1 : 1;
		}
	}

	return null;
};

/** The effects a new line gets, each beginning its cycle now, so the line starts from how it was drawn. */
const effectsNow = (
	{ lineEffects, ...options }: ISymmetryOptions,
	symmetry: TSymmetry,
	doc: TDoc,
	duration: number,
	time: number,
): TEffect[] => {
	const others = lineEffects.filter(({ kind }) => kind !== "spin");
	const effects = others.map((effect) => ({
		...effect,
		id: newId(),
		phase: mod(effect.phase - (effect.cycleCount * time) / duration, 1),
	}));

	if (options.spins && canSpin(options)) {
		const given = lineEffects.find(({ kind }) => kind === "spin");
		const spin = given ?? { ...newEffect("spin"), amount: spinFor(symmetry, duration) };
		const direction = spinDirection(doc) ?? Math.sign(spin.amount);
		effects.unshift({ ...spin, id: newId(), amount: Math.abs(spin.amount) * direction });
	}

	return effects;
};

/** The shape moving by its effects, turned back by as much as they've turned it at this moment. */
const moving = (shape: TShape, doc: TDoc, duration: number, time: number): TShape => {
	const animation = { ...doc.animation, duration, tracks: [] };
	const turned =
		poseShape({ animation }, shape, time).transform.rotation - shape.transform.rotation;

	return {
		...shape,
		transform: { ...shape.transform, rotation: shape.transform.rotation - turned },
	};
};

/**
 * The shape as it's kept inside the group being worked in, for it to show where it was drawn
 * when that group has been moved, turned or resized. A group turns round the middle of all
 * that's in it, which each new shape shifts, so in one that's turned it lands near there.
 */
const inEnteredGroup = (state: IEditorState, shape: TShape): TShape => {
	const groupId = enteredGroupOf(state);

	if (groupId === null) {
		return shape;
	}

	const trial = { ...state.doc, shapes: [...state.doc.shapes, { ...shape, groupId }] };
	const posed = sceneOf(trial, state.time).byId.get(shape.id);

	if (!posed) {
		return shape;
	}

	const own = matrixOfShape(posed.shape);
	const group = multiply(posed.matrix, invert(own));

	if (group.every((value, i) => Math.abs(value - (i === 0 || i === 3 ? 1 : 0)) < 1e-9)) {
		return shape;
	}

	const back = invert(group);
	const turned = radToDeg(Math.atan2(group[1], group[0]));
	const isFlipped = group[0] * group[3] - group[1] * group[2] < 0;
	const { rotation } = shape.transform;
	const settled = {
		...shape,
		origin: applyMatrix(back, shape.origin),
		transform: { ...shape.transform, rotation: isFlipped ? turned - rotation : rotation - turned },
	};
	const spin = posed.shape.transform.rotation - rotation;
	const there = matrixOfShape({
		origin: settled.origin,
		transform: { ...settled.transform, rotation: settled.transform.rotation + spin },
	});

	return {
		...settled,
		...networkThrough(shape, multiply(invert(there), multiply(back, own))),
	};
};

/** Puts a shape that repeats in the document, as the mode's settings have it. Returns its id. */
export const addRepeated = (drawn: TShape, coalesce?: string) => {
	const state = editor();
	const { doc, time } = state;
	const { symmetry } = state.toolOptions;
	// Effects that were given were made for the document's length: it's only set for a spin of ours.
	const isOurs = spinsNow(symmetry) && symmetry.lineEffects.length === 0;
	const duration = isOurs ? loopFor(doc, drawn.symmetry) : doc.animation.duration;
	const effects = effectsNow(symmetry, drawn.symmetry, doc, duration, time);
	const shape = inEnteredGroup(state, moving({ ...drawn, effects }, doc, duration, time));
	state.commit(
		(draft) => {
			draft.shapes.push(shape);
			draft.animation.duration = duration;
		},
		{ coalesce },
	);
	changeSymmetry({ centerShapeId: shape.id });

	return shape.id;
};

/**
 * A line is done: nothing stays selected, so the picture shows as it is and the panel has the
 * brush for the next line, which takes the next color.
 */
export const finishRepeated = () => {
	const state = editor();
	state.endCoalescing();
	state.select(NO_SELECTION);
	takeNextColor();
};

/** A press stopped what was spinning, which goes on once the line is drawn. */
let isHeld = false;

/** A press on the canvas: playback stops for whatever it does. */
export const holdForPress = (state: IEditorState) => {
	if (state.isPlaying) {
		const { symmetry } = state.toolOptions;
		isHeld = symmetry.enabled && linesMove(symmetry) && canRepeat(state.tool);
		state.setPlaying(false);
	}
};

/** The line is drawn, or given up: what was spinning spins on. */
export const playOn = () => {
	if (isHeld) {
		isHeld = false;
		editor().setPlaying(true);
	}
};

/** The button is let go. The pen's line isn't done by that: it plays on once the line ends. */
export const playOnAfterPress = () => {
	const { tool, selection } = editor();

	if (tool !== "pen" || selection.editingId === null) {
		playOn();
	}
};

// ---------------------------------------------------------------- the colors lines take in turn

/** How much lighter or darker than the background a color must be to be drawn with. */
const LEAST_CONTRAST = 0.22;

/** The color after `current` among those that show on the background, round and round. */
export const nextLineColor = (colors: string[], current: string | null, background: string) => {
	const ground = lightnessOf(background);
	const shown = colors.filter((color) => Math.abs(lightnessOf(color) - ground) >= LEAST_CONTRAST);
	const usable = shown.length > 0 ? shown : colors;

	return usable.length === 0 ? null : usable[(usable.indexOf(current ?? "") + 1) % usable.length];
};

const takeNextColor = () => {
	const { brush, doc, setBrush, toolOptions } = editor();
	const color = nextLineColor(
		toolOptions.symmetry.lineColors,
		mainColorOf(brush.stroke.paint),
		doc.background.color,
	);

	if (color) {
		setBrush({ stroke: { ...brush.stroke, paint: { kind: "solid", color } } });
	}
};

// ---------------------------------------------------------------- the mode's settings

/** What the mode takes after a shape that repeats: how it does, and round what. */
const settingsAfter = (state: IEditorState): Partial<ISymmetryOptions> => {
	const { editingId, shapeIds } = state.selection;
	const id = editingId ?? (shapeIds.length === 1 ? shapeIds[0] : null);
	const frame = frameOfShape(id ? sceneOf(state.doc, state.time).byId.get(id) : null);

	if (!frame || frame.symmetry.kind === "none") {
		return {};
	}

	return {
		kind: frame.symmetry.kind,
		copyCount: frame.symmetry.copyCount,
		isMirrored: frame.symmetry.isMirrored,
		center: frame.center,
		centerShapeId: id,
		turn: turnOfFrame(frame),
	};
};

/**
 * Changes the settings. Switched on with a shape that repeats selected, it takes after that
 * shape, so new lines go round with it.
 */
export const changeSymmetry = (change: Partial<ISymmetryOptions>) => {
	const state = editor();
	const before = state.toolOptions.symmetry;
	const next: ISymmetryOptions = {
		...before,
		...(change.enabled && !before.enabled ? settingsAfter(state) : {}),
		...change,
	};

	if (change.spins === false) {
		// Off means still: whatever else lines were given to move by goes too.
		next.lineEffects = [];
	}

	if (next.kind === "radial" && next.isMirrored) {
		// Copies come in pairs, a turn and its mirror image, or two of the same meet somewhere.
		next.copyCount = clamp(Math.ceil(next.copyCount / 2) * 2, 2, 64);
	}

	state.setToolOptions({ symmetry: next });

	if (change.lineColors && change.lineColors.length > 0) {
		takeNextColor();
	}

	if (next.enabled && linesMove(next) && !(before.enabled && linesMove(before))) {
		// It plays from now on, so a line starts turning the moment it's drawn.
		state.setPlaying(true);
	}
};

/** Puts the center somewhere on the page; null puts it back in the artboard's middle. */
export const moveSymmetryCenter = (at: TVec | null) =>
	changeSymmetry({ center: at, centerShapeId: null });

/** The last shape in the document that repeats, and how its copies lie while nothing moves it. */
const lastRepeated = (doc: TDoc) => {
	const shape = [...doc.shapes].reverse().find(({ symmetry }) => symmetry.kind !== "none");

	return shape
		? { shape, frame: symmetryFrameOf(shape.symmetry, shape.origin, matrixOfShape(shape)) }
		: null;
};

/**
 * Starts drawing with symmetry in the document that's open, with the Pencil in hand and the next
 * line as asked for: the way in from anywhere else. What isn't asked for is as the last line
 * there that repeats has it, so a drawing begun elsewhere simply goes on.
 * `openWithSymmetry()` (`symmetryStart.ts`) opens a document first.
 */
export const drawWithSymmetry = (line: INextLine = {}) => {
	const { brush, doc } = editor();
	const last = lastRepeated(doc);
	const known = last ? last.shape.symmetry : null;
	const kind = line.kind ?? (known && known.kind !== "none" ? known.kind : DEFAULT_SYMMETRY.kind);
	const copyCount = line.copyCount ?? known?.copyCount ?? DEFAULT_SYMMETRY.copyCount;
	const isAsBefore = known?.kind === kind && known.copyCount === copyCount;
	const isMirrored =
		kind === "radial" &&
		copyCount > 1 &&
		(line.isMirrored ?? (isAsBefore ? known.isMirrored : copyCount % 2 === 0));
	const goesOn = last && (!line.center || distance(line.center, last.frame.center) < 0.01);
	const effects = line.effects ?? last?.shape.effects.filter(({ enabled }) => enabled) ?? [];

	const look = last ? { ...DEFAULT_BRUSH, fill: last.shape.fill } : brush;
	const fill = line.fill === undefined ? look.fill : line.fill;
	const stroke = last?.shape.stroke ?? brush.stroke;
	editor().setTool("pencil");
	changeSymmetry({
		...DEFAULT_SYMMETRY,
		enabled: true,
		kind,
		copyCount,
		isMirrored,
		center: line.center ?? null,
		centerShapeId: goesOn ? last.shape.id : null,
		turn: last && isAsBefore && known.isMirrored === isMirrored ? turnOfFrame(last.frame) : 0,
		lineColors: line.lineColors ?? [],
		spins: effects.some((effect) => effect.kind === "spin"),
		lineEffects: effects,
		lineBlend: line.blend ?? last?.shape.blend ?? DEFAULT_SYMMETRY.lineBlend,
	});
	editor().setBrush({
		...look,
		fill,
		stroke: {
			...stroke,
			enabled: true,
			paint: line.color ? { kind: "solid", color: line.color } : stroke.paint,
			width: line.width ?? stroke.width,
			widthProfile: line.widthProfile ?? stroke.widthProfile,
		},
		glow: { ...(last?.shape.glow ?? brush.glow), ...line.glow },
	});
	// It's as it was where it came from: what turned there turns here.
	editor().setPlaying(docMoves(doc) || linesMove(editor().toolOptions.symmetry));
};

/** On with the drawing tool in hand, or the Pencil when there's none; off again after that. */
export const toggleSymmetry = () => {
	const { setTool, tool, toolOptions } = editor();

	if (!canRepeat(tool)) {
		// First, while what's selected still is: the mode takes after it.
		changeSymmetry({ enabled: true });
		setTool("pencil");
	} else {
		changeSymmetry({ enabled: !toolOptions.symmetry.enabled });
	}
};
