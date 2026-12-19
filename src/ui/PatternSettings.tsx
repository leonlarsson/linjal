import { type ReactNode, useEffect, useRef } from "react";

import { buildDisplayList } from "#/doc/displayList";
import { newDoc } from "#/doc/makers";
import {
	DEFAULT_PATTERN,
	makePattern,
	PATTERN_COLOR_SETS,
	PATTERN_KINDS,
	patternLineColor,
	randomColors,
	randomPattern,
	type TPatternColoring,
	type TPatternKind,
	type TPatternSetting,
} from "#/doc/patterns";
import type { TPatternSettings } from "#/editor/patterns";
import { renderToCanvas } from "#/render/drawCanvas";

import {
	Button,
	ColorField,
	Field,
	Icon,
	IconButton,
	SegmentedField,
	SelectField,
	SliderField,
	SwitchField,
	Tooltip,
} from "./kit";

import styles from "./PatternSettings.module.css";

/** A kind's picture: its size on the page, and how many times finer it's drawn. */
const PICTURE = { width: 128, height: 80, scale: 2 };

/** A kind of pattern as a small picture, in the colours and coloring chosen. */
const KindPicture = ({ kind, settings }: { kind: TPatternKind; settings: TPatternSettings }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const { colors, coloring, gradientShape, hasLines, lineColor, lineStyle, angle } = settings;
	useEffect(() => {
		const made = makePattern({
			...settings,
			kind,
			size: kind === "wash" ? 26 : kind === "splinters" ? 44 : 18,
			stray: 0.5,
			height: 0.5,
			count: kind === "bubbles" ? 22 : kind === "rays" ? 12 : kind === "blobs" ? 7 : 4,
			seed: 3,
			// The picture is a quarter of an artboard's size: its lines are kept thin.
			lineWidth: Math.min(settings.lineWidth, 1),
			box: { minX: 0, minY: 0, maxX: PICTURE.width, maxY: PICTURE.height },
		});
		const doc = newDoc({ width: PICTURE.width, height: PICTURE.height, ...made });
		const drawn = renderToCanvas(buildDisplayList(doc, 0), PICTURE.scale);
		const shown = canvas.current;
		if (shown) {
			shown.width = drawn.width;
			shown.height = drawn.height;
			shown.getContext("2d")?.drawImage(drawn, 0, 0);
		}
	}, [kind, colors, coloring, gradientShape, hasLines, lineColor, lineStyle, angle]);
	return <canvas ref={canvas} className={styles.picture} />;
};

const COLORINGS: { value: TPatternColoring; label: string }[] = [
	{ value: "gradient", label: "Gradient" },
	{ value: "palette", label: "Mixed" },
	{ value: "facets", label: "Facets" },
];

const GRADIENT_SHAPES: { value: TPatternSettings["gradientShape"]; label: string }[] = [
	{ value: "linear", label: "Linear" },
	{ value: "radial", label: "Radial" },
	{ value: "conic", label: "Conic" },
	{ value: "spiral", label: "Spiral" },
];

const LINE_STYLES: { value: TPatternSettings["lineStyle"]; label: string }[] = [
	{ value: "solid", label: "Solid" },
	{ value: "dashed", label: "Dashed" },
	{ value: "dotted", label: "Dotted" },
];

/** What Size means for each kind. */
const SIZE_HINTS: Partial<Record<TPatternKind, string>> = {
	stripes: "How wide a stripe is.",
	waves: "How far apart a wave's bends are.",
	peaks: "How far apart the peaks are.",
	steps: "How wide a step is.",
	bubbles: "How large the bubbles are, around this.",
};

/** The most colours a pattern is made from. */
const MOST_COLORS = 6;

interface IPatternSettingsProps {
	settings: TPatternSettings;
	onChange: (settings: TPatternSettings) => void;
	/** Colours offered in the colour pickers. */
	swatches: string[];
	/** What its owner asks besides, under Shuffle and Randomize. */
	before?: ReactNode;
	/** And at the end. */
	after?: ReactNode;
}

/**
 * A pattern's settings as fields: the kinds as pictures to pick from, the throws, then what
 * the kind picked goes by. The dialog in the editor and the pattern page are both this.
 */
