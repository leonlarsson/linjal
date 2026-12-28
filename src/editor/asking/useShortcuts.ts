import { type Hotkey, useHotkeys } from "@tanstack/react-hotkeys";

import { openReadyMotions, readyMotionsCommandName } from "../animating/readyMotions";
import {
	fitArtboard,
	spaceGesture,
	zoomIn,
	zoomOut,
	zoomToActualSize,
	zoomToSelection,
} from "../canvas/view";
import { arrange, nudge } from "../commands/arranging";
import {
	copySelection,
	cutSelection,
	deleteSelection,
	duplicateSelection,
	pasteSoon,
} from "../commands/clipboard";
import { combineSelection, joinShapes, outlineStroke, splitShapes } from "../commands/combining";
import {
	connectSelection,
	dissolveSelection,
	subdivideSelection,
	weldSelection,
} from "../commands/editingPoints";
import {
	exitGroup,
	groupSelection,
	makeClippingMask,
	releaseClippingMask,
	ungroupSelection,
} from "../commands/groups";
import {
	hideOthers,
	lockOthers,
	showAll,
	toggleSelectionHidden,
	toggleSelectionLocked,
	unlockAll,
} from "../commands/hiding";
import { deleteSelectedKeys, keySelection } from "../commands/keyframes";
import { duplicateLinked } from "../commands/links";
import { stepFrame, togglePlaying } from "../commands/loopLength";
import { openPatternDialog, patternCommandName } from "../commands/patterns";
import {
	deselect,
	deselectAll,
	invertSelection,
	selectAll,
	selectConnected,
	selectUnderPointer,
	toggleEditing,
	toggleSolo,
} from "../commands/selecting";
import { SYMMETRY_KEY, toggleSymmetry } from "../commands/symmetry";
import { openDocFromFile, saveDocAs, saveDocToFile } from "../keeping/persistence";
import { isTabForPoints } from "../keeping/tabKey";
import { flipBlocks, nudgeBlocks } from "../pixels/blocks";
import { usePixelBrowser } from "../pixels/browser";
import { addFrame, stepPixelFrame } from "../pixels/frames";
import { nudgeLight } from "../pixels/lights";
import { pickTool, pixelOptions, SELECT_ID, stepSize, type TSelectKind } from "../pixels/options";
import { leavePixels } from "../pixels/pictures";
import { nudgePixels, turnPixels } from "../pixels/selection";
import { editor, isForBothModes, type TToolId, useEditor } from "../store/store";
import { TOOLS, toolOf } from "../tools";
import { PIXEL_KEYS, pixelToolInfo } from "../tools/pixels";

import { redoInHand, undoInHand } from "./dialogUndo";
import { hotkeyWhen, isForPopover, onSlider, unlessTyping } from "./typing";

const step = (dx: number, dy: number) => () => {
	if (editor().isInPixels && (nudgeLight(dx, dy) || nudgePixels(dx, dy) || nudgeBlocks(dx, dy))) {
		return;
	}

	const { preferences } = editor();
	const size = preferences.snapsToGrid ? preferences.gridSize : 1;
	nudge(dx * size, dy * size);
};

interface IShortcut {
	hotkey: Hotkey;
	/** With the key press, unless it's picked in the command palette. */
	callback: (event?: KeyboardEvent) => void;
	options: { preventDefault?: boolean; meta: { name: string; group: string } };
	/** Its name for what's selected now, where that differs: what the palette lists it as. */
	nameNow?: () => string;
	/** Still works beside a dialog that shows its settings on the artwork, as undoing and zooming do. */
	worksBesideDialog?: boolean;
	/** Whether a press of it is meant for this, by what has the keyboard; if not, it goes on. */
	isMeant?: (target: EventTarget | null) => boolean;
}

/** Whether a shortcut is one letter, digit or sign, alone or with Shift: what typing sets off. */
export const isSingleKey = (hotkey: string) => /^(Shift\+)?.$/.test(hotkey);

const pickPixelTool = (id: string) => () => {
	pickTool(id);
};

const pickSelecting = (selectKind: TSelectKind) => () => {
	pixelOptions().set({ selectKind });
	pickPixelTool(SELECT_ID)();
};

