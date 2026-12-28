import { canRepeat } from "#/editor/commands/symmetry";
import { usePixelOptions } from "#/editor/pixels/options";
import { useEditor } from "#/editor/store/store";
import { toolOf } from "#/editor/tools";
import { pixelToolInfo } from "#/editor/tools/pixels";

import { IconButton, InlineNumber } from "../kit";
import { ModeSwitch } from "../pixels/ModeSwitch";
import { PixelOptions } from "../pixels/PixelOptions";

import { ToolSettings } from "./options/ToolSettings";
import { ViewNotes } from "./options/ViewNotes";
import { SymmetryOptions } from "./SymmetryOptions";

import styles from "./OptionsBar.module.css";

/** The bar under the menus: the settings of the tool in hand, and snapping. */
export const OptionsBar = () => {
	const tool = useEditor((s) => s.tool);
	const preferences = useEditor((s) => s.preferences);
	const setPreferences = useEditor((s) => s.setPreferences);
	const isInPixels = useEditor((s) => s.isInPixels);
	const pixelName = usePixelOptions((s) => pixelToolInfo(s).name);
	const info = toolOf(tool);

	return (
		<section
			className={styles.bar}
			aria-label="Tool options"
			data-part=""
			data-wraps={canRepeat(tool) || isInPixels || undefined}
		>
			<ModeSwitch />

			<span className={styles.tool}>{tool === "pixels" ? pixelName : info.name}</span>

			<div className={styles.settings}>
				<ViewNotes />

				{tool === "pixels" ? <PixelOptions /> : <ToolSettings tool={tool} />}

				{canRepeat(tool) && <SymmetryOptions />}
			</div>

			<div className={styles.snapping}>
				{/* What's drawn pixel by pixel has the pixels to keep to. */}
				{tool !== "pixels" && (
					<>
						<IconButton
							icon="magnet"
							label="Snap to points and lines"
							isActive={preferences.snapsToPoints}
							onClick={() => setPreferences({ snapsToPoints: !preferences.snapsToPoints })}
						/>

						<IconButton
							icon="grid"
							label="Snap to grid"
							isActive={preferences.snapsToGrid}
							// The grid shows while it's snapped to and goes when it isn't: View → Grid shows it without snapping.
							onClick={() =>
								setPreferences({
									snapsToGrid: !preferences.snapsToGrid,
									showsGrid: !preferences.snapsToGrid,
								})
							}
						/>

						<InlineNumber
							label="Grid"
							value={preferences.gridSize}
							min={1}
							max={512}
							width={64}
							onChange={(gridSize) => setPreferences({ gridSize: Math.max(gridSize, 1) })}
						/>
					</>
				)}

				<IconButton
					icon="crop"
					label="Crop to artboard"
					about="Hides everything outside the artboard, as an export does."
					isActive={preferences.cropsToArtboard}
					onClick={() => setPreferences({ cropsToArtboard: !preferences.cropsToArtboard })}
				/>

				<IconButton
					icon="pixel"
					label="Pixel preview"
					about="Shows the artboard at its real pixel size, unsmoothed."
					isActive={preferences.showsPixels}
					onClick={() => setPreferences({ showsPixels: !preferences.showsPixels })}
				/>
			</div>
		</section>
	);
};
