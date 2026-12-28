import { searchTextOf } from "#/doc/search";
import { STARTERS } from "#/doc/starters";
import { APP_NAME } from "#/lib/app";

import { fitArtboardToArtwork, fitArtboardToSelection } from "../commands/artboard";
import { selectGroup } from "../commands/groups";
import { clearGuides } from "../commands/guides";
import { repeatSelectedKeys, reverseSelectedKeys } from "../commands/keyframes";
import { selectLinked, unlinkSelection } from "../commands/links";
import { selectSame } from "../commands/selecting";
import { expandStamps, stampAlongLine } from "../commands/stamps";
import { putTextOnPath, releaseTextFromPath } from "../commands/text";
import { applySymmetries } from "../commands/transforms";
import { pickFilesToImport } from "../importing";
import { goHome, openPatternPage, startDoc } from "../keeping/persistence";
import { pixelOptions } from "../pixels/options";
import { pictureInHand } from "../pixels/pictures";
import { convertToShapes } from "../pixels/toShape";
import { editor, type IPreferences, NO_SELECTION } from "../store/store";

import { type ICommand, shortcutCommands } from "./useShortcuts";

/**
 * Everything the command palette can run: the shortcuts, and what has no key of its own
 * (switches of the view, the dialogs, the starters).
 */

/** A switch among the preferences, as a command that flips it. */
const flip = (name: string, key: keyof IPreferences): ICommand => ({
	name,
	group: "View",
	run: () => {
		const { preferences, setPreferences } = editor();
		setPreferences({ [key]: !preferences[key] });
	},
});

const withoutKeys = (): ICommand[] => [
	{ name: "Export", group: "File", run: () => editor().setDialog("export") },
	{ name: "Share this document", group: "File", run: () => editor().setDialog("share") },
	{ name: "New…", group: "File", run: () => editor().setDialog("new") },
	{ name: "Import…", group: "File", run: () => pickFilesToImport() },
	{ name: "Paste SVG code…", group: "File", run: () => editor().setDialog("pasteSvg") },
	{ name: `About ${APP_NAME}`, group: "Help", run: () => editor().setDialog("about") },
	{ name: "Guide", group: "Help", run: () => editor().setDialog("guide") },
	{ name: "Convert to shapes", group: "Arrange", run: () => void convertToShapes() },
	{ name: "Offset path…", group: "Arrange", run: () => editor().setDialog("offset") },
	{ name: "Put text on path", group: "Arrange", run: putTextOnPath },
	{ name: "Stamp along line", group: "Arrange", run: stampAlongLine },
	{ name: "Expand stamps", group: "Arrange", run: expandStamps },
	{ name: "Select linked copies", group: "Select", run: selectLinked },
	{ name: "Unlink", group: "Arrange", run: unlinkSelection },
	{ name: "Repeat…", group: "Arrange", run: () => editor().setDialog("repeat") },
	flip("Pixel look in Pixels", "hasPixelLook"),
	{
		name: "Turn into pixels…",
		alsoCalled: "pixelate pixel art 8-bit",
		group: "Arrange" as const,
		run: () => editor().setDialog("turnIntoPixels"),
	},
	{
		name: "Picture size…",
		alsoCalled: "resize crop extend canvas scale resolution pixels",
		group: "Arrange" as const,
		run: () => {
			if (pictureInHand(editor())) {
				editor().setDialog("pixelSize");
			}
		},
	},
	{
		name: "Pixel grid",
		group: "View" as const,
		run: () => pixelOptions().set({ showsGrid: !pixelOptions().showsGrid }),
	},
	{ name: "Scatter dots…", group: "Arrange", run: () => editor().setDialog("scatter") },
	{ name: "Resize artboard to artwork", group: "Arrange", run: fitArtboardToArtwork },
	{ name: "Resize artboard to selection", group: "Arrange", run: fitArtboardToSelection },
	{ name: "Patterns page", group: "File", run: () => void openPatternPage() },
	{ name: "Close", group: "File", run: () => void goHome() },
	{ name: "Reverse keyframes", group: "Animation", run: reverseSelectedKeys },
	{ name: "Repeat keyframes to loop end", group: "Animation", run: repeatSelectedKeys },
	{ name: "Select same fill", group: "Select", run: () => selectSame("fill") },
	{ name: "Apply symmetry", group: "Arrange", run: applySymmetries },
	{ name: "Select same stroke", group: "Select", run: () => selectSame("stroke") },
	{ name: "Select same glow", group: "Select", run: () => selectSame("glow") },
	{ name: "Select same effects", group: "Select", run: () => selectSame("effects") },
	{ name: "Release text from path", group: "Arrange", run: releaseTextFromPath },
	flip("Toggle layers", "showsLayers"),
	flip("Toggle inspector", "showsInspector"),
	flip("Toggle timeline", "showsTimeline"),
	flip("Collapse or expand layers", "isLayersFolded"),
	flip("Collapse or expand timeline", "isTimelineFolded"),
	flip("Pixel preview", "showsPixels"),
	flip("Snap to grid", "snapsToGrid"),
	flip("Snap to points and lines", "snapsToPoints"),
	flip("Snap to guides", "snapsToGuides"),
	flip("Lock guides", "locksGuides"),
	{ name: "Clear guides", group: "View", run: clearGuides },
	flip("Play in whole frames", "playsInFrames"),
	...STARTERS.map(
		(starter): ICommand => ({
			name: `New from ${starter.name}`,
			group: "Template",
			run: () => void startDoc(starter.create(), { isFresh: true }),
		}),
	),
];