/** What a key does while the pixel tools are at hand, in place of what it does otherwise. */
const IN_PIXELS = new Map<string, { name: string; callback: () => void }>([
	...[...PIXEL_KEYS].map(
		([key, id]) =>
			[
				key,
				{ name: `${pixelToolInfo({ toolId: id }).name} tool`, callback: pickPixelTool(id) },
			] as const,
	),
	[
		"X",
		{
			name: "Flip",
			callback: () => {
				if (!turnPixels("flipped")) {
					flipBlocks();
				}
			},
		},
	],
	["M", { name: "Select pixels tool", callback: pickSelecting("box") }],
	["Q", { name: "Lasso tool", callback: pickSelecting("lasso") }],
	["W", { name: "Select color tool", callback: pickSelecting("color") }],
	[
		"K",
		{
			name: "Browser",
			callback: () => {
				const { isOpen, set } = usePixelBrowser.getState();
				set({ isOpen: !isOpen });
			},
		},
	],
	["Alt+N", { name: "Duplicate frame", callback: () => addFrame() }],
	["Alt+B", { name: "Add empty frame", callback: () => addFrame(true) }],
	["[", { name: "Smaller", callback: () => stepSize(-1) }],
	["]", { name: "Larger", callback: () => stepSize(1) }],
]);

/** Every shortcut that is a command: a key, what it does, and its name and group for people. */
const shortcuts = (): IShortcut[] => {
	const taken = new Set<string>();
	const all = EDITOR_SHORTCUTS.map((shortcut) => {
		const key = String(shortcut.hotkey);
		taken.add(key);
		const pixelKey = IN_PIXELS.get(key);

		return pixelKey
			? {
					...shortcut,
					callback: (event?: KeyboardEvent) =>
						editor().isInPixels ? pixelKey.callback() : shortcut.callback(event),
				}
			: shortcut;
	});

	return [
		...all,
		...[...IN_PIXELS]
			.filter(([key]) => !taken.has(key))
			.map(([key, { name, callback }]) => ({
				hotkey: key as Hotkey,
				callback,
				isMeant: () => editor().isInPixels,
				options: { meta: { name, group: "Pixels" } },
			})),
	];
};

