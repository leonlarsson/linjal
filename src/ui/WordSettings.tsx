import { type ReactNode, useEffect, useRef, useState } from "react";

import { newDoc } from "#/doc/makers";
import { withOwnScaled } from "#/doc/patternOwnSettings";
import {
	DEFAULT_PATTERN,
	makePattern,
	PATTERN_COLOR_SETS,
	PATTERN_KINDS,
	startingSettingsOf,
	type TPatternKind,
} from "#/doc/patterns";
import {
	autoOutlineColor,
	autoWordColor,
	goesOn,
	missingLettersOf,
	wordTonesOf,
} from "#/doc/patternWords";
import {
	type TPatternWord,
	type TWordGround,
	type TWordOutline,
	WordOutlineSchema,
} from "#/doc/schema";
import type { TPatternSettings } from "#/editor/patterns";
import { useWordsRead } from "#/editor/useWordsRead";
import {
	hasTypedWords,
	type IWordLook,
	lookOfWord,
	WORD_LOOKS,
	wordAfter,
	wordInLook,
	wordWith,
} from "#/editor/wordLooks";

import { FontField } from "./FontField";
import {
	Button,
	ColorField,
	Field,
	Hint,
	OwnedFields,
	SegmentedField,
	SelectField,
	SliderField,
	SwitchField,
	TextAreaField,
	TextField,
	Tooltip,
	VectorField,
} from "./kit";
import {
	drawPictureSoon,
	Group,
	PICTURE,
	PickList,
	PickRow,
	Searchable,
	showPicture,
} from "./settingsParts";

import styles from "./PatternSettings.module.css";

const MOST_WORDS = 8;
const MOST_OUTLINES = 8;
/** As much as a word on a picture is ever read of. */
const MOST_LETTERS = 400;

const LAYOUTS: { value: TPatternWord["layout"]; label: string }[] = [
	{ value: "once", label: "Once" },
	{ value: "rows", label: "Rows" },
	{ value: "rings", label: "Rings" },
];

const FILLS: { value: TPatternWord["fill"]; label: string }[] = [
	{ value: "pattern", label: "Pattern" },
	{ value: "color", label: "Color" },
];

const ALIGNMENTS: { value: TPatternWord["align"]; label: string }[] = [
	{ value: "left", label: "Left" },
	{ value: "center", label: "Center" },
	{ value: "right", label: "Right" },
];

const LINE_COUNTS = [0, 1, 2, 3, 4].map((count) => ({
	value: String(count),
	label: count === 0 ? "Auto" : String(count),
}));

const GROUNDS: { value: TWordGround["kind"]; label: string }[] = [
	{ value: "quiet", label: "The pattern, quiet" },
	{ value: "color", label: "A color" },
	{ value: "pattern", label: "The pattern as it is" },
	{ value: "another", label: "Another pattern" },
];

const KIND_OPTIONS = PATTERN_KINDS.map(({ id, name }) => ({ value: id, label: name }));

const inPercent = (share: number) => Math.round(share * 100);

/** The box a look's picture is made in, drawn down to its tile, and how much smaller its pattern is than a whole picture's. */
const LOOK_BOX = { width: 640, height: 400, scale: 0.42 };

/** How long the settings rest before the looks are drawn again: a word is typed letter by letter. */
const LOOKS_REST_MS = 220;

const useRested = <T,>(value: T): T => {
	const [rested, setRested] = useState(value);
	useEffect(() => {
		const wait = window.setTimeout(() => setRested(value), LOOKS_REST_MS);
		return () => window.clearTimeout(wait);
	}, [value]);
	return rested;
};

interface ILookPictureProps {
	look: IWordLook;
	settings: TPatternSettings;
	word: TPatternWord;
	canDraw: boolean;
}

