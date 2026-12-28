import { formatForDisplay } from "@tanstack/react-hotkeys";
import { useState } from "react";

import { paletteCommands } from "#/editor/asking/palette";
import type { ICommand } from "#/editor/asking/useShortcuts";
import { useEditor } from "#/editor/store/store";
import { TOOLS } from "#/editor/tools";
import { copyArtboardAsPng } from "#/render/exports/copyPng";

import { CommandPalette, type TIconName } from "../kit";

const GROUP_ICONS: Record<string, TIconName> = {
	Tools: "select",
	Edit: "edit",
	Select: "target",
	Points: "spline",
	Move: "maximize",
	Arrange: "bringForward",
	Animation: "film",
	View: "fit",
	File: "file",
	Help: "info",
	Template: "file",
	Group: "folder",
	Layer: "layers",
	Setting: "search",
};

/** A tool's command shows the tool's own icon, as the tool rail does (icons are named after tools). */
const TOOL_ICONS = new Map(TOOLS.map((tool) => [`${tool.name} tool`, tool.id as TIconName]));

/** The order groups are listed in while nothing is typed. */
const GROUP_ORDER = Object.keys(GROUP_ICONS);

/** What draws the document, which `editor/asking/palette.ts` can't list itself. */
const DRAWING_COMMANDS: ICommand[] = [
	{ name: "Copy as PNG", group: "File", run: () => void copyArtboardAsPng() },
];

const CommandsForm = ({ onClose }: { onClose: () => void }) => {
	const [query, setQuery] = useState("");
	const found = paletteCommands(query, DRAWING_COMMANDS);
	// Nothing typed: everything, a group at a time. Typed: best match first, groups mixed.
	const isBrowsing = query.trim() === "";
	const commands = isBrowsing
		? [...found].sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group))
		: found;

	return (
		<CommandPalette
			open
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			query={query}
			onQueryChange={setQuery}
			placeholder="Search commands, settings and layers"
			emptyText="No results."
			showsGroups={isBrowsing}
			items={commands.map((command) => ({
				id: command.id,
				label: command.name,
				group: command.group,
				icon: TOOL_ICONS.get(command.name) ?? GROUP_ICONS[command.group],
				shortcut: command.hotkey
					? formatForDisplay(command.hotkey as Parameters<typeof formatForDisplay>[0])
					: undefined,
			}))}
			onPick={(item) => {
				const command = commands.find((candidate) => candidate.id === item.id);
				onClose();
				// After the palette has let go of the keyboard, so a command that opens something keeps it.
				setTimeout(() => command?.run(), 0);
			}}
		/>
	);
};

/** Ctrl+K: find any command, setting or layer by name and run or select it. */
export const Commands = () => {
	const isOpen = useEditor((s) => s.dialog === "commands");
	const setDialog = useEditor((s) => s.setDialog);

	// Mounted only while open, so it starts empty every time.
	return isOpen ? <CommandsForm onClose={() => setDialog(null)} /> : null;
};