const EDITOR_SHORTCUTS: IShortcut[] = [
	...TOOLS.map((tool) => ({
		hotkey: tool.key as "V",
		callback: () => {
			if (editor().isInPixels && !isForBothModes(tool.id)) {
				return;
			}

			// The tool put down tidies up after itself (see `tools/index.ts`).
			editor().setTool(tool.id as TToolId);
		},
		options: { meta: { name: `${tool.name} tool`, group: "Tools" } },
	})),
	{
		hotkey: SYMMETRY_KEY,
		callback: toggleSymmetry,
		options: { meta: { name: "Draw with symmetry", group: "Tools" } },
	},
	{
		hotkey: "Mod+Z",
		callback: undoInHand,
		options: { meta: { name: "Undo", group: "Edit" } },
		worksBesideDialog: true,
	},
	{
		hotkey: "Mod+Shift+Z",
		callback: redoInHand,
		options: { meta: { name: "Redo", group: "Edit" } },
		worksBesideDialog: true,
	},
	{
		hotkey: "Mod+Y",
		callback: redoInHand,
		options: { meta: { name: "Redo", group: "Edit" } },
		worksBesideDialog: true,
	},
	{
		hotkey: "Mod+C",
		callback: copySelection,
		options: { meta: { name: "Copy", group: "Edit" } },
	},
	{
		hotkey: "Mod+X",
		callback: cutSelection,
		options: { meta: { name: "Cut", group: "Edit" } },
	},
	{
		hotkey: "Mod+V",
		callback: pasteSoon,
		// The browser's own paste must still happen: it's what hands over an SVG or a picture.
		options: { preventDefault: false, meta: { name: "Paste", group: "Edit" } },
	},
	{
		hotkey: "Mod+D",
		callback: duplicateSelection,
		options: { meta: { name: "Duplicate", group: "Edit" } },
	},
	{
		hotkey: "Mod+Alt+D",
		callback: duplicateLinked,
		options: { meta: { name: "Duplicate linked", group: "Edit" } },
	},
	{
		hotkey: "Delete",
		callback: () => {
			if (!deleteSelectedKeys()) {
				deleteSelection();
			}
		},
		options: { meta: { name: "Delete", group: "Edit" } },
	},
	{
		hotkey: "Backspace",
		callback: () => {
			if (!deleteSelectedKeys()) {
				deleteSelection();
			}
		},
		options: { meta: { name: "Delete", group: "Edit" } },
	},
	{
		hotkey: "Mod+A",
		callback: selectAll,
		options: { meta: { name: "Select all", group: "Select" } },
	},
	{
		hotkey: "Mod+Shift+A",
		callback: deselectAll,
		options: { meta: { name: "Deselect all", group: "Select" } },
	},
	{
		hotkey: "Mod+I",
		callback: invertSelection,
		options: { meta: { name: "Invert selection", group: "Select" } },
	},
	{
		hotkey: "Mod+L",
		callback: selectConnected,
		options: { meta: { name: "Select connected", group: "Select" } },
	},
	{
		hotkey: "Alt+H",
		callback: toggleSelectionHidden,
		options: { meta: { name: "Hide or show selection", group: "Select" } },
	},
	{
		hotkey: "Alt+L",
		callback: toggleSelectionLocked,
		options: { meta: { name: "Lock or unlock selection", group: "Select" } },
	},
	{
		hotkey: "Alt+Shift+H",
		callback: hideOthers,
		options: { meta: { name: "Hide others", group: "Select" } },
	},
	{
		hotkey: "Alt+Shift+L",
		callback: lockOthers,
		options: { meta: { name: "Lock others", group: "Select" } },
	},
	{
		hotkey: "Mod+Alt+H",
		callback: showAll,
		options: { meta: { name: "Show all", group: "Select" } },
	},
	{
		hotkey: "Mod+Alt+L",
		callback: unlockAll,
		options: { meta: { name: "Unlock all", group: "Select" } },
	},
	{
		hotkey: "Alt+S",
		callback: toggleSolo,
		options: { meta: { name: "Solo", group: "View" } },
	},
	{
		hotkey: "Alt+O",
		callback: () => {
			const { preferences, setPreferences } = editor();
			setPreferences({ showsOutlines: !preferences.showsOutlines });
		},
		options: { meta: { name: "Outline view", group: "View" } },
	},
	{
		hotkey: "Tab",
		callback: toggleEditing,
		isMeant: isTabForPoints,
		options: { meta: { name: "Toggle point editing", group: "Select" } },
	},
	{
		hotkey: "Escape",
		// One step back per press: a popover first (it closes itself), then what the tool is doing,
		// then the selection.
		callback: (event) => {
			if (isForPopover(event)) {
				return;
			}

			const state = editor();

			if (state.isPlaying) {
				state.setPlaying(false);
			} else if (!toolOf(state.tool).onCancel?.()) {
				if (state.isInPixels) {
					leavePixels();
				} else if (state.selectedKeyIds.length > 0) {
					state.setSelectedKeyIds([]);
				} else if (state.selection.editingId !== null || !exitGroup()) {
					// Out of point editing first; then out of the group being worked in, which leaves
					// that group selected; then the selection.
					deselect();
				}
			}
		},
		options: { meta: { name: "Cancel or deselect", group: "Select" } },
	},
	{
		hotkey: "Enter",
		callback: () => {
			toolOf(editor().tool).onConfirm?.();
		},
		options: { meta: { name: "Finish line", group: "Tools" } },
	},
	{
		hotkey: "ArrowLeft",
		callback: step(-1, 0),
		options: { meta: { name: "Nudge left", group: "Move" } },
	},
	{
		hotkey: "ArrowRight",
		callback: step(1, 0),
		options: { meta: { name: "Nudge right", group: "Move" } },
	},
	{
		hotkey: "ArrowUp",
		callback: step(0, -1),
		options: { meta: { name: "Nudge up", group: "Move" } },
	},
	{
		hotkey: "ArrowDown",
		callback: step(0, 1),
		options: { meta: { name: "Nudge down", group: "Move" } },
	},
	{
		hotkey: "Shift+ArrowLeft",
		callback: step(-10, 0),
		options: { meta: { name: "Nudge left ×10", group: "Move" } },
	},
	{
		hotkey: "Shift+ArrowRight",
		callback: step(10, 0),
		options: { meta: { name: "Nudge right ×10", group: "Move" } },
	},
	{
		hotkey: "Shift+ArrowUp",
		callback: step(0, -10),
		options: { meta: { name: "Nudge up ×10", group: "Move" } },
	},
	{
		hotkey: "Shift+ArrowDown",
		callback: step(0, 10),
		options: { meta: { name: "Nudge down ×10", group: "Move" } },
	},
	{
		hotkey: "[",
		callback: () => selectUnderPointer(1),
		options: { meta: { name: "Select next shape below", group: "Select" } },
	},
	{
		hotkey: "]",
		callback: () => selectUnderPointer(-1),
		options: { meta: { name: "Select next shape above", group: "Select" } },
	},
	{
		hotkey: "Mod+G",
		callback: groupSelection,
		options: { meta: { name: "Group", group: "Arrange" } },
	},
	{
		hotkey: "Mod+Shift+G",
		callback: ungroupSelection,
		options: { meta: { name: "Ungroup", group: "Arrange" } },
	},
	{
		hotkey: "Shift+G",
		callback: () => openPatternDialog(),
		options: { meta: { name: "Generate pattern…", group: "Arrange" } },
		nameNow: () => patternCommandName(editor().doc, editor().selection.shapeIds),
	},
	{
		hotkey: "Shift+K",
		callback: openReadyMotions,
		options: { meta: { name: "Add motion…", group: "Animation" } },
		nameNow: () => readyMotionsCommandName(editor()),
	},
	{
		hotkey: "Mod+Alt+O",
		callback: outlineStroke,
		options: { meta: { name: "Outline stroke", group: "Arrange" } },
	},
	{
		hotkey: "Mod+Alt+M",
		callback: makeClippingMask,
		options: { meta: { name: "Make clipping mask", group: "Arrange" } },
	},
	{
		hotkey: "Mod+Alt+Shift+M",
		callback: releaseClippingMask,
		options: { meta: { name: "Release clipping mask", group: "Arrange" } },
	},
	{
		hotkey: "Mod+]",
		callback: () => arrange("forward"),
		options: { meta: { name: "Bring forward", group: "Arrange" } },
	},
	{
		hotkey: "Mod+[",
		callback: () => arrange("backward"),
		options: { meta: { name: "Send backward", group: "Arrange" } },
	},
	{
		hotkey: "Mod+Shift+]",
		callback: () => arrange("front"),
		options: { meta: { name: "Bring to front", group: "Arrange" } },
	},
	{
		hotkey: "Mod+Shift+[",
		callback: () => arrange("back"),
		options: { meta: { name: "Send to back", group: "Arrange" } },
	},
	{
		hotkey: "Mod+J",
		callback: joinShapes,
		options: { meta: { name: "Join shapes", group: "Arrange" } },
	},
	{
		hotkey: "Mod+Shift+J",
		callback: splitShapes,
		options: { meta: { name: "Split shape", group: "Arrange" } },
	},
	{
		hotkey: "Mod+Alt+U",
		callback: () => combineSelection("unite"),
		options: { meta: { name: "Unite", group: "Arrange" } },
	},
	{
		hotkey: "Mod+Alt+S",
		callback: () => combineSelection("subtract"),
		options: { meta: { name: "Subtract", group: "Arrange" } },
	},
	{
		hotkey: "Mod+Alt+I",
		callback: () => combineSelection("intersect"),
		options: { meta: { name: "Intersect", group: "Arrange" } },
	},
	{
		hotkey: "Mod+Alt+X",
		callback: () => combineSelection("exclude"),
		options: { meta: { name: "Exclude", group: "Arrange" } },
	},
	{
		hotkey: "F",
		callback: connectSelection,
		options: { meta: { name: "Connect points", group: "Points" } },
	},
	{
		hotkey: "W",
		callback: weldSelection,
		options: { meta: { name: "Weld points", group: "Points" } },
	},
	{
		hotkey: "U",
		callback: subdivideSelection,
		options: { meta: { name: "Subdivide", group: "Points" } },
	},
	{
		hotkey: "X",
		callback: dissolveSelection,
		options: { meta: { name: "Dissolve points", group: "Points" } },
	},
	{
		hotkey: "K",
		callback: keySelection,
		options: { meta: { name: "Add keyframe", group: "Animation" } },
	},
	{
		hotkey: ",",
		callback: () => stepPixelFrame(-1) || stepFrame(-1),
		options: { meta: { name: "Previous frame", group: "Animation" } },
	},
	{
		hotkey: ".",
		callback: () => stepPixelFrame(1) || stepFrame(1),
		options: { meta: { name: "Next frame", group: "Animation" } },
	},
	{
		hotkey: "Home",
		callback: () => {
			editor().setPlaying(false);
			editor().setTime(0);
		},
		options: { meta: { name: "Go to start", group: "Animation" } },
	},
	{
		hotkey: "Mod+0",
		callback: fitArtboard,
		options: { meta: { name: "Fit artboard", group: "View" } },
		worksBesideDialog: true,
	},
	{
		hotkey: "Mod+1",
		callback: zoomToActualSize,
		options: { meta: { name: "Actual size", group: "View" } },
		worksBesideDialog: true,
	},
	{
		hotkey: "Shift+2",
		callback: zoomToSelection,
		options: { meta: { name: "Zoom to selection", group: "View" } },
		worksBesideDialog: true,
	},
	{
		hotkey: "Mod+=",
		callback: zoomIn,
		options: { meta: { name: "Zoom in", group: "View" } },
		worksBesideDialog: true,
	},
	{
		hotkey: "Mod+-",
		callback: zoomOut,
		options: { meta: { name: "Zoom out", group: "View" } },
		worksBesideDialog: true,
	},
	{
		hotkey: "Mod+'",
		callback: () => {
			const { preferences, setPreferences } = editor();
			setPreferences({ showsGrid: !preferences.showsGrid });
		},
		options: { meta: { name: "Toggle grid", group: "View" } },
	},
	{
		hotkey: "Mod+H",
		callback: () => {
			const { preferences, setPreferences } = editor();
			setPreferences({ showsExtras: !preferences.showsExtras });
		},
		options: { meta: { name: "Toggle extras", group: "View" } },
	},
	{
		hotkey: "Shift+R",
		callback: () => {
			const { preferences, setPreferences } = editor();
			setPreferences({ showsRulers: !preferences.showsRulers });
		},
		options: { meta: { name: "Toggle rulers", group: "View" } },
	},
	{
		hotkey: "Mod+;",
		callback: () => {
			const { preferences, setPreferences } = editor();
			setPreferences({ showsGuides: !preferences.showsGuides });
		},
		options: { meta: { name: "Toggle guides", group: "View" } },
	},
	{
		hotkey: "Mod+Shift+H",
		callback: () => {
			const { preferences, setPreferences } = editor();
			setPreferences({ cropsToArtboard: !preferences.cropsToArtboard });
		},
		options: { meta: { name: "Crop to artboard", group: "View" } },
	},
	{
		hotkey: "Mod+S",
		callback: () => void saveDocToFile(),
		options: { meta: { name: "Save", group: "File" } },
	},
	{
		hotkey: "Mod+Shift+S",
		callback: () => void saveDocAs(),
		options: { meta: { name: "Save as…", group: "File" } },
	},
	{
		hotkey: "Mod+O",
		callback: () => void openDocFromFile(),
		options: { meta: { name: "Open", group: "File" } },
	},
	{
		hotkey: "Mod+E",
		callback: () => editor().setDialog("export"),
		options: { meta: { name: "Export", group: "File" } },
	},
	{
		// In place of the browser's own, which would print the editor and not the drawing.
		hotkey: "Mod+P",
		callback: () => editor().setDialog("print"),
		options: { meta: { name: "Print", group: "File" } },
	},
	{
		hotkey: "Mod+,",
		callback: () => editor().setDialog("preferences"),
		options: { meta: { name: "Preferences", group: "Edit" } },
	},
	{
		hotkey: "F1",
		callback: () => editor().setDialog("guide"),
		options: { meta: { name: "Guide", group: "Help" } },
	},
	{
		hotkey: "Mod+K",
		callback: () => editor().setDialog("commands"),
		options: { meta: { name: "Search commands", group: "File" } },
	},
	{
		hotkey: "?",
		callback: () => editor().setDialog("keys"),
		options: { meta: { name: "Keyboard shortcuts", group: "Help" } },
	},
];

