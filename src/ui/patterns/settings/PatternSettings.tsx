import { type ReactNode, useState } from "react";

import { keyStateIn, withKeyClicked } from "#/doc/patterns/motion/keys";
import { isKeyframable } from "#/doc/patterns/motion/patternMotion";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { settingsUnderAll } from "#/doc/patterns/settings/simple";
import type { TPatternSettingsMode } from "#/editor/commands/patterns";
import { readSettingsMode, rememberSettingsMode } from "#/editor/commands/patterns";
import { FULL_HD } from "#/lib/size";
import { Button, PanelFilter, SectionFolds } from "#/ui/kit";

import { KeyToggle } from "../../inspector/KeyButton";
import type { IUndoButtonsProps } from "../../shell/UndoButtons";
import { cropInWords } from "../handles/CropOverlay";

import { CropFields } from "./CropFields";
import { Finishes } from "./Finishes";
import { motionSummaryOf } from "./MotionPresets";
import { type IPatternMoves, MotionSettings } from "./MotionSettings";
import { PatternMoods } from "./PatternMoods";
import type { IPicturePlaces } from "./Placing";
import { useSeedWord } from "./SeedField";
import { Chapter, Group } from "./SettingsGroup";
import { SettingsShown, type TFullSettingsMode } from "./SettingsShown";
import { BasicFields } from "./sections/BasicFields";
import { ColorSection } from "./sections/ColorSection";
import { FrameSection } from "./sections/FrameSection";
import { KindSection } from "./sections/KindSection";
import { KindSections } from "./sections/KindSections";
import { LayoutSection } from "./sections/LayoutSection";
import { LinesSection } from "./sections/LinesSection";
import { SettingsPanelContext, settingsPanelOf } from "./settingsPanel";
import { Throws } from "./Throws";
import { usePatternChanges } from "./usePatternChanges";

import styles from "./PatternSettings.module.css";

interface IPatternSettingsProps {
	settings: TPatternSettings;
	onChange: (settings: TPatternSettings) => void;
	/** Colours offered in the colour pickers. */
	swatches: string[];
	/** What its owner asks besides, under the kinds. */
	before?: ReactNode;
	/** And at the end. */
	after?: ReactNode;
	/** How the pattern moves, where it can (the patterns page): a Motion group and diamonds. */
	moves?: IPatternMoves;
	/** Hotspots, peaks and orbs can be placed on the picture itself (the patterns page). */
	places?: IPicturePlaces;
	/** Undo and Redo beside the throws, where there's no bar for them. */
	undo?: IUndoButtonsProps;
	/**
	 * The size of the picture it fills, or the box: of its tile, when it
	 * repeats.
	 */
	pictureSize?: { width: number; height: number };
	/** One tile of a grid, whose finishes are the whole picture's. */
	isTile?: boolean;
	/**
	 * Which settings show, and where a choice of others goes, for an owner with no Simple (the
	 * pattern editor, whose simple one is the generator); left out, they're this column's to keep.
	 */
	shown?: { mode: TFullSettingsMode; onChange: (mode: TFullSettingsMode) => void };
	/**
	 * Only the few fields that shape this kind the most, with no kinds, throws, colors or groups:
	 * the generator's settings, which has those of its own.
	 */
	isBasics?: boolean;
}

/**
 * A pattern's settings as fields: one row of throws (Randomize, Remix and Shuffle, which keep
 * the kind, and Reset), the kinds as pictures to pick from, then what the kind picked goes by. The dialog
 * in the editor and the pattern page are both this.
 */
