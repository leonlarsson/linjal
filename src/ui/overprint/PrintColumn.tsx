import { useMemo, useRef, useState } from "react";

import { INK_SCALES, INKS_OFFERED, type TOverprint, type TOverprintInk } from "#/doc/overprint";
import { DEFAULT_PATTERN, patternKindOf, randomPattern } from "#/doc/patterns";
import {
	INK_SETS,
	inColorsOf,
	inkOf,
	inkSetIn,
	inkToAdd,
	newInk,
	OFFERED_PRINTS,
	PLATE_PATTERNS,
	patternForPlate,
	printAround,
	randomOverprint,
	SHEETS,
	turnedSheet,
} from "#/editor/overprints";
import { patternInHand } from "#/editor/patternInHand";
import { DEFAULT_GRID } from "#/editor/patternLink";
import type { TPatternSettings } from "#/editor/patterns";

import {
	Button,
	ColorField,
	Field,
	FieldRow,
	Hint,
	IconButton,
	More,
	PictureTile,
	Popover,
	Section,
	SegmentedField,
	SliderField,
	Tooltip,
} from "../kit";
import { ColumnHead } from "../PatternSettings";
import { type IUndoButtonsProps, UndoButtons } from "../UndoButtons";
import { useIsNear } from "../useIsNear";

import { PrintPicture } from "./PrintPicture";

import styles from "./PrintColumn.module.css";

interface IPrintColumnProps {
	print: TOverprint;
	onChange: (print: TOverprint) => void;
	pickedId: string | null;
	onPick: (id: string | null) => void;
	/** The inks Randomize leaves as they are. */
	heldIds: string[];
	onHold: (ids: string[]) => void;
	/** Undo and Redo, where the top bar has no room for them. */
	undo?: IUndoButtonsProps;
}

/** What an ink's pattern is called: by the name it's put forward under, or else its kind. */
export const nameOfPattern = (pattern: TPatternSettings) =>
	PLATE_PATTERNS.find(
		({ settings }) =>
			settings.kind === pattern.kind &&
			settings.variant === pattern.variant &&
			settings.count === pattern.count,
	)?.name ?? patternKindOf(pattern.kind).name;

/** The pattern last in the generator, for a plate of this print, or null for none or a grid of them. */
const ownPatternFor = (print: TOverprint) => {
	const picture = patternInHand({
		settings: print.inks[0]?.pattern ?? DEFAULT_PATTERN,
		grid: DEFAULT_GRID,
		width: print.width,
		height: print.height,
	})?.history.picture;
	return picture && !picture.grid.enabled ? patternForPlate(picture, print) : null;
};

const PRINTS_CHOICES: { value: TOverprintInk["prints"]; label: string }[] = [
	{ value: "auto", label: "Auto" },
	{ value: "dark", label: "Dark" },
	{ value: "light", label: "Light" },
];