/** A look as a small picture of the person's own word and pattern in it. */
const LookPicture = ({ look, settings, word, canDraw }: ILookPictureProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		const shown = canvas.current;
		if (!shown || !canDraw) {
			return;
		}
		const { width, height, scale } = LOOK_BOX;
		return drawPictureSoon(shown, () => {
			const made = makePattern({
				...withOwnScaled(settings, scale),
				size: Math.max(settings.size * scale, 6),
				lineWidth: Math.max(settings.lineWidth * scale, 0.5),
				margin: 0,
				marginPaint: null,
				borders: [],
				words: [wordInLook(word, look)],
				wordGround: { ...settings.wordGround, kind: look.ground },
				box: { minX: 0, minY: 0, maxX: width, maxY: height },
			});
			showPicture(
				shown,
				newDoc({ width, height, ...made }),
				(PICTURE.width * PICTURE.scale) / width,
			);
		});
	}, [look, settings, word, canDraw]);
	return <canvas ref={canvas} className={styles.picture} />;
};

/** Words moved about on the picture itself: whether that's on, and which one is picked. */
export interface IWordPlaces {
	isOn: boolean;
	onToggle: (isOn: boolean) => void;
	pickedId: string | null;
	onPick: (id: string) => void;
}

interface IWordSettingsProps {
	settings: TPatternSettings;
	/** At rest, for the looks' pictures: posed at the playhead they'd be drawn again every frame. */
	atRest: TPatternSettings;
	isAll: boolean;
	keyOf: (path: string, name: string) => ReactNode;
	swatches: string[];
	places?: IWordPlaces;
	/** Its field takes the keyboard, its word selected, ready to be typed over (the names page). */
	startsTyping?: boolean;
	/** It's what the page was opened for, so it starts open and its fold there is remembered apart. */
	isWordFirst?: boolean;
	onChange: (patch: Partial<TPatternSettings>) => void;
}

/** What's written on the pattern, in a few words, for while the section is folded. */
const summaryOf = ({ words }: TPatternSettings) =>
	words
		.map((word) => word.text.trim())
		.filter((text) => text !== "")
		.join(", ") || "None";

/**
 * Words on the pattern: type one and the pattern is in its letters. Its looks as pictures, its font
 * and size, and under All the rest of how it's set, outlined and placed, and what's behind it.
 */
export const WordSettings = ({
	settings,
	atRest,
	isAll,
	keyOf,
	swatches,
	places,
	startsTyping,
	isWordFirst,
	onChange,
}: IWordSettingsProps) => {
	const { words, wordGround } = settings;
	const [ownPickedId, setOwnPickedId] = useState<string | null>(null);
	const pickedId = places ? places.pickedId : ownPickedId;
	const setPickedId = places ? places.onPick : setOwnPickedId;
	const picked = words.find((word) => word.id === pickedId) ?? words[0];
	const change = (patch: Partial<TPatternWord>) =>
		onChange({
			words: words.map((word) => (word === picked ? { ...word, ...patch } : word)),
		});
	const changeGround = (patch: Partial<TWordGround>) =>
		onChange({ wordGround: { ...wordGround, ...patch } });
	const type = (text: string) => {
		const typed = text.slice(0, MOST_LETTERS);
		if (picked) {
			change({ text: typed });
		} else if (typed !== "") {
			const word = wordWith(typed);
			onChange({ words: [word] });
			setPickedId(word.id);
		}
	};
	const restedSettings = useRested(atRest);
	const restedWord = restedSettings.words.find((word) => word.id === picked?.id) ?? null;
	const canDraw = useWordsRead([{ words }]);
	const canDrawLooks = useWordsRead([restedSettings]);
	const isWritten = hasTypedWords(settings);
	const missing = isWritten && canDraw ? words.flatMap(missingLettersOf) : [];
	const look = picked ? lookOfWord(settings, picked) : null;
	const wordKey = (key: string, name: string) =>
		picked ? keyOf(`words.${picked.id}.${key}`, name) : undefined;
	const field = picked?.text.includes("\n") ? (
		// Lines of its own, as a link can have, need a box that shows them.
		<TextAreaField label="Word" value={picked.text} rowCount={3} onChange={type} />
	) : (
		<TextField
			label="Word"
			hint="A name or any words, with the pattern in their letters. They stay in this browser unless you share them."
			value={picked?.text ?? ""}
			placeholder="Type a name"
			startsFocused={startsTyping}
			onType={type}
			onChange={type}
		/>
	);
	return (
		<Group
			title="Word"
			foldId={isWordFirst ? "word.names" : "word"}
			isFolding
			isOpenAtFirst={isWordFirst || isWritten}
			summary={summaryOf(settings)}
			keywords="words text name letters type font typography lettering title caption"
		>
			{words.length > 1 && (
				<PickList add={null}>
					{words.map((word, place) => (
						<PickRow
							key={word.id}
							name={`Word ${place + 1}`}
							sample={<span className={styles.wordPlace}>{place + 1}</span>}
							text={word.text.trim() || "Nothing typed"}
							isPicked={word === picked}
							onPick={() => setPickedId(word.id)}
							onRemove={() => onChange({ words: words.filter((other) => other !== word) })}
						/>
					))}
				</PickList>
			)}

			{field}

			{missing.length > 0 && (
				<Hint tone="warning">
					{`No font here has ${missing.slice(0, 6).join(" ")}, so ${missing.length === 1 ? "it's" : "they're"} left out.`}
				</Hint>
			)}

			{picked && isWritten && (
				<WordFields
					settings={settings}
					word={picked}
					isAll={isAll}
					look={look}
					wordKey={wordKey}
					swatches={swatches}
					places={places}
					lookPicture={(one) =>
						restedWord && (
							<LookPicture
								look={one}
								settings={restedSettings}
								word={restedWord}
								canDraw={canDrawLooks}
							/>
						)
					}
					onLook={(one) =>
						onChange({
							words: words.map((word) => (word === picked ? wordInLook(word, one) : word)),
							wordGround: { ...wordGround, kind: one.ground },
						})
					}
					onChange={change}
					onGround={changeGround}
				/>
			)}

			{isWritten && (isAll || words.length > 1) && (
				<Field label="">
					<Button
						size="sm"
						icon="plus"
						disabled={words.length >= MOST_WORDS}
						disabledReason={`${MOST_WORDS} words at most`}
						onClick={() => {
							const added = wordAfter(words);
							onChange({ words: [...words, added] });
							setPickedId(added.id);
						}}
					>
						Add word
					</Button>
				</Field>
			)}
		</Group>
	);
};