/** Every word typed is somewhere in the text. */
const matches = (text: string, words: string[]) => {
	const lowered = text.toLowerCase();

	return words.every((word) => lowered.includes(word));
};

/** How many layers a search lists at most: enough to find one, not the whole document. */
const LAYER_LIMIT = 40;

/**
 * What the palette offers for what's typed: commands first, then the groups and layers of that
 * name. `drawing` holds the commands that draw, which the interface hands in: nothing here
 * reaches up to `render/`.
 */
export const paletteCommands = (
	query: string,
	drawing: ICommand[] = [],
): (ICommand & { id: string })[] => {
	const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
	const names = new Set<string>();
	const commands = [...shortcutCommands(), ...withoutKeys(), ...drawing]
		.filter((command) => {
			if (names.has(command.name)) {
				return false;
			}

			names.add(command.name);

			return matches(`${command.name} ${command.alsoCalled ?? ""} ${command.group}`, words);
		})
		.map((command) => ({ ...command, id: `command:${command.name}` }));

	if (words.length > 0) {
		// A name that starts with what's typed is likelier meant than one that only holds it.
		const first = words[0];
		const rank = (name: string) => (name.toLowerCase().startsWith(first) ? 0 : 1);
		commands.sort((a, b) => rank(a.name) - rank(b.name));
	}

	if (words.length === 0) {
		return commands;
	}

	const { doc } = editor();
	// The groups come before the shapes: one stands for everything in it.
	const layers: (ICommand & { id: string })[] = [
		...doc.groups
			.filter((group) => matches(group.name, words))
			.map((group) => ({
				id: `group:${group.id}`,
				name: group.name,
				group: "Group",
				run: () => selectGroup(group.id),
			})),
		...doc.shapes
			.filter((shape) => matches(searchTextOf(shape), words))
			.reverse()
			.map((shape) => ({
				id: `layer:${shape.id}`,
				name: shape.name,
				group: "Layer",
				run: () => editor().select({ ...NO_SELECTION, shapeIds: [shape.id] }),
			})),
	].slice(0, LAYER_LIMIT);
	// The settings: the inspector's own search, from every tab, finds them by name.
	const typed = query.trim();
	const settings: ICommand & { id: string } = {
		id: "setting:search",
		name: `Find “${typed}” in settings`,
		group: "Setting",
		run: () => {
			const { preferences, setPreferences, setInspectorQuery } = editor();

			if (!preferences.showsInspector) {
				setPreferences({ showsInspector: true });
			}

			setInspectorQuery(typed);
		},
	};
	// After the commands and the first few layers of that name, which are likelier meant when
	// they match; a word too short to search for finds no settings.
	const shown = typed.length >= 2 ? [settings] : [];

	return [...commands, ...layers.slice(0, 3), ...shown, ...layers.slice(3)];
};