export const PatternSettings = ({
	settings,
	onChange,
	swatches,
	before,
	after,
	moves,
	places,
	undo,
	pictureSize = FULL_HD,
	isTile = false,
	shown,
	isBasics = false,
}: IPatternSettingsProps) => {
	const [ownMode, setOwnMode] = useState(readSettingsMode);
	const [query, setQuery] = useState("");
	const seedWord = useSeedWord();
	const changes = usePatternChanges({ settings, pictureSize, moves, places, onChange });
	const { change } = changes;
	const mode = isBasics ? "simple" : (shown?.mode ?? ownMode);
	// A search looks through every setting, whichever are shown.
	const isSearched = query.trim() !== "";
	const isAll = isSearched || mode !== "simple";
	const isAnimate = (isSearched || mode === "animate") && !!moves;
	const base = moves?.base ?? settings;
	const moreCount = settingsUnderAll(settings).length;
	const foldIdOf = (name: string) => (isAll ? name : `simple.${name}`);

	const showMode = (next: TPatternSettingsMode) => {
		if (shown) {
			shown.onChange(next === "simple" ? "all" : next);

			return;
		}

		setOwnMode(next);
		rememberSettingsMode(next);
	};

	const keyOf = (path: string, name: string) =>
		moves && isAnimate && isKeyframable(settings, path) ? (
			<KeyToggle
				state={keyStateIn(moves.motion, path, moves.time)}
				name={name}
				onToggle={() => {
					const clicked = withKeyClicked(base, moves.motion, settings, path, moves.time);
					moves.onChange(clicked.motion, clicked.settings === base ? undefined : clicked.settings);
				}}
			/>
		) : undefined;

	const panel = settingsPanelOf({
		settings,
		base,
		swatches,
		pictureSize,
		places,
		moves,
		isAll,
		isAnimate,
		isSearched,
		isBasics,
		change,
		keyOf,
	});

	if (isBasics) {
		return (
			<SettingsPanelContext value={panel}>
				<BasicFields />
			</SettingsPanelContext>
		);
	}

	const moodGroup = (
		<Group
			title="Mood"
			keywords="feel feeling look"
			isFolding
			foldId={foldIdOf("mood")}
			summary="Calm or busy, dark or light"
		>
			<PatternMoods
				settings={base}
				motion={moves?.motion}
				picture={pictureSize}
				onChange={changes.moveMood}
			/>
		</Group>
	);

	return (
		<SettingsPanelContext value={panel}>
			<SectionFolds>
				<Throws
					settings={settings}
					onRandomize={changes.randomize}
					onRemix={changes.remix}
					onShuffle={changes.shuffle}
					onReset={changes.reset}
					undo={undo}
					seed={{ value: settings.seed, onChange: changes.changeSeed, word: seedWord }}
					search={{ query, onQuery: setQuery }}
				/>

				<div className={styles.found} data-tour="settings">
					<PanelFilter query={query}>
						<KindSection query={query} onPickExample={changes.pickExample}>
							{before}
						</KindSection>

						<LayoutSection
							seed={{ value: settings.seed, onChange: changes.changeSeed, word: seedWord }}
						/>

						<ColorSection onShowAll={() => showMode("all")} />

						{isAll && moodGroup}

						{isAll && <KindSections />}

						<LinesSection />

						{isAll && !isSearched && <Chapter>Whole picture</Chapter>}

						{isAll && <FrameSection />}

						{isAll && (
							<Group
								title="Crop"
								isFolding
								keywords="reposition move zoom rotate turn pan position frame"
								summary={cropInWords(settings.crop, pictureSize)}
							>
								<CropFields
									settings={settings}
									pictureSize={pictureSize}
									keyOf={keyOf}
									onChange={change}
								/>
							</Group>
						)}

						{!isAll && moodGroup}

						{!isTile && (
							<Finishes
								settings={settings}
								base={moves?.base}
								pictureSize={pictureSize}
								swatches={swatches}
								isAll={isAll}
								isAnimate={isAnimate}
								places={places}
								keyOf={keyOf}
								onChange={change}
								onLook={changes.pickLook}
							/>
						)}

						{moves && (
							<Group
								title="Motion"
								keywords="animate animation animated move moving play loop keyframes speed"
								isFolding
								foldId={isAnimate ? "animate.motion" : foldIdOf("motion")}
								isOpenAtFirst={isAnimate}
								summary={motionSummaryOf(moves)}
							>
								<MotionSettings
									moves={moves}
									settings={settings}
									isAnimate={isAnimate}
									keyOf={keyOf}
									onChange={change}
									onShowAnimate={() => showMode("animate")}
								/>
							</Group>
						)}

						{after}
					</PanelFilter>

					<p className={styles.nothingFound}>No matching settings.</p>
				</div>

				{!isAll && (
					<div className={styles.more}>
						<span>Looking for more?</span>

						<Button size="sm" variant="ghost" onClick={() => showMode("all")}>
							{`Show ${moreCount} more settings`}
						</Button>
					</div>
				)}

				<SettingsShown
					value={mode}
					onChange={showMode}
					hasSimple={!shown}
					hiddenChanges={changes.hiddenChanges}
					moreCount={moreCount}
					isSearched={isSearched}
					animateOff={moves ? undefined : "Only one pattern moves, not a grid's tiles yet."}
				/>
			</SectionFolds>
		</SettingsPanelContext>
	);
};
