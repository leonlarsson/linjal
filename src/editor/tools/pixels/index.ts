import { TOOLS, toolOf } from "#/doc/pixels/tools";
import { clearOverlay, setOverlay } from "#/editor/canvas/toolOverlay";
import { editor, type IEditorState, useEditor } from "#/editor/store/store";
import { keepOnHotReload } from "#/lib/hot";

import { type IPixelOptions, pixelOptions, usePixelOptions } from "../../pixels/options";
import { pointAtPixel } from "../../pixels/pointer";
import type { ITool } from "../types";

import { drawHand } from "./draw";
import type { IPixelHand } from "./hand";
import { landHand } from "./land";
import { lightsHand } from "./lights";
import { pickHand } from "./pick";
import { placeHand } from "./place";
import { isResizing } from "./resize";
import { selectHand } from "./select";

/** The pixel tools that do something else than paint. */
const HANDS: readonly IPixelHand[] = [selectHand, placeHand, landHand, lightsHand, pickHand];

type TInHand = Pick<IPixelOptions, "toolId">;

const handOf = ({ toolId }: TInHand): IPixelHand =>
	HANDS.find(({ id }) => id === toolId) ?? drawHand;

/** A pixel tool as people know it, whichever kind it is. */
export const pixelToolInfo = ({ toolId }: TInHand) => {
	const tool = toolOf(toolId);

	if (!tool) {
		const { name, key, about, hint } = handOf({ toolId });

		return { name, key, about, hint };
	}

	const sizes = tool.takes.includes("size") ? " · Alt+right-drag: size and hardness" : "";

	return {
		name: tool.name,
		key: tool.key ?? "",
		about: tool.hint,
		hint: `${tool.hint} · ${drawHand.hint}${sizes}`,
	};
};

/** Every pixel tool that has a key, by it. */
export const PIXEL_KEYS: ReadonlyMap<string, string> = new Map(
	[...TOOLS, ...HANDS].flatMap(({ id, key }) => (key ? [[key, id] as const] : [])),
);

/** Whoever got the press keeps it until it ends, though a key may pick another tool meanwhile. */
let pressed: IPixelHand | null = null;

/** The document and the playhead a press goes by: another means that what it began can't be ended. */
let pressedOn: Pick<IEditorState, "doc" | "time"> | null = null;

const inHand = () => pressed ?? handOf(pixelOptions());

/** Ends the press as if it hadn't been; false when nothing's pressed. */
const dropPress = () => {
	const hand = pressed;
	pressed = null;
	pressedOn = null;
	hand?.onDrop?.();

	return hand !== null;
};

// Undone, deleted, or on another frame while the button's held: it'd be written over what's there now.
keepOnHotReload("pixels-press", () =>
	useEditor.subscribe(({ doc, time }) => {
		if (pressedOn && (doc !== pressedOn.doc || time !== pressedOn.time)) {
			dropPress();
		}
	}),
);

const putDown = (hand: IPixelHand) => {
	hand.onOut?.();
	hand.onLeave?.();
	setOverlay({ cursor: null });
};

usePixelOptions.subscribe((now, before) => {
	const left = handOf(before);

	if (left !== handOf(now) && left !== pressed) {
		putDown(left);
	}
});

/** Every pixel tool as one tool of the editor's: which of them it is, the pixel options say. */
export const pixelsTool: ITool = {
	id: "pixels",
	name: "Pixels",
	key: "",
	hint: "",
	cursor: "crosshair",
	takesMenuPress: (pointer) => inHand().takesMenuPress?.(pointer) ?? false,
	onDown: (pointer) => {
		pressed = handOf(pixelOptions());
		pressed.onDown?.(pointer);
		const { doc, time } = editor();
		pressedOn = { doc, time };
	},
	onMove: (pointer, isDown) => {
		setOverlay({ hover: null });
		inHand().onMove?.(pointer, isDown);
		pointAtPixel(isResizing() ? null : pointer.doc);
	},
	onUp: (pointer) => {
		const hand = inHand();
		pressedOn = null;
		hand.onUp?.(pointer);
		pressed = null;

		if (hand !== inHand()) {
			putDown(hand);
		}
	},
	onOut: () => {
		pointAtPixel(null);
		inHand().onOut?.();
	},
	onCancel: () => dropPress() || (inHand().onCancel?.() ?? false),
	onLeave: () => {
		pointAtPixel(null);
		pressedOn = null;
		inHand().onLeave?.();
		pressed = null;
		setOverlay({ cursor: null });
		clearOverlay();
	},
};