export interface ICommand {
	name: string;
	group: string;
	/** The key that does the same, if it has one. */
	hotkey?: string;
	run: () => void;
	/** Another name a search finds it by. */
	alsoCalled?: string;
}

/** The shortcuts as commands, for the command palette: one of each name, with its first key. */
export const shortcutCommands = (): ICommand[] => {
	const commands = new Map<string, ICommand>();

	for (const shortcut of shortcuts()) {
		const { name, group } = shortcut.options.meta;

		if (!commands.has(name)) {
			commands.set(name, {
				name: shortcut.nameNow?.() ?? name,
				alsoCalled: name,
				group,
				hotkey: String(shortcut.hotkey),
				run: shortcut.callback,
			});
		}
	}

	return [...commands.values()];
};

/**
 * The editor's keyboard shortcuts, registered with TanStack Hotkeys. They're listed for
 * people in Help → Keyboard shortcuts (`ui/dialogs/KeysDialog.tsx`), which reads the same registrations.
 *
 * Every one leaves text fields alone (`ignoreInputs`), so Ctrl+C, Ctrl+A and Backspace do
 * what they always do while typing; a slider just dragged isn't typed in, so Ctrl's keys work
 * there (`unlessTyping()`). While a dialog is open they stand down, or Delete would
 * delete what's selected behind it and Tab couldn't move through it; beside one that shows its
 * settings on the artwork, undoing and zooming still work. Those that are one key alone (V, K, ?)
 * can be switched off in Preferences: someone who talks to their computer, or whose hands slip,
 * sets them off without meaning to.
 */
