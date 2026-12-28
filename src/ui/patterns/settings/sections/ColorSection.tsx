import { colorSetPatch, colorSetsFor } from "#/doc/patterns/colors";
import { type IColorSet, type TPatternColoring } from "#/doc/patterns/kinds/kindTypes";
import { whySharesDontApply } from "#/doc/patterns/settings/whyGreyed";
import { sharesOf } from "#/doc/patterns/shared/parts";
import { whyNoRoundGradient } from "#/doc/patterns/shared/repeats";
import { withStripeColors } from "#/doc/patterns/weave/weaveStripes";
import type { TPatternSettings } from "#/editor/commands/patterns";
import { Button, ColorField, Field, IconButton, OwnedFields, SelectField } from "#/ui/kit";

import { ColorShares } from "../ColorShares";
import { PatternColorSets } from "../PatternColorSets";
import { HeldNote } from "../PatternHolds";
import { movedIn, RowGrip } from "../RowGrip";
import { ColorStrip, Group, Searchable } from "../SettingsGroup";
import { useSettingsPanel } from "../settingsPanel";
import { MOST_COLORS, sharesFor } from "../sharedWords";

import { AngleField, CenterField } from "./LayoutFields";

import styles from "../PatternSettings.module.css";

const COLORINGS: { value: TPatternColoring; label: string }[] = [
	{ value: "gradient", label: "Gradient" },
	{ value: "palette", label: "Mixed" },
	{ value: "tiled", label: "Tiled" },
	{ value: "facets", label: "Facets" },
];

const GRADIENT_SHAPES: { value: TPatternSettings["gradientShape"]; label: string }[] = [
	{ value: "linear", label: "Linear" },
	{ value: "radial", label: "Radial" },
	{ value: "conic", label: "Conic" },
	{ value: "spiral", label: "Spiral" },
];

/** The settings with a color carried to another place, its share and a weave's stripes along with it. */
const withColorMoved = (settings: TPatternSettings, from: number, to: number) => ({
	colors: movedIn(settings.colors, from, to),
	colorShares: sharesFor(settings.colorShares, settings.colors.length, (list) =>
		movedIn(list, from, to),
	),
	weave: withStripeColors(settings.weave, (number) =>
		number > settings.colors.length
			? number
			: movedIn([...settings.colors.keys()], from, to).indexOf(number - 1) + 1,
	),
});

/** The settings with a color taken out, its share too, a weave's stripes in it going to the next. */
const withColorRemoved = (settings: TPatternSettings, index: number) => ({
	colors: settings.colors.filter((_, other) => other !== index),
	colorShares: sharesFor(settings.colorShares, settings.colors.length, (list) =>
		list.filter((_, other) => other !== index),
	),
	weave: withStripeColors(settings.weave, (number) =>
		number > index + 1 || (number === index + 1 && number === settings.colors.length)
			? Math.max(number - 1, 1)
			: number,
	),
});

/** How the colors are dealt to the cells, and a gradient's own settings under it. */
const ColoringFields = () => {
	const { settings, kind, isAll, uses, change } = useSettingsPanel();
	const isMesh = kind.family === "mesh";

	return (
		<OwnedFields
			name="Coloring"
			owner={
				<SelectField
					label="Coloring"
					hint="Gradient lays the colors across the cells. Mixed deals each cell one of them. Tiled colors each cell by its place in the tiling, so no neighbours are alike. Facets shades the first color by a light, which a shape can be."
					value={settings.coloring}
					options={COLORINGS}
					onChange={(coloring) => change({ coloring })}
				/>
			}
		>
			{isAll && isMesh && (
				<SelectField
					label="Gradient"
					hint={
						whyNoRoundGradient(settings) ??
						"How the colors are laid across the cells: along the angle, out from the middle, round the middle, or round and outward at once."
					}
					value={settings.gradientShape}
					options={GRADIENT_SHAPES.map((one) => ({
						...one,
						disabled: !!whyNoRoundGradient({ ...settings, gradientShape: one.value }),
					}))}
					disabled={settings.coloring !== "gradient"}
					onChange={(gradientShape) => change({ gradientShape })}
				/>
			)}

			{isAll && isMesh && !uses("angle") && settings.coloring === "gradient" && <AngleField />}

			{isAll &&
				isMesh &&
				!uses("center") &&
				settings.coloring === "gradient" &&
				settings.gradientShape !== "linear" && <CenterField />}
		</OwnedFields>
	);
};

