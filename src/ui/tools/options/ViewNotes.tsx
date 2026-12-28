import { formatForDisplay } from "@tanstack/react-hotkeys";

import { useEditor } from "#/editor/store/store";
import { Button, Tooltip } from "#/ui/kit";

/** Says when the canvas isn't showing the document as it is (Solo, Outline view), with the way back. */
export const ViewNotes = () => {
	const isSolo = useEditor((s) => s.soloIds !== null);
	const showsOutlines = useEditor((s) => s.preferences.showsOutlines);
	const showsExtras = useEditor((s) => s.preferences.showsExtras);
	const setSolo = useEditor((s) => s.setSolo);
	const setPreferences = useEditor((s) => s.setPreferences);

	return (
		<>
			{isSolo && (
				<Tooltip
					label="Exit solo"
					shortcut={formatForDisplay("Alt+S")}
					about="The canvas shows only the shapes that were selected. Exports show everything."
				>
					<Button variant="ghost" icon="eye" onClick={() => setSolo(null)}>
						Solo
					</Button>
				</Tooltip>
			)}

			{showsOutlines && (
				<Tooltip
					label="Exit outline view"
					shortcut={formatForDisplay("Alt+O")}
					about="Every path is a thin line with nothing filled, so anything can be clicked by its edge."
				>
					<Button
						variant="ghost"
						icon="surface"
						onClick={() => setPreferences({ showsOutlines: false })}
					>
						Outline view
					</Button>
				</Tooltip>
			)}

			{!showsExtras && (
				<Tooltip
					label="Show extras"
					shortcut={formatForDisplay("Mod+H")}
					about="The selection's box and handles, guides and the grid are hidden. Everything still works."
				>
					<Button
						variant="ghost"
						icon="eyeOff"
						onClick={() => setPreferences({ showsExtras: true })}
					>
						Extras hidden
					</Button>
				</Tooltip>
			)}
		</>
	);
};
