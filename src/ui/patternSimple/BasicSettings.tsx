import { type ReactElement, type ReactNode, useState } from "react";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";

import { Button, Field, Popover } from "../kit";
import { motionSummaryOf } from "../patterns/settings/MotionPresets";
import type { IPatternMoves } from "../patterns/settings/MotionSettings";
import { finishSummaryOf } from "../patterns/settings/PatternFinishes";
import { PatternSettings } from "../patterns/settings/PatternSettings";

import { SHELVES, type TShelf } from "./shelves";

import styles from "./BasicSettings.module.css";

interface IBasicSettingsProps {
	settings: TPatternSettings;
	onChange: (settings: TPatternSettings) => void;
	pictureSize: { width: number; height: number };
	/** Colours offered in the colour pickers. */
	swatches: string[];
	/** The picture's own size, after what the pattern goes by. */
	sizeFields: ReactNode;
	/** The pattern at rest and what moves it. */
	moves: IPatternMoves;
	/** Shows the finishes or the motions, which have the room under the picture. */
	onShowShelf: (shelf: TShelf) => void;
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
	moves,
	onShowShelf,
	onGoToEditor,
	trigger,
}: IBasicSettingsProps) => {
	const [isOpen, setIsOpen] = useState(false);
	const inUse = { finish: finishSummaryOf(moves.base.finishes), motion: motionSummaryOf(moves) };

	return (
		<Popover
			focusesPanel
			open={isOpen}
			onOpenChange={setIsOpen}
			label="Pattern settings"
			side="top"
			align="end"
			trigger={trigger}
		>
			<div className={styles.fields}>
				<PatternSettings
					isBasics
					settings={settings}
					onChange={onChange}
					pictureSize={pictureSize}
					swatches={swatches}
				/>

				{SHELVES.map(
					({ id, name, icon }) =>
						id !== "examples" && (
							<Field key={id} label={name}>
								<Button
									size="sm"
									block
									icon={icon}
									aria-label={`${name}: ${inUse[id]}`}
									onClick={() => {
										setIsOpen(false);
										onShowShelf(id);
									}}
								>
									{inUse[id]}
								</Button>
							</Field>
						),
				)}

				{sizeFields}

				<div className={styles.more}>
					<span>Want more settings?</span>

					<Button onClick={onGoToEditor}>Go to the pattern editor</Button>
				</div>
			</div>
		</Popover>
	);
};