/** Everything there is to set about a print: Randomize, the colors, the inks, the paper, and prints to start from. */
export const PrintColumn = ({
	print,
	onChange,
	pickedId,
	onPick,
	heldIds,
	onHold,
	undo,
}: IPrintColumnProps) => {
	const { inks, paper } = print;
	const held = heldIds.filter((id) => inks.some((ink) => ink.id === id));
	const isAllHeld = held.length > 0 && held.length === inks.length;
	const change = (ink: TOverprintInk) =>
		onChange({ ...print, inks: inks.map((one) => (one.id === ink.id ? ink : one)) });
	const remove = (id: string) => {
		onChange({ ...print, inks: inks.filter((ink) => ink.id !== id) });
		if (pickedId === id) {
			onPick(null);
		}
	};
	const [offered] = useState(() => {
		const own = ownPatternFor(print);
		const ofOwn = own && { id: "own", name: "Yours", print: printAround(own, own.seed) };
		return ofOwn ? [ofOwn, ...OFFERED_PRINTS.slice(0, -1)] : OFFERED_PRINTS;
	});
	const sheet = SHEETS.find(
		({ width, height }) => Math.sign(width - height) === Math.sign(print.width - print.height),
	);
	return (
		<div className={styles.column}>
			<ColumnHead hasUndo={!!undo}>
				<div className={styles.throw}>
					<Tooltip
						label={
							held.length > 0
								? "A new print round the inks that are held"
								: "A whole new print: its patterns, inks and paper"
						}
					>
						<Button
							size="sm"
							icon="wand"
							block
							disabled={isAllHeld}
							disabledReason={isAllHeld ? "Every ink is held" : undefined}
							onClick={() => {
								const seed = Math.floor(Math.random() * 1e9);
								onChange(randomOverprint(seed, { before: print, heldIds: held }));
								if (pickedId && !held.includes(pickedId)) {
									onPick(null);
								}
							}}
						>
							Randomize
						</Button>
					</Tooltip>

					{undo && (
						<span className={styles.undo}>
							<UndoButtons {...undo} size="sm" />
						</span>
					)}
				</div>
			</ColumnHead>

			<div className={styles.section}>
				<Section title="Colors" id="overprint.colors">
					<div className={styles.sets}>
						{INK_SETS.map((set) => (
							<ColorSetTile key={set.id} print={print} set={set} onPick={onChange} />
						))}
					</div>
				</Section>

				<Section
					title="Inks"
					id="overprint.inks"
					action={
						<IconButton
							size="sm"
							icon="plus"
							label={inks.length < INKS_OFFERED ? "Add ink" : `${INKS_OFFERED} inks is the most`}
							disabled={inks.length >= INKS_OFFERED}
							onClick={() => {
								const added = inkToAdd(print);
								onChange({ ...print, inks: [...inks, added] });
								onPick(added.id);
							}}
						/>
					}
				>
					{inks.length === 0 && <Hint>Bare paper. Add an ink to print on it.</Hint>}

					{inks.map((ink) => (
						<InkRow
							key={ink.id}
							ink={ink}
							print={print}
							isPicked={ink.id === pickedId}
							isHeld={held.includes(ink.id)}
							onPick={() => onPick(ink.id === pickedId ? null : ink.id)}
							onHold={() =>
								onHold(
									held.includes(ink.id) ? held.filter((id) => id !== ink.id) : [...held, ink.id],
								)
							}
							onRemove={() => remove(ink.id)}
							onChange={change}
						/>
					))}
				</Section>

				<Section title="Paper" id="overprint.paper">
					<ColorField
						label="Color"
						hint="Inks darken pale paper where they cross. On dark paper they light it up."
						value={paper.color}
						swatches={INK_SETS.map(({ paperColor }) => paperColor)}
						onChange={(color) => onChange({ ...print, paper: { ...paper, color } })}
					/>

					<SegmentedField
						label="Shape"
						value={sheet?.value ?? "portrait"}
						options={SHEETS.map(({ value, label }) => ({ value, label }))}
						onChange={(value) => onChange(turnedSheet(print, value))}
					/>

					<More id="overprint.paper.more">
						<SliderField
							label="Margin"
							hint="The bare edge round the print."
							value={Math.round(print.margin * 1000) / 10}
							min={0}
							max={25}
							step={0.5}
							suffix="%"
							onChange={(margin) => onChange({ ...print, margin: margin / 100 })}
						/>

						<SliderField
							label="Texture"
							hint="How unevenly the ink lies, with pinholes where the paper shows."
							value={Math.round(print.texture * 100)}
							min={0}
							max={100}
							step={1}
							suffix="%"
							onChange={(texture) => onChange({ ...print, texture: texture / 100 })}
						/>
					</More>
				</Section>

				<Section title="Prints to start from" id="overprint.prints">
					<div className={styles.prints}>
						{offered.map((one) => (
							<PictureTile
								key={one.id}
								name={one.name}
								isPicked={print === one.print}
								onPick={() => {
									onChange(one.print);
									onPick(null);
								}}
							>
								<PrintPicture print={one.print} />
							</PictureTile>
						))}
					</div>
				</Section>
			</div>
		</div>
	);
};

