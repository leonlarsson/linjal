import type { IBrush } from "#/doc/makers";
import type { TShape } from "#/doc/schema/shape";
import { clamp, type TVec } from "#/lib/math";

import { changeAnimated } from "../animating/change";
import { setOverlay } from "../canvas/toolOverlay";
import { editor, type ISelection, NO_SELECTION } from "../store/store";

import { posedNow, shapeDrawnInto } from "./shared";
import type { IPointer, ITool } from "./types";

/** Alt and the right button, or Ctrl and Alt on a Mac: a brush's size and what else it has, as in photo editors. */
export const isSizePress = ({ alt, mod, button }: IPointer) =>
	alt && (button === 2 || (button === 0 && mod));

/** What a drag up or down changes. */
interface ISecond {
	name: string;
	suffix: string;
	/** As it's shown, and how much of it a px of the drag is. */
	least: number;
	most: number;
	perPixel: number;
	read: () => number;
	write: (value: number) => void;
}

interface ISizeDrag {
	name: string;
	/** What the status bar says it drags. */
	hint: string;
	/** Where the size is, in a shape and in the brush alike. */
	of: "stroke" | "dots";
	/** What's drawn already keeps its size, and what's drawn next is a shape of its own. */
	startsAnew?: boolean;
	second?: ISecond;
}

const SMOOTHING: ISecond = {
	name: "Smoothing",
	suffix: "%",
	least: 0,
	most: 100,
	perPixel: 0.6,
	read: () => Math.round(editor().toolOptions.pencilSmoothing * 100),
	write: (value) => editor().setToolOptions({ pencilSmoothing: value / 100 }),
};

const SPACING: ISecond = {
	name: "Spacing",
	suffix: "",
	least: 2,
	most: 256,
	perPixel: 0.4,
	read: () => editor().toolOptions.dotSpacing,
	write: (dotSpacing) => editor().setToolOptions({ dotSpacing }),
};

const PENCIL: ISizeDrag = {
	name: "Width",
	hint: "width and smoothing",
	of: "stroke",
	startsAnew: true,
	second: SMOOTHING,
};
const DOT: ISizeDrag = {
	name: "Size",
	hint: "size and spacing",
	of: "dots",
	startsAnew: true,
	second: SPACING,
};
const LINE: ISizeDrag = { name: "Width", hint: "line width", of: "stroke" };

const DRAGS: Partial<Record<ITool["id"], ISizeDrag>> = {
	pencil: PENCIL,
	dot: DOT,
	pen: LINE,
	rect: LINE,
	ellipse: LINE,
	polygon: LINE,
	star: LINE,
	grid: LINE,
};

const MOST_SIZE = 200;
/** How much of a drag up or down changes nothing yet, so one sideways changes the size alone. */
const SLACK = 8;

/** What draws next has: the shape it goes into, or the brush. */
const lookNow = (): Pick<TShape, "stroke" | "dots"> =>
	posedNow(shapeDrawnInto()?.id ?? null)?.shape ?? editor().brush;

const sizeNow = ({ of }: ISizeDrag) =>
	of === "dots" ? lookNow().dots.size : lookNow().stroke.width;

const setSize = ({ of, startsAnew }: ISizeDrag, size: number) => {
	const shape = shapeDrawnInto();

	if (shape && startsAnew) {
		// What's drawn next goes on looking as it did, but for its size.
		const { stroke, fill, glow, dots } = posedNow(shape.id)?.shape ?? shape;
		editor().setBrush({ stroke, fill, glow, ...(of === "dots" && { dots }) });
		editor().select(NO_SELECTION);
	}

	const { brush, setBrush } = editor();

	if (of === "dots") {
		setBrush({ dots: { ...brush.dots, size } });
	} else {
		setBrush({ stroke: { ...brush.stroke, width: size } });
	}

	if (shape && !startsAnew) {
		changeAnimated([shape.id], of === "dots" ? "dots.size" : "stroke.width", size);
	}
};

const SIDES = 72;