interface IColorSectionProps {
	/** Shows every setting, where the colors have rows of their own. */
	onShowAll: () => void;
}

/** Colors no set has, named under Simple, where no chip is pressed and they have no rows. */
const OwnColors = ({ onShowAll }: IColorSectionProps) => {
	const { settings } = useSettingsPanel();

	return (
		<div className={styles.ownColors}>
			<span className={styles.ownSwatches}>
				{settings.colors.map((color, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: two of the colours can be alike
					<span key={index} style={{ background: color }} />
				))}
			</span>

			<span className={styles.ownName}>Your colors</span>

			<Button size="sm" variant="ghost" onClick={onShowAll}>
				Edit
			</Button>
		</div>
	);
};

/** The sets of colors to pick from. */
const ColorSetField = ({ onShowAll }: IColorSectionProps) => {
	const { settings, base, kind, pictureSize, isAll, change } = useSettingsPanel();
	const isSetInUse = ({ colors }: IColorSet) => colors.join() === settings.colors.join();
	const isOwnColors = ![...(kind.colorSets ?? []), ...colorSetsFor(kind.id)].some(isSetInUse);

	return (
		<Searchable words="Color set">
			<div className={styles.setsColumn} data-tour="colors">
				<PatternColorSets
					settings={base}
					colors={settings.colors}
					pictureSize={pictureSize}
					onPick={(colors, set) => change(colorSetPatch(settings, set ?? { colors }))}
				/>

				{!isAll && isOwnColors && <OwnColors onShowAll={onShowAll} />}
			</div>
		</Searchable>
	);
};

/** Each color in a row of its own, to change, move and remove, and how much of the pattern each takes. */
const ColorRows = () => {
	const { settings, kind, swatches, change } = useSettingsPanel();
	const isMesh = kind.family === "mesh";

	return (
		<>
			{settings.colors.map((color, index) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: the colours are a list by place, with nothing else to tell two apart
				<div key={index} className={styles.colorRow} data-grip-row>
					<ColorField
						label={`Color ${index + 1}`}
						hint={
							index === 0
								? "The background, behind everything but a tiling's cells. The rest are used in order."
								: undefined
						}
						value={color}
						swatches={swatches}
						action={
							<>
								<RowGrip
									index={index}
									count={settings.colors.length}
									itemName="color"
									onMove={(from, to) => change(withColorMoved(settings, from, to))}
								/>

								<IconButton
									icon="trash"
									label={`Remove color ${index + 1}`}
									size="sm"
									disabled={settings.colors.length <= 1}
									onClick={() => change(withColorRemoved(settings, index))}
								/>
							</>
						}
						onChange={(next) =>
							change({
								colors: settings.colors.map((old, other) => (other === index ? next : old)),
							})
						}
					/>
				</div>
			))}

			<Field label="">
				<Button
					size="sm"
					icon="plus"
					disabled={settings.colors.length >= (kind.mostColors ?? MOST_COLORS)}
					onClick={() =>
						change({ colors: [...settings.colors, settings.colors.at(-1) ?? "#ffffff"] })
					}
				>
					Add color
				</Button>
			</Field>

			{isMesh && (
				<ColorShares
					colors={settings.colors}
					shares={sharesOf(settings)}
					isEven={settings.colorShares.every((one) => one === settings.colorShares[0])}
					whyNot={whySharesDontApply(settings)}
					// Kept so they average 1, which is what a colour added later takes.
					onChange={(next) =>
						change({
							colorShares: next.map((one) => Math.round(one * next.length * 1000) / 1000),
						})
					}
					onEven={() => change({ colorShares: [] })}
				/>
			)}
		</>
	);
};

/** The colors a pattern is made of and how they're laid. */
export const ColorSection = ({ onShowAll }: IColorSectionProps) => {
	const { settings, kind, isAll, shows, uses } = useSettingsPanel();

	return (
		<Group
			title="Colors"
			isFolding={isAll}
			isOpenAtFirst
			summary={<ColorStrip colors={settings.colors} />}
			keywords="colour colours palette gradient shading"
		>
			<HeldNote of="colors" />

			{shows("coloring") && <ColoringFields />}

			{isAll && uses("angle") && !kind.leavesOutUnused && <AngleField />}

			<ColorSetField onShowAll={onShowAll} />

			{isAll && <ColorRows />}
		</Group>
	);
};