interface IColorSetTileProps {
	print: TOverprint;
	set: (typeof INK_SETS)[number];
	onPick: (print: TOverprint) => void;
}

/** The print in hand in another set of inks, on that set's paper. */
const ColorSetTile = ({ print, set, onPick }: IColorSetTileProps) => {
	const inSet = useMemo(() => inColorsOf(print, set), [print, set]);
	return (
		<PictureTile name={set.name} isPicked={inkSetIn(print) === set} onPick={() => onPick(inSet)}>
			<PrintPicture print={inSet} />
		</PictureTile>
	);
};

interface IInkRowProps {
	ink: TOverprintInk;
	print: TOverprint;
	isPicked: boolean;
	isHeld: boolean;
	onPick: () => void;
	onHold: () => void;
	onRemove: () => void;
	onChange: (ink: TOverprintInk) => void;
}

/** One ink of the list, and what there is to set about it under it once it's picked. */
const InkRow = ({
	ink,
	print,
	isPicked,
	isHeld,
	onPick,
	onHold,
	onRemove,
	onChange,
}: IInkRowProps) => {
	const name = nameOfPattern(ink.pattern);
	const alone = useMemo(() => ({ ...print, inks: [ink] }), [print, ink]);
	return (
		<div className={styles.ink} data-picked={isPicked || undefined}>
			<div className={styles.row}>
				<button
					type="button"
					className={styles.pick}
					aria-expanded={isPicked}
					aria-label={`${name} ink`}
					onClick={onPick}
				>
					<span className={styles.sample}>
						<PrintPicture print={alone} />
					</span>

					<span className={styles.name}>{name}</span>

					<span className={styles.chip} style={{ background: ink.color }} />
				</button>

				<IconButton
					size="sm"
					icon={isHeld ? "lock" : "unlock"}
					label={isHeld ? "Held: Randomize leaves it as it is" : "Hold while randomizing"}
					isActive={isHeld}
					onClick={onHold}
				/>

				<IconButton
					size="sm"
					icon="trash"
					label={`Remove ${name.toLowerCase()}`}
					onClick={onRemove}
				/>
			</div>

			{isPicked && (
				<div className={styles.fields}>
					<PatternPicker ink={ink} print={print} name={name} onChange={onChange} />

					<ColorField
						label="Color"
						value={ink.color}
						swatches={[...new Set(INK_SETS.flatMap(({ inkColors }) => inkColors))]}
						onChange={(color) => onChange({ ...ink, color })}
					/>

					<SliderField
						label="Strength"
						hint="How much ink there is. Less lets more of what's under it through."
						value={Math.round(ink.strength * 100)}
						min={10}
						max={100}
						step={1}
						suffix="%"
						onChange={(strength) => onChange({ ...ink, strength: strength / 100 })}
					/>

					<More id="overprint.ink.more">
						<SliderField
							label="Size"
							value={Math.round(ink.scale * 100)}
							min={INK_SCALES.min * 100}
							max={INK_SCALES.max * 100}
							step={1}
							suffix="%"
							onChange={(scale) => onChange({ ...ink, scale: scale / 100 })}
						/>

						<SliderField
							label="Turn"
							value={ink.turn}
							min={-180}
							max={180}
							step={1}
							suffix="°"
							onChange={(turn) => onChange({ ...ink, turn })}
						/>

						<SegmentedField
							label="Prints"
							hint="Which parts of the pattern take the ink. Auto leaves what there's most of as paper."
							value={ink.prints}
							options={PRINTS_CHOICES}
							onChange={(prints) => onChange({ ...ink, prints })}
						/>

						<FieldRow>
							<Button
								size="sm"
								icon="target"
								block
								disabled={ink.x === 0 && ink.y === 0 && ink.turn === 0 && ink.scale === 1}
								onClick={() => onChange({ ...ink, x: 0, y: 0, turn: 0, scale: 1 })}
							>
								Back in place
							</Button>
						</FieldRow>
					</More>
				</div>
			)}
		</div>
	);
};