const circle = ([x, y]: TVec, size: number): TVec[] =>
	Array.from({ length: SIDES }, (_, i) => {
		const turn = (i / SIDES) * Math.PI * 2;

		return [x + (Math.cos(turn) * size) / 2, y + (Math.sin(turn) * size) / 2];
	});

interface ISizing {
	drag: ISizeDrag;
	from: IPointer;
	size: number;
	second: number;
	/** To put back if it's given up. */
	brush: IBrush;
	selection: ISelection;
	zoom: number;
}

let sizing: ISizing | null = null;

const show = ({ drag, from }: ISizing) => {
	const { second } = drag;
	const size = sizeNow(drag);
	const round = circle(from.doc, size);
	const [x, y] = from.doc;
	// Dots show how far apart they'd be too.
	const beside =
		drag === DOT ? [-1, 1].map((side) => circle([x + side * SPACING.read(), y], size)) : [];
	setOverlay({
		hover: null,
		snap: null,
		cursor: "none",
		brush: {
			outline: round.map((at, i) => [at, round[(i + 1) % round.length]]),
			resizing: {
				cells: [round, ...beside],
				words: [
					`${drag.name}: ${size} px`,
					...(second ? [`${second.name}: ${second.read()}${second.suffix}`] : []),
				],
			},
		},
	});
};

const begin = (tool: ITool, from: IPointer) => {
	const drag = DRAGS[tool.id];

	if (!drag) {
		return;
	}

	sizing = {
		drag,
		from,
		size: sizeNow(drag),
		second: drag.second?.read() ?? 0,
		brush: editor().brush,
		selection: editor().selection,
		zoom: editor().view.zoom,
	};
	editor().endCoalescing();
	show(sizing);
};

/** To the right is larger; up is smoother, or further apart. */
const goOn = (now: ISizing, { screen }: IPointer) => {
	const { drag, from, zoom } = now;
	const across = (screen[0] - from.screen[0]) / zoom / 2;
	const up = from.screen[1] - screen[1];
	const past = Math.sign(up) * Math.max(Math.abs(up) - SLACK, 0);
	const size = clamp(Math.round((now.size + across) * 2) / 2, 0.5, MOST_SIZE);

	if (size !== sizeNow(drag) && across !== 0) {
		setSize(drag, size);
	}

	const { second } = drag;
	second?.write(
		past === 0
			? now.second
			: clamp(Math.round(now.second + past * second.perPixel), second.least, second.most),
	);
	show(now);
};

const end = () => {
	sizing = null;
	editor().endCoalescing();
	setOverlay({ cursor: null, brush: null });
};

/** Puts both back as they were. */
const drop = (now: ISizing) => {
	if (sizeNow(now.drag) !== now.size) {
		if (now.drag.startsAnew) {
			editor().setBrush(now.brush);
			editor().select(now.selection);
		} else {
			setSize(now.drag, now.size);
		}
	}

	now.drag.second?.write(now.second);
	end();
};

/** A drawing tool whose size can be dragged on the canvas; other tools are given back as they are. */
export const withSizeDrag = (tool: ITool): ITool =>
	DRAGS[tool.id]
		? {
				...tool,
				hint: `${tool.hint} · Alt+right-drag: ${DRAGS[tool.id]?.hint}`,
				takesMenuPress: isSizePress,
				onDown: (pointer) => (isSizePress(pointer) ? begin(tool, pointer) : tool.onDown?.(pointer)),
				onMove: (pointer, isDown) =>
					sizing ? goOn(sizing, pointer) : tool.onMove?.(pointer, isDown),
				onUp: (pointer) => (sizing ? end() : tool.onUp?.(pointer)),
				onCancel: () => {
					if (sizing) {
						drop(sizing);

						return true;
					}

					return tool.onCancel?.() ?? false;
				},
				onLeave: () => {
					if (sizing) {
						end();
					}

					(tool.onLeave ?? tool.onCancel)?.();
				},
			}
		: tool;
