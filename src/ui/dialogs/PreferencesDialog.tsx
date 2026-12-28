import { EASES } from "#/doc/animation/easing";
import { ask } from "#/editor/asking/ask";
import { notify } from "#/editor/asking/toasts";
import { countKeptDocs, deleteEverything } from "#/editor/keeping/persistence";
import { DEFAULT_PREFERENCES, type IPreferences, useEditor } from "#/editor/store/store";

import { type ISettingsPage, SettingsDialog } from "../kit";

type TKey = keyof IPreferences;

/** The preferences on each page, for resetting a page. */
const START: TKey[] = ["opensNewOnStart", "savesToSameFile", "usesSingleKeys"];
const CANVAS: TKey[] = [
	"showsGrid",
	"gridSize",
	"snapsToGrid",
	"snapsToPoints",
	"showsExtras",
	"showsRulers",
	"showsGuides",
	"snapsToGuides",
	"locksGuides",
	"selectsOnClick",
	"cropsToArtboard",
	"showsPixels",
	"showsOutlines",
];
const PLAYBACK: TKey[] = ["playsInFrames", "lengthStretchesKeys", "newKeyEase"];
const PANELS: TKey[] = [
	"hasPixelLook",
	"scaleKeepsProportion",
	"showsLayers",
	"showsInspector",
	"showsTimeline",
	"sidePanelWidth",
	"layersHeight",
	"timelineHeight",
	"isLayersFolded",
	"isTimelineFolded",
	"inspectorTab",
	"timelineShowsAll",
	"showsFramePreview",
];

/**
 * Edit → Preferences: how the editor behaves for you, saved in this browser for every
 * document and never in one. Each is also where it's used (the options bar, the View menu);
 * here they're all in one place, to search and to put back.
 */
/**
 * Deleting everything the app keeps in this browser, behind two questions: the first says what
 * goes, the second counts the documents and can only be answered after three seconds. Then the
 * page starts over, as on a first visit.
 */
const askToDeleteEverything = () =>
	ask({
		title: "Delete everything?",
		description:
			"This deletes every document kept in this browser and your preferences. Files you saved to your computer aren't touched. Save any document you want to keep to a file first.",
		confirmLabel: "Continue",
		isDangerous: true,
		onConfirm: () => {
			void countKeptDocs().then((count) =>
				ask({
					title: "This can't be undone",
					description: `${count} ${count === 1 ? "document" : "documents"} and every setting will be deleted for good.`,
					confirmLabel: "Delete everything",
					isDangerous: true,
					confirmDelaySeconds: 3,
					onConfirm: () => {
						void deleteEverything().then((isGone) => {
							if (isGone) {
								window.location.assign("/");
							} else {
								notify(
									"Nothing was deleted",
									"The browser refused to clear this site's storage.",
									"error",
								);
							}
						});
					},
				}),
			);
		},
	});