interface IPatternPickerProps {
	ink: TOverprintInk;
	print: TOverprint;
	name: string;
	onChange: (ink: TOverprintInk) => void;
}

/** The pattern on an ink's plate: the generator's own first, those put forward, or any at all. */
const PatternPicker = ({ ink, print, name, onChange }: IPatternPickerProps) => {
	const [isOpen, setIsOpen] = useState(false);
	const take = (taken: Pick<TOverprintInk, "pattern" | "prints">) => onChange({ ...ink, ...taken });
	return (
		<Field label="Pattern">
			<span className={styles.pattern}>
				<Popover
					label="Pattern"
					side="bottom"
					align="end"
					open={isOpen}
					onOpenChange={setIsOpen}
					trigger={
						<Button size="sm" block>
							{name}
						</Button>
					}
				>
					<PatternShelf ink={ink} print={print} onTake={take} />
				</Popover>

				<IconButton
					size="sm"
					icon="dice"
					label="Another throw of this pattern"
					onClick={() =>
						take({
							prints: ink.prints,
							pattern: { ...ink.pattern, seed: Math.floor(Math.random() * 1e6) },
						})
					}
				/>
			</span>
		</Field>
	);
};

interface IPatternShelfProps {
	ink: TOverprintInk;
	print: TOverprint;
	onTake: (taken: Pick<TOverprintInk, "pattern" | "prints">) => void;
}

const PatternShelf = ({ ink, print, onTake }: IPatternShelfProps) => {
	const [own] = useState(() => ownPatternFor(print));
	// One id for them all, so a pattern's picture is the same whichever ink it's looked at for.
	const asInk = (made: TOverprintInk) => ({ ...made, id: "shelf" });
	return (
		<div className={styles.shelf}>
			<div className={styles.plates}>
				{own && (
					<PlateTile
						name="Yours"
						print={print}
						ink={asInk(newInk(own, ink.color))}
						isPicked={JSON.stringify(own) === JSON.stringify(ink.pattern)}
						onTake={onTake}
					/>
				)}

				{PLATE_PATTERNS.map(({ id, name, settings }) => (
					<PlateTile
						key={id}
						name={name}
						print={print}
						ink={asInk(inkOf(id, ink.color))}
						isPicked={
							settings.kind === ink.pattern.kind &&
							settings.variant === ink.pattern.variant &&
							settings.count === ink.pattern.count
						}
						onTake={onTake}
					/>
				))}
			</div>

			<Button
				size="sm"
				icon="dice"
				block
				onClick={() => {
					const thrown = randomPattern(Math.floor(Math.random() * 1e9));
					onTake({
						prints: "auto",
						pattern: patternForPlate(
							{ settings: thrown, grid: DEFAULT_GRID, width: 900, height: 1200 },
							print,
						),
					});
				}}
			>
				Any pattern at all
			</Button>
		</div>
	);
};

interface IPlateTileProps {
	name: string;
	print: TOverprint;
	ink: TOverprintInk;
	isPicked: boolean;
	onTake: (taken: Pick<TOverprintInk, "pattern" | "prints">) => void;
}

const PlateTile = ({ name, print, ink, isPicked, onTake }: IPlateTileProps) => {
	const element = useRef<HTMLDivElement>(null);
	const isNear = useIsNear(element);
	const alone = useMemo(
		() => ({ ...print, margin: 0, inks: [ink] }),
		[print.paper, print.width, print.height, ink.pattern, ink.color],
	);
	return (
		<div ref={element} className={styles.plate}>
			<PictureTile
				name={name}
				isPicked={isPicked}
				onPick={() => onTake({ pattern: ink.pattern, prints: ink.prints })}
			>
				<PrintPicture print={alone} isNear={isNear} />
			</PictureTile>
		</div>
	);
};