interface IWordFieldsProps {
	settings: TPatternSettings;
	word: TPatternWord;
	isAll: boolean;
	look: IWordLook | null;
	wordKey: (key: string, name: string) => ReactNode;
	swatches: string[];
	places?: IWordPlaces;
	lookPicture: (look: IWordLook) => ReactNode;
	onLook: (look: IWordLook) => void;
	onChange: (patch: Partial<TPatternWord>) => void;
	onGround: (patch: Partial<TWordGround>) => void;
}

/** One word's settings, once there is one: its look, font and size, and under All everything. */
const WordFields = ({
	settings,
	word,
	isAll,
	look,
	wordKey,
	swatches,
	places,
	lookPicture,
	onLook,
	onChange,
	onGround,
}: IWordFieldsProps) => {
	const tones = wordTonesOf({ ...settings, box: { minX: 0, minY: 0, maxX: 1, maxY: 1 } });
	const isOnce = word.layout === "once";
	const isRings = word.layout === "rings";
	const isFilled = word.fill === "pattern" && !isRings;
	const { wordGround } = settings;
	return (
		<>
			<Searchable words={`Look ${WORD_LOOKS.map(({ name }) => name).join(" ")}`}>
				<fieldset className={styles.looks} aria-label="Look">
					{WORD_LOOKS.map((one) => (
						<Tooltip key={one.id} label={one.hint}>
							<button
								type="button"
								className={styles.kind}
								aria-pressed={one === look}
								onClick={() => onLook(one)}
							>
								{lookPicture(one)}

								<span className={styles.name}>{one.name}</span>
							</button>
						</Tooltip>
					))}
				</fieldset>
			</Searchable>

			<FontField value={word.fontId} onChange={(fontId) => onChange({ fontId })} />

			<SliderField
				label="Word size"
				action={wordKey("size", "word size")}
				hint={
					isOnce
						? "How much of the picture it takes: at 100% it goes from side to side, or as high as looks well."
						: "How large the letters are in their rows or rings."
				}
				value={inPercent(word.size)}
				min={5}
				max={200}
				step={1}
				suffix="%"
				onChange={(value) => onChange({ size: value / 100 })}
			/>

			<Field label="Place" hint="Drag the word on the picture itself, and its corner to resize it.">
				<Button
					size="sm"
					icon={places?.isOn ? "check" : "target"}
					disabled={!places || !isOnce}
					disabledReason={
						places
							? "Rows and rings fill the picture. X and Y, under All, move their middle."
							: "Works on the patterns page, for one pattern"
					}
					onClick={() => places?.onToggle(!places.isOn)}
				>
					{places?.isOn ? "Done moving" : "Move on picture"}
				</Button>
			</Field>

			{isAll && (
				<>
					<SegmentedField
						label="Layout"
						hint="Once, or over and over: in rows from edge to edge, or in rings round a middle."
						value={word.layout}
						options={LAYOUTS}
						onChange={(layout) => onChange({ layout })}
					/>

					<OwnedFields
						name="Letters"
						owner={
							<SegmentedField
								label="Letters"
								hint={
									isRings
										? "Rings are in the pattern's colors, a ring each."
										: "What's in the letters: the pattern, or one color."
								}
								value={isRings ? "color" : word.fill}
								options={FILLS}
								disabled={isRings}
								onChange={(fill) => onChange({ fill })}
							/>
						}
					>
						<ColorField
							label="Letter color"
							hint={
								isFilled
									? "Choose Color for the letters first."
									: isOnce
										? "Auto is the pattern's color that reads best."
										: "Auto is the pattern's colors in turn."
							}
							value={word.color ?? autoWordColor(tones)}
							isAuto={word.color === null}
							onAuto={() => onChange({ color: null })}
							swatches={swatches}
							disabled={isFilled}
							onChange={(color) => onChange({ color })}
						/>
					</OwnedFields>

					<SwitchField
						label="Capitals"
						hint="Draws it in capitals, however it's typed."
						checked={word.isCapitals}
						onChange={(isCapitals) => onChange({ isCapitals })}
					/>

					<SwitchField
						label="Keep readable"
						hint="Puts a thin line round the letters wherever they'd be hard to tell from what's behind them."
						checked={word.keepsReadable}
						onChange={(keepsReadable) => onChange({ keepsReadable })}
					/>

					<SegmentedField
						label="Lines"
						hint={
							!isOnce
								? "Rows and rings are one line, over and over."
								: word.text.includes("\n")
									? "It has line breaks of its own."
									: "How many lines the words are on. Auto takes what makes them largest."
						}
						value={String(Math.min(word.lineCount, 4))}
						options={LINE_COUNTS}
						disabled={!isOnce || word.text.includes("\n")}
						onChange={(count) => onChange({ lineCount: Number(count) })}
					/>

					<SegmentedField
						label="Align"
						hint={isOnce ? "Where shorter lines go." : "Rows and rings have no shorter lines."}
						value={word.align}
						options={ALIGNMENTS}
						disabled={!isOnce}
						onChange={(align) => onChange({ align })}
					/>

					<SliderField
						label="Letter spacing"
						action={wordKey("letterSpacing", "letter spacing")}
						hint={
							isRings
								? "Letters in rings are spaced to come round evenly."
								: "Added between letters, as a share of their size."
						}
						value={inPercent(word.letterSpacing)}
						min={-20}
						max={100}
						step={1}
						suffix="%"
						disabled={isRings}
						onChange={(value) => onChange({ letterSpacing: value / 100 })}
					/>

					<SliderField
						label="Line spacing"
						action={wordKey("lineSpacing", "line spacing")}
						hint="How far apart its lines, rows or rings are: 100% is as near as they go without touching."
						value={inPercent(word.lineSpacing)}
						min={50}
						max={300}
						step={5}
						suffix="%"
						onChange={(value) => onChange({ lineSpacing: value / 100 })}
					/>

					<SliderField
						label="Stretch"
						action={wordKey("stretch", "stretch")}
						hint={
							isOnce
								? "How many times as tall the letters may be drawn, where there's room above and below."
								: "Only a word that's there once is stretched."
						}
						value={word.stretch}
						min={1}
						max={4}
						step={0.1}
						suffix="×"
						disabled={!isOnce}
						onChange={(stretch) => onChange({ stretch })}
					/>

					<VectorField
						label="Position"
						hint="Where its middle is, across and down: 50% is the middle of the picture."
						labels={["X", "Y"]}
						value={[inPercent(word.x), inPercent(word.y)]}
						min={-50}
						max={150}
						step={1}
						suffix="%"
						onChange={([x, y]) => onChange({ x: x / 100, y: y / 100 })}
					/>

					<SliderField
						label="Word angle"
						action={wordKey("rotation", "word angle")}
						hint="How far the word is turned."
						value={word.rotation}
						min={-180}
						max={180}
						step={1}
						suffix="°"
						onChange={(rotation) => onChange({ rotation })}
					/>

					<SliderField
						label="Shift"
						action={wordKey("shift", "word shift")}
						hint={
							goesOn(word)
								? "Moves what's repeated: rows and rings by a word, outlines outward by a run of them. It looks the same at each whole turn, which is what Run, under Motion, plays."
								: "Needs something that repeats: rows, rings or outlines that repeat."
						}
						value={inPercent(word.shift)}
						min={-100}
						max={100}
						step={1}
						suffix="%"
						disabled={!goesOn(word)}
						onChange={(value) => onChange({ shift: value / 100 })}
					/>

					<Outlines
						word={word}
						autoColorOf={(index) => autoOutlineColor(tones, index)}
						wordKey={wordKey}
						swatches={swatches}
						onChange={onChange}
					/>
				</>
			)}

			<OwnedFields
				name="Behind"
				namePrefix="Behind"
				owner={
					<SelectField
						label="Behind"
						hint="What's behind the words: the same pattern in quiet tones, a color, the pattern as it is, or another one."
						value={wordGround.kind}
						options={GROUNDS}
						onChange={(kind) =>
							onGround({
								kind,
								another:
									wordGround.another ??
									(kind === "another" ? anotherOf(settings, otherKindOf(settings.kind)) : null),
							})
						}
					/>
				}
			>
				{isAll && wordGround.kind !== "pattern" && (
					<ColorField
						label="Color"
						hint="Auto is the pattern's first color, darker or lighter where the letters need it."
						value={wordGround.color ?? tones.ground}
						isAuto={wordGround.color === null}
						onAuto={() => onGround({ color: null })}
						swatches={swatches}
						onChange={(color) => onGround({ color })}
					/>
				)}

				{isAll && (wordGround.kind === "quiet" || wordGround.kind === "another") && (
					<Field
						label="Colors"
						hint="The colors of the pattern behind. Auto keeps them quiet, so the words stand out."
					>
						<fieldset className={styles.sets} aria-label="Colors behind">
							<button
								type="button"
								className={`${styles.set} ${styles.dice}`}
								aria-pressed={wordGround.colors.length === 0}
								onClick={() => onGround({ colors: [] })}
							>
								Auto
							</button>

							{PATTERN_COLOR_SETS.map((set) => (
								<Tooltip key={set.name} label={set.name}>
									<button
										type="button"
										className={styles.set}
										aria-label={set.name}
										aria-pressed={set.colors.join() === wordGround.colors.join()}
										onClick={() => onGround({ colors: set.colors })}
									>
										{set.colors.map((color) => (
											<span key={color} style={{ background: color }} />
										))}
									</button>
								</Tooltip>
							))}
						</fieldset>
					</Field>
				)}

				{wordGround.kind === "another" && wordGround.another && (
					<>
						<SelectField
							label="Pattern"
							hint="The kind of pattern behind the words."
							value={wordGround.another.kind}
							options={KIND_OPTIONS}
							onChange={(kind) => onGround({ another: anotherOf(settings, kind) })}
						/>

						<SliderField
							label="Size"
							hint="How large that pattern is."
							value={wordGround.another.size}
							min={6}
							max={300}
							step={1}
							suffix="px"
							onChange={(size) =>
								wordGround.another && onGround({ another: { ...wordGround.another, size } })
							}
						/>
					</>
				)}
			</OwnedFields>
		</>
	);
};