export const PreferencesDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "preferences");
	const setDialog = useEditor((s) => s.setDialog);
	const preferences = useEditor((s) => s.preferences);
	const setPreferences = useEditor((s) => s.setPreferences);

	const isChanged = (keys: TKey[]) =>
		keys.some((key) => preferences[key] !== DEFAULT_PREFERENCES[key]);
	const reset = (keys: TKey[]) =>
		setPreferences(Object.fromEntries(keys.map((key) => [key, DEFAULT_PREFERENCES[key]])));
	const pageReset = (keys: TKey[]) => ({ isChanged: isChanged(keys), onReset: () => reset(keys) });
	const toggle = (key: TKey, label: string, description: string, keywords?: string) => ({
		kind: "switch" as const,
		label,
		description,
		keywords,
		checked: preferences[key] === true,
		onChange: (checked: boolean) => setPreferences({ [key]: checked }),
	});
	const size = (
		key: TKey,
		label: string,
		min: number,
		max: number,
		description: string,
		keywords?: string,
	) => ({
		kind: "number" as const,
		label,
		description,
		keywords,
		value: Number(preferences[key]),
		min,
		max,
		suffix: "px",
		onChange: (value: number) => setPreferences({ [key]: Math.round(value) }),
	});

	const pages: ISettingsPage[] = [
		{
			id: "start",
			label: "General",
			reset: pageReset(START),
			groups: [
				{
					title: "On start",
					rows: [
						toggle(
							"opensNewOnStart",
							"Show New document",
							"Opens the New document window every time the editor starts. Off, it goes straight to the last document.",
							"start launch open welcome recent templates",
						),
					],
				},
				{
					title: "Saving",
					rows: [
						toggle(
							"savesToSameFile",
							"Save to the same file",
							"Save writes back to the file a document was opened from or last saved to, in browsers that can write to files. Off, Save always downloads a copy.",
							"save file download copy overwrite disk ctrl+s",
						),
					],
				},
				{
					title: "Keyboard",
					rows: [
						toggle(
							"usesSingleKeys",
							"Single-key shortcuts",
							"One key alone picks a tool or runs a command, as V and K do. Off, only shortcuts with Ctrl, Alt or a key such as Delete work.",
							"keyboard shortcuts letters accessibility speech voice typing",
						),
					],
				},
			],
		},
		{
			id: "canvas",
			label: "Canvas",
			reset: pageReset(CANVAS),
			groups: [
				{
					title: "Grid",
					rows: [
						toggle(
							"showsGrid",
							"Show grid",
							"Draws the grid over the canvas.",
							"dots lines guides",
						),
						size(
							"gridSize",
							"Grid size",
							1,
							512,
							"The distance between grid lines.",
							"spacing step cell",
						),
					],
				},
				{
					title: "Snapping",
					rows: [
						toggle(
							"snapsToGrid",
							"Snap to grid",
							"Points and shapes land on the grid as you draw and drag.",
							"align magnet",
						),
						toggle(
							"snapsToPoints",
							"Snap to points and lines",
							"Points land on other points and edges nearby.",
							"align magnet edges",
						),
					],
				},
				{
					title: "Rulers and guides",
					rows: [
						toggle(
							"showsRulers",
							"Show rulers",
							"Rulers along the top and left of the canvas, in pixels from the artboard's corner. Drag out of one to make a guide.",
							"measure px ticks",
						),
						toggle(
							"showsGuides",
							"Show guides",
							"Draws the document's guides over the canvas. No export shows them.",
							"lines align",
						),
						toggle(
							"snapsToGuides",
							"Snap to guides",
							"Points and shapes land on guides nearby as you draw and drag.",
							"align magnet",
						),
						toggle(
							"locksGuides",
							"Lock guides",
							"Guides stay where they are, and a press on one goes to what's under it.",
							"fix hold still",
						),
					],
				},
				{
					title: "Select tool",
					rows: [
						toggle(
							"selectsOnClick",
							"Auto-select",
							"A press on the canvas selects what's under it. Off, it moves what's already selected wherever it lands, and Ctrl selects for one press.",
							"click pick layer drag move",
						),
					],
				},
				{
					title: "View",
					rows: [
						toggle(
							"cropsToArtboard",
							"Crop to artboard",
							"Hides everything outside the artboard, as an export does.",
							"clip hide outside",
						),
						toggle(
							"showsPixels",
							"Pixel preview",
							"Shows the artboard at its real pixel size, unsmoothed.",
							"pixels raster sprite",
						),
						toggle(
							"showsOutlines",
							"Outline view",
							"Draws every path as a thin line with nothing filled.",
							"wireframe lines fills off",
						),
						toggle(
							"showsExtras",
							"Show extras",
							"Draws the editor's marks over the artwork: the selection's box and handles, guides, the grid and the artboard's edge. Off, the canvas shows the artwork alone.",
							"hide selection handles overlay clean",
						),
					],
				},
			],
		},
		{
			id: "playback",
			label: "Playback",
			reset: pageReset(PLAYBACK),
			groups: [
				{
					title: "Timeline",
					rows: [
						toggle(
							"playsInFrames",
							"Play in whole frames",
							"Plays at the document's frame rate, as a GIF or sprite sheet will look, instead of as smoothly as the screen can.",
							"fps frame rate smooth preview animation",
						),
						toggle(
							"lengthStretchesKeys",
							"Stretch keyframes with length",
							"Changing the loop's length moves every keyframe with it, so the animation slows down or speeds up. Off, keyframes keep their times.",
							"length duration speed slow fast keyframes stretch retime",
						),
						{
							kind: "select" as const,
							label: "Easing of new keyframes",
							description:
								"How a value arrives at a keyframe you add. Linear moves at one speed; keyframes already there keep theirs.",
							keywords: "ease easing linear default curve smooth interpolation none",
							value: preferences.newKeyEase,
							options: EASES,
							onChange: (ease: string) =>
								setPreferences({ newKeyEase: ease as IPreferences["newKeyEase"] }),
						},
					],
				},
			],
		},
		{
			id: "panels",
			label: "Panels",
			reset: pageReset(PANELS),
			groups: [
				{
					title: "Look",
					rows: [
						toggle(
							"hasPixelLook",
							"Pixel look in Pixels",
							"Dresses the menus, panels and icons in pixels while you draw them. Off, they look as they do in Vector.",
							"retro font theme icons style interface readable",
						),
					],
				},
				{
					title: "Shown",
					rows: [
						toggle(
							"showsLayers",
							"Layers",
							"The list of shapes and groups.",
							"show hide panel list",
						),
						toggle(
							"showsInspector",
							"Inspector",
							"The settings of what's selected.",
							"show hide panel",
						),
						toggle(
							"showsTimeline",
							"Timeline",
							"Keyframes and playback, under the canvas.",
							"show hide panel animation",
						),
						toggle(
							"showsFramePreview",
							"Frame preview",
							"A pixel picture's frames playing, small, beside its strip of frames.",
							"show hide pixels animation frames strip",
						),
					],
				},
				{
					title: "Inspector",
					rows: [
						toggle(
							"scaleKeepsProportion",
							"Keep proportion when scaling",
							"Changing Scale's width or height changes the other by as much. Off, each changes alone. The chain between the two numbers is the same switch.",
							"scale link chain width height uniform aspect ratio lock",
						),
					],
				},
				{
					title: "Sizes",
					rows: [
						size(
							"sidePanelWidth",
							"Side panel width",
							220,
							640,
							"The layers and the inspector share it.",
							"resize layers inspector",
						),
						size(
							"layersHeight",
							"Layers height",
							80,
							900,
							"The inspector takes the rest of the side panel.",
							"resize",
						),
						size(
							"timelineHeight",
							"Timeline height",
							80,
							700,
							"Also set by dragging the timeline's top edge.",
							"resize",
						),
					],
				},
			],
		},
	];

	const all = [...START, ...CANVAS, ...PLAYBACK, ...PANELS];

	return (
		<SettingsDialog
			open={isOpen}
			onOpenChange={(open) => setDialog(open ? "preferences" : null)}
			title="Preferences"
			searchLabel="Search preferences"
			pages={pages}
			note="Saved in this browser for every document."
			resetAll={{
				label: "Reset all",
				isChanged: isChanged(all),
				onReset: () =>
					ask({
						title: "Reset all preferences?",
						description:
							"Every preference goes back to its default. Your documents aren't touched.",
						confirmLabel: "Reset",
						onConfirm: () => reset(all),
					}),
			}}
			danger={{ label: "Delete everything", onClick: askToDeleteEverything }}
		/>
	);
};