export const PatternSettings = ({
	settings,
	onChange: setSettings,
	swatches: palette,
	before,
	after,
}: IPatternSettingsProps) => {
	const kind = PATTERN_KINDS.find((one) => one.id === settings.kind) ?? PATTERN_KINDS[0];
	const uses = (setting: TPatternSetting) => kind.uses.includes(setting);
	const change = (patch: Partial<TPatternSettings>) => setSettings({ ...settings, ...patch });
	const isMesh = kind.family === "mesh";
	return (
		<>
			<fieldset className={styles.kinds} aria-label="Pattern">
				{PATTERN_KINDS.map((one) => (
					<button
						key={one.id}
						type="button"
						className={styles.kind}
						aria-pressed={one.id === settings.kind}
						onClick={() => change({ kind: one.id })}
					>
						<KindPicture kind={one.id} settings={settings} />

						<span className={styles.name}>{one.name}</span>
					</button>
				))}
			</fieldset>

			<div className={styles.throws}>
				<Tooltip label="Another throw of the same settings">
					<Button size="sm" icon="dice" block onClick={() => change({ seed: settings.seed + 1 })}>
						Shuffle
					</Button>
				</Tooltip>

				<Tooltip label="A whole new pattern: its kind, its colors and every setting">
					<Button
						size="sm"
						icon="wand"
						block
						onClick={() => setSettings(randomPattern(Math.floor(Math.random() * 1e9)))}
					>
						Randomize
					</Button>
				</Tooltip>

				<IconButton
					icon="reset"
					label="Reset to the starting settings"
					size="sm"
					onClick={() => setSettings(DEFAULT_PATTERN)}
				/>
			</div>

			{before}

			{uses("size") && (
				<SliderField
					label="Size"
					hint={SIZE_HINTS[settings.kind] ?? "How large a cell is."}
					value={settings.size}
					min={6}
					max={300}
					step={1}
					suffix="px"
					onChange={(size) => change({ size })}
				/>
			)}

			{uses("count") && (
				<SliderField
					label={kind.countName ?? "Count"}
					value={settings.count}
					min={settings.kind === "rays" ? 3 : 1}
					max={settings.kind === "bubbles" ? 300 : settings.kind === "rays" ? 72 : 16}
					step={1}
					onChange={(count) => change({ count })}
				/>
			)}

			{uses("stray") && (
				<SliderField
					label="Irregular"
					hint="How far from even it strays: 0% is a strict grid."
					value={Math.round(settings.stray * 100)}
					min={0}
					max={100}
					step={1}
					suffix="%"
					onChange={(value) => change({ stray: value / 100 })}
				/>
			)}

			{uses("height") && (
				<SliderField
					label="Height"
					hint="How much each layer rises and falls."
					value={Math.round(settings.height * 100)}
					min={0}
					max={100}
					step={1}
					suffix="%"
					onChange={(value) => change({ height: value / 100 })}
				/>
			)}

			{uses("coloring") && (
				<SegmentedField
					label="Coloring"
					hint="Gradient lays the colors across the cells. Mixed deals each cell one of them. Facets shades the first color by a light, which a shape can be."
					value={settings.coloring}
					options={COLORINGS}
					onChange={(coloring) => change({ coloring })}
				/>
			)}

			{isMesh && (
				<SelectField
					label="Gradient"
					hint="How the colors are laid across the cells: along the angle, out from the middle, round the middle, or round and outward at once."
					value={settings.gradientShape}
					options={GRADIENT_SHAPES}
					disabled={settings.coloring !== "gradient"}
					onChange={(gradientShape) => change({ gradientShape })}
				/>
			)}

			{(uses("angle") || (isMesh && settings.coloring === "gradient")) && (
				<SliderField
					label="Angle"
					hint="Which way the colors run, and the stripes with them."
					value={settings.angle}
					min={-180}
					max={180}
					step={1}
					suffix="°"
					onChange={(angle) => change({ angle })}
				/>
			)}

			{isMesh && (
				<SwitchField
					label="Cell lines"
					hint="Draws the lines between the cells."
					checked={settings.hasLines}
					onChange={(hasLines) => change({ hasLines })}
				/>
			)}

			{isMesh && (
				<SliderField
					label="Line width"
					value={settings.lineWidth}
					min={0.5}
					max={12}
					step={0.5}
					suffix="px"
					disabled={!settings.hasLines}
					onChange={(lineWidth) => change({ lineWidth })}
				/>
			)}

			{isMesh && (
				<SegmentedField
					label="Line style"
					value={settings.lineStyle}
					options={LINE_STYLES}
					disabled={!settings.hasLines}
					onChange={(lineStyle) => change({ lineStyle })}
				/>
			)}

			{isMesh && (
				<ColorField
					label="Line color"
					hint="A darker shade of the first color until one is chosen here."
					value={patternLineColor(settings)}
					swatches={palette}
					disabled={!settings.hasLines}
					onChange={(lineColor) => change({ lineColor })}
				/>
			)}

			<Field label="Color set" hint="Swaps all the colors for a set that goes together.">
				<div className={styles.sets}>
					{PATTERN_COLOR_SETS.map((set) => (
						<Tooltip key={set.name} label={set.name}>
							<button
								type="button"
								className={styles.set}
								aria-label={set.name}
								aria-pressed={set.colors.join() === settings.colors.join()}
								onClick={() => change({ colors: set.colors })}
							>
								{set.colors.map((color) => (
									<span key={color} style={{ background: color }} />
								))}
							</button>
						</Tooltip>
					))}

					<Tooltip label="Random colors">
						<button
							type="button"
							className={`${styles.set} ${styles.dice}`}
							aria-label="Random colors"
							onClick={() => change({ colors: randomColors(Math.floor(Math.random() * 1e9)) })}
						>
							<Icon name="dice" size={12} />
						</button>
					</Tooltip>
				</div>
			</Field>

			{settings.colors.map((color, index) => (
				<ColorField
					// biome-ignore lint/suspicious/noArrayIndexKey: the colours are a list by place, with nothing else to tell two apart
					key={index}
					label={`Color ${index + 1}`}
					value={color}
					swatches={palette}
					action={
						<IconButton
							icon="trash"
							label={`Remove color ${index + 1}`}
							size="sm"
							disabled={settings.colors.length <= 1}
							onClick={() =>
								change({ colors: settings.colors.filter((_, other) => other !== index) })
							}
						/>
					}
					onChange={(next) =>
						change({ colors: settings.colors.map((old, other) => (other === index ? next : old)) })
					}
				/>
			))}

			<Field label="">
				<Button
					size="sm"
					icon="plus"
					disabled={settings.colors.length >= MOST_COLORS}
					onClick={() =>
						change({ colors: [...settings.colors, settings.colors.at(-1) ?? "#ffffff"] })
					}
				>
					Add color
				</Button>
			</Field>

			<SliderField
				label="Margin"
				hint="How far inside what it fills the pattern stops."
				value={settings.margin}
				min={0}
				max={200}
				step={1}
				suffix="px"
				onChange={(margin) => change({ margin })}
			/>

			{after}
		</>
	);
};
