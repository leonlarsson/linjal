import { formatForDisplay } from "@tanstack/react-hotkeys";

import {
	openReadyMotions,
	useReadyMotionsCommandName,
	whyNoReadyMotions,
} from "#/editor/animating/readyMotions";
import {
	clearKeyframes,
	deleteSelectedKeys,
	keySelection,
	repeatSelectedKeys,
	reverseSelectedKeys,
} from "#/editor/commands/keyframes";
import {
	deleteKeysPastEnd,
	fitKeysToLoop,
	keysPastEnd,
	stepFrame,
	togglePlaying,
} from "#/editor/commands/loopLength";
import { useEditor } from "#/editor/store/store";
import { MenuBarMenu, MenuCheckboxItem, MenuItem, MenuSeparator } from "#/ui/kit";

export const AnimationMenu = () => {
	const isPlaying = useEditor((s) => s.isPlaying);
	const autoKey = useEditor((s) => s.autoKey);
	const setAutoKey = useEditor((s) => s.setAutoKey);
	const playsInFrames = useEditor((s) => s.preferences.playsInFrames);
	const setPreferences = useEditor((s) => s.setPreferences);
	const hasSelection = useEditor((s) => s.selection.shapeIds.length > 0);
	const hasPickedKeys = useEditor((s) => s.selectedKeyIds.length > 0);
	const pickedKeyCount = useEditor((s) => s.selectedKeyIds.length);
	const doc = useEditor((s) => s.doc);
	const pastEnd = keysPastEnd(doc);
	const hasKeys = useEditor((s) =>
		s.doc.animation.tracks.some((track) => s.selection.shapeIds.includes(track.shapeId)),
	);
	const motionCommand = useReadyMotionsCommandName();
	const hasNothing = useEditor((s) => whyNoReadyMotions(s.doc) !== null);

	return (
		<MenuBarMenu label="Animation">
			<MenuItem label={isPlaying ? "Pause" : "Play"} shortcut="Space" onClick={togglePlaying} />

			<MenuItem label="Previous frame" shortcut="," onClick={() => stepFrame(-1)} />

			<MenuItem label="Next frame" shortcut="." onClick={() => stepFrame(1)} />

			<MenuItem
				label="Go to start"
				shortcut="Home"
				onClick={() => {
					const state = useEditor.getState();
					state.setPlaying(false);
					state.setTime(0);
				}}
			/>

			<MenuSeparator />

			<MenuItem
				label={motionCommand}
				shortcut={formatForDisplay("Shift+K")}
				disabled={hasNothing}
				onClick={openReadyMotions}
			/>

			<MenuItem label="Add keyframe" shortcut="K" disabled={!hasSelection} onClick={keySelection} />

			<MenuCheckboxItem label="Auto-key" checked={autoKey} onCheckedChange={setAutoKey} />

			<MenuCheckboxItem
				label="Play in whole frames"
				checked={playsInFrames}
				onCheckedChange={(next) => setPreferences({ playsInFrames: next })}
			/>

			<MenuSeparator />

			<MenuItem
				label="Delete keyframes"
				disabled={!hasPickedKeys}
				onClick={() => deleteSelectedKeys()}
			/>

			<MenuItem
				label="Reverse keyframes"
				disabled={pickedKeyCount < 2}
				onClick={reverseSelectedKeys}
			/>

			<MenuItem
				label="Repeat keyframes to loop end"
				disabled={pickedKeyCount < 2}
				onClick={repeatSelectedKeys}
			/>

			<MenuSeparator />

			<MenuItem label="Fit keyframes to loop" disabled={pastEnd === 0} onClick={fitKeysToLoop} />

			<MenuItem
				label="Delete keyframes past the end"
				disabled={pastEnd === 0}
				onClick={deleteKeysPastEnd}
			/>

			<MenuSeparator />

			<MenuItem
				label="Clear keyframes"
				tone="danger"
				disabled={!hasKeys}
				onClick={clearKeyframes}
			/>
		</MenuBarMenu>
	);
};
