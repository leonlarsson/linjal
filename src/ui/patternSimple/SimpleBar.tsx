import { useHotkey } from "@tanstack/react-hotkeys";
import type { ComponentProps } from "react";

import { type TFinish } from "#/doc/finishes/finishSchema";
import { colorSetPatch } from "#/doc/patterns/colors";
import { withKind } from "#/doc/patterns/kinds/changeKind";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import { type IColorSet, type TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import type { TPatternSettings } from "#/editor/commands/patterns";
import type { IPatternExample } from "#/editor/examples/patternExamples";

import { Button, type TIconName, TitleButton, Tooltip, useDialogInFront } from "../kit";
import { motionSummaryOf } from "../patterns/settings/MotionPresets";
import { finishSummaryOf } from "../patterns/settings/PatternFinishes";
import { heldWords, useHeld } from "../patterns/settings/PatternHolds";
import type { IPatternMoves } from "../patterns/settings/PatternSettings";
import { type IUndoButtonsProps, UndoButtons } from "../shell/UndoButtons";
import { useMediaQuery, useStackedLayout, useTinyLayout } from "../shell/useMediaQuery";

import { BasicSettings } from "./BasicSettings";
import { ColorRow } from "./ColorRow";
import { ExampleShelf } from "./ExampleShelf";
import { FinishShelf } from "./FinishShelf";
import { KindShelf } from "./KindShelf";
import { MotionShelf } from "./MotionShelf";
import { KINDS_SHELF, SHELF_ID, SHELVES, type TShelf } from "./shelves";

import styles from "./SimpleBar.module.css";

interface ISimpleBarProps
	extends Pick<
		ComponentProps<typeof BasicSettings>,
		"pictureSize" | "swatches" | "sizeFields" | "onGoToEditor"
	> {
	/** The pattern as it shows. */
	settings: TPatternSettings;
	onChange: (settings: TPatternSettings) => void;
	onRandomize: () => void;
	onRemix: () => void;
	onShuffle: () => void;
	/** Undo and Redo, where the bar across the top has no room for them. */
	undo?: IUndoButtonsProps;
	/** What's out to pick from. */
	shelf: TShelf | null;
	onShelfChange: (shelf: TShelf | null) => void;
	/** The example in hand just as it came, if it's one. */
	example: IPatternExample | null;
	onExample: (example: IPatternExample) => void;
	onFinish: (finishes: TFinish[]) => void;
	moves: IPatternMoves;
}

/**
 * The generator made simple: under a picture that has the window to itself, which pattern it is,
 * its colors, and the three throws, with its kinds, examples, finishes and motions a click away, each
 * on a shelf that stays out while they're tried. On a phone it's all in reach of a thumb.
 */
export const SimpleBar = ({
	settings,
	onChange,
	onRandomize,
	onRemix,
	onShuffle,
	undo,
	shelf,
	onShelfChange: setShelf,
	example,
	onExample,
	onFinish,
	moves,
	...basics
}: ISimpleBarProps) => {
	const isPicking = shelf !== null;
	const toggle = (one: TShelf) => setShelf(shelf === one ? null : one);
	const isStacked = useStackedLayout();
	// There, what's out takes the bar's place, under a row of what else can be.
	const isTabbed = isPicking && isStacked;
	const isTiny = useTinyLayout();
	const isShort = useMediaQuery("(min-width: 540px) and (max-width: 1100px)");
	const isLow = useMediaQuery("(min-width: 540px) and (max-height: 500px)");
	const hasDialog = useDialogInFront() !== null;
	useHotkey("Escape", () => setShelf(null), {
		enabled: isPicking && !hasDialog,
		conflictBehavior: "allow",
		meta: { name: "Close what's out" },
	});
	// What's held in the pattern editor, throws keep here too, so it says so.
	const held = useHeld();
	const kept = heldWords(held);
	const keptByRemix = heldWords({ ...held, kind: false });
	const { finishes } = moves.base;
	/** What of each is on the pattern, which its button says, or null for nothing. */
	const wordsOf: Record<TShelf, string | null> = {
		kinds: null,
		examples: null,
		finish: finishes.length > 0 ? finishSummaryOf(finishes) : null,
		motion: moves.motion.tracks.length > 0 ? motionSummaryOf(moves) : null,
	};
	const size = isStacked ? "xl" : "lg";
	// The smallest phones have room for the words alone.
	const iconOf = (icon: TIconName) => (isTiny ? undefined : icon);
	const takeKind = (kind: TPatternKind) => onChange(withKind(settings, kind));
	const takeColors = (set: Pick<IColorSet, "colors" | "landColors">) =>
		onChange({ ...settings, ...colorSetPatch(settings, set) });

	return (
		<section className={styles.bar} aria-label="Pattern" data-is-picking={isPicking || undefined}>
			{shelf === "kinds" && <KindShelf id={SHELF_ID} kind={settings.kind} onPick={takeKind} />}

			{shelf === "examples" && (
				<ExampleShelf kind={settings.kind} inHand={example} onPick={onExample} />
			)}

			{shelf === "finish" && (
				<FinishShelf settings={moves.base} pictureSize={basics.pictureSize} onChange={onFinish} />
			)}

			{shelf === "motion" && <MotionShelf moves={moves} pictureSize={basics.pictureSize} />}

			<div className={styles.rows}>
				{!isTabbed && (
					<div className={styles.name}>
						<TitleButton
							about={kept ? `Throws keep its ${kept}` : "Pattern"}
							title={patternKindOf(settings.kind).name}
							isOpen={shelf === "kinds"}
							aria-controls={shelf === "kinds" ? SHELF_ID : undefined}
							data-tour="kinds"
							onClick={() => toggle("kinds")}
						/>
					</div>
				)}

				<div className={styles.shelves}>
					{(isTabbed ? [KINDS_SHELF, ...SHELVES] : SHELVES).map(({ id, name, icon, hint }) => (
						<Button
							key={id}
							variant={shelf === id ? "soft" : "ghost"}
							icon={isLow ? icon : undefined}
							isCompact={isLow}
							mark={wordsOf[id]}
							hint={hint}
							aria-expanded={shelf === id}
							aria-controls={shelf === id ? SHELF_ID : undefined}
							// The one that's out is put away by Done, as a tab is by none.
							onClick={() => (isTabbed ? setShelf(id) : toggle(id))}
						>
							{name}
						</Button>
					))}
				</div>

				{!isTabbed && (
					<>
						<div className={styles.colors}>
							<ColorRow settings={settings} onPick={takeColors} />
						</div>

						<div className={styles.throws}>
							<Tooltip label="The same settings, arranged anew">
								<Button
									size={size}
									variant="soft"
									icon={iconOf("dice")}
									block
									data-tour="shuffle"
									onClick={onShuffle}
								>
									Shuffle
								</Button>
							</Tooltip>

							<Tooltip
								label={
									keptByRemix
										? `Another take on this kind that keeps its ${keptByRemix}`
										: "New colors, style and settings for this kind"
								}
							>
								<Button
									size={size}
									variant="soft"
									icon={iconOf("palette")}
									block
									data-tour="remix"
									onClick={onRemix}
								>
									Remix
								</Button>
							</Tooltip>

							<Tooltip
								label={
									kept
										? `A new pattern that keeps its ${kept}`
										: "A whole new pattern: its kind, its colors and every setting"
								}
							>
								<Button
									size={size}
									variant="solid"
									icon={iconOf("wand")}
									block
									data-tour="randomize"
									onClick={onRandomize}
								>
									Randomize
								</Button>
							</Tooltip>
						</div>
					</>
				)}

				<div className={styles.end}>
					{isTabbed ? (
						<Button
							variant="secondary"
							icon={isTiny ? "check" : undefined}
							isCompact={isTiny}
							onClick={() => setShelf(null)}
						>
							Done
						</Button>
					) : (
						<>
							{undo && <UndoButtons {...undo} size={isStacked ? "xl" : undefined} />}

							<BasicSettings
								{...basics}
								settings={settings}
								onChange={onChange}
								moves={moves}
								onShowShelf={setShelf}
								trigger={
									<Button
										size={size}
										variant="ghost"
										icon="sliders"
										isCompact={isStacked ? isTiny : isShort}
									>
										Settings
									</Button>
								}
							/>
						</>
					)}
				</div>
			</div>
		</section>
	);
};