export const useShortcuts = (dialog: "over" | "beside" | null) => {
	const usesSingleKeys = useEditor((s) => s.preferences.usesSingleKeys);
	useHotkeys(
		shortcuts().map(({ hotkey, callback, options, worksBesideDialog, isMeant }) => {
			const typed = isMeant
				? hotkeyWhen(isMeant, callback)
				: String(hotkey).startsWith("Mod+")
					? unlessTyping(callback)
					: null;

			return {
				hotkey,
				callback: typed?.callback ?? callback,
				options: {
					...options,
					...typed?.options,
					enabled:
						(dialog === null || (dialog === "beside" && worksBesideDialog === true)) &&
						(usesSingleKeys || !isSingleKey(String(hotkey))),
				},
			};
		}),
		{ ignoreInputs: true },
	);

	// Space is held to pan, so it plays and pauses on a tap: let go without having dragged. Left to
	// itself it gives way to whatever Space works (a button, a switch, a tab) and to every input; a
	// slider is an input too but has no use for it, so there it's asked for by itself.
	const pressSpace = () => {
		spaceGesture.downAt = performance.now();
		spaceGesture.hasPanned = false;
	};
	const releaseSpace = () => {
		if (!spaceGesture.hasPanned && performance.now() - spaceGesture.downAt < 400) {
			togglePlaying();
		}
	};
	useHotkeys(
		[
			{
				hotkey: "Space",
				callback: pressSpace,
				options: {
					requireReset: true,
					meta: { name: "Play or pause", group: "Animation" },
				},
			},
			{ hotkey: "Space", callback: releaseSpace, options: { eventType: "keyup" } },
		],
		{ ignoreInputs: true, enabled: dialog === null },
	);
	const spaceDown = onSlider(pressSpace);
	const spaceUp = onSlider(releaseSpace);
	useHotkeys(
		[
			{
				hotkey: "Space",
				callback: spaceDown.callback,
				options: { ...spaceDown.options, requireReset: true },
			},
			{
				hotkey: "Space",
				callback: spaceUp.callback,
				options: { ...spaceUp.options, eventType: "keyup" },
			},
		],
		{ enabled: dialog === null, conflictBehavior: "allow" },
	);
};
