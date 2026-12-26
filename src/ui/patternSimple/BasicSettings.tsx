import type { ReactElement, ReactNode } from "react";

import type { TPatternSettings } from "#/editor/patterns";

import { Button, Popover } from "../kit";
import { PatternSettings } from "../PatternSettings";

import styles from "./BasicSettings.module.css";

interface IBasicSettingsProps {
	settings: TPatternSettings;
	onChange: (settings: TPatternSettings) => void;
	pictureSize: { width: number; height: number };
	/** Colours offered in the colour pickers. */
	swatches: string[];
	/** The picture's own size, after what the pattern goes by. */
	sizeFields: ReactNode;
	/** To every setting, with the same pattern in hand. */
	onGoToEditor: () => void;
	/** The button that opens it. */
	trigger: ReactElement;
}

/**
 * The generator's settings: the few that shape the pattern in hand the most, in a panel over the
 * picture's edge, so what they do is seen as they're dragged. The rest is the pattern editor's.
 */
export const BasicSettings = ({
	settings,
	onChange,
	pictureSize,
	swatches,
	sizeFields,
	onGoToEditor,
	trigger,
}: IBasicSettingsProps) => (
	<Popover focusesPanel label="Pattern settings" side="top" align="end" trigger={trigger}>
		<div className={styles.fields}>
			<PatternSettings
				isBasics
				settings={settings}
				onChange={onChange}
				pictureSize={pictureSize}
				swatches={swatches}
			/>

			{sizeFields}

			<div className={styles.more}>
				<span>Want more settings?</span>

				<Button onClick={onGoToEditor}>Go to the pattern editor</Button>
			</div>
		</div>
	</Popover>
);