/** A kind to start with behind a pattern: another than its own. */
const otherKindOf = (kind: TPatternKind): TPatternKind => (kind === "dots" ? "stripes" : "dots");

/** Another pattern to go behind the words, as its kind first is. */
const anotherOf = (settings: TPatternSettings, kind: TPatternKind): TWordGround["another"] => {
	const {
		words: _words,
		wordGround: _ground,
		...plain
	} = { ...DEFAULT_PATTERN, ...startingSettingsOf(kind) };
	return { ...plain, seed: settings.seed, colors: settings.colors };
};

interface IOutlinesProps {
	word: TPatternWord;
	autoColorOf: (index: number) => string;
	wordKey: (key: string, name: string) => ReactNode;
	swatches: string[];
	onChange: (patch: Partial<TPatternWord>) => void;
}

/** The lines round a word's letters, from them out, and the settings of the one picked. */
const Outlines = ({ word, autoColorOf, wordKey, swatches, onChange }: IOutlinesProps) => {
	const { outlines } = word;
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = outlines.find(({ id }) => id === pickedId) ?? outlines.at(-1);
	const changeOne = (patch: Partial<TWordOutline>) =>
		onChange({
			outlines: outlines.map((one) => (one === picked ? { ...one, ...patch } : one)),
		});
	const add = () => {
		const taken = new Set(outlines.map(({ id }) => id));
		let place = outlines.length + 1;
		while (taken.has(`o${place}`)) {
			place++;
		}
		const added = WordOutlineSchema.parse({
			id: `o${place}`,
			width: outlines.at(-1)?.width ?? 0.06,
		});
		onChange({ outlines: [...outlines, added] });
		setPickedId(added.id);
	};
	return (
		<>
			<PickList
				label="Outlines"
				keywords={outlines.length === 0 ? "color width border stroke edge" : ""}
				hint="Lines round the letters, each round the one before: one for a sticker, several for a glow of them."
				add={
					<Button
						size="sm"
						icon="plus"
						disabled={outlines.length >= MOST_OUTLINES}
						disabledReason={`${MOST_OUTLINES} outlines at most`}
						onClick={add}
					>
						Add outline
					</Button>
				}
			>
				{outlines.map((outline, place) => {
					const color = outline.color ?? autoColorOf(place);
					return (
						<OwnedFields
							key={outline.id}
							name={`Outline ${place + 1}`}
							namePrefix="Outline"
							owner={
								<PickRow
									name={`Outline ${place + 1}`}
									sample={
										<span className={styles.borderChip}>
											<span
												className={styles.borderSample}
												style={{ borderTop: `4px solid ${color}` }}
											/>
										</span>
									}
									text={`${inPercent(outline.width * 10) / 10}% wide${outline.color ? "" : " · Auto"}`}
									isPicked={outline === picked}
									onPick={() => setPickedId(outline.id)}
									onRemove={() =>
										onChange({ outlines: outlines.filter((other) => other !== outline) })
									}
								/>
							}
						>
							{outline === picked && (
								<>
									<ColorField
										label="Color"
										hint="Auto takes what's behind the words and the pattern's colors in turn."
										value={color}
										isAuto={outline.color === null}
										onAuto={() => changeOne({ color: null })}
										swatches={swatches}
										onChange={(next) => changeOne({ color: next })}
									/>

									<SliderField
										label="Width"
										action={wordKey(`outlines.${outline.id}.width`, "outline width")}
										hint="How wide it is, as a share of the letters' size."
										value={inPercent(outline.width * 10) / 10}
										min={0.5}
										max={50}
										step={0.5}
										suffix="%"
										onChange={(value) => changeOne({ width: value / 100 })}
									/>
								</>
							)}
						</OwnedFields>
					);
				})}
			</PickList>

			<SwitchField
				label="Repeat outlines"
				hint={
					outlines.length === 0
						? "Add an outline first."
						: word.layout === "once"
							? "Goes on with them outward until they cover the picture."
							: "Only round a word that's there once."
				}
				checked={word.outlinesRepeat}
				disabled={outlines.length === 0 || word.layout !== "once"}
				onChange={(outlinesRepeat) => onChange({ outlinesRepeat })}
			/>
		</>
	);
};
