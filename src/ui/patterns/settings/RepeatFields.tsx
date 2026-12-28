import { variantOf } from "#/doc/patterns/kinds/kinds";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { isRepeating, repeatFitOf, whyNoRepeat } from "#/doc/patterns/shared/repeats";
import { offLine } from "#/doc/patterns/shared/wrap";
import { round, type TVec } from "#/lib/math";
import { Field, OwnedFields, SegmentedField, SwitchField } from "#/ui/kit";

import styles from "./RepeatFields.module.css";

const LAYOUTS: { value: TPatternSettings["repeatLayout"]; label: string; about: string }[] = [
	{ value: "straight", label: "Straight", about: "Copies side by side and right under each other" },
	{
		value: "halfDrop",
		label: "Half-drop",
		about: "Each column half a tile down from the last, as wallpaper hangs",
	},
	{
		value: "brick",
		label: "Brick",
		about: "Each row half a tile along from the last, as bricks lie",
	},
];

const pxOf = ([across, down]: TVec) => {
	const [wide, tall] = [round(across, 1), round(down, 1)];

	return wide === tall ? `${wide} px` : `${wide} × ${tall} px`;
};

/** The size and angle a tile's cells come out at, in words, where they aren't as asked. */
const drawnAt = (settings: TPatternSettings, tile: { width: number; height: number }) => {
	const fit = repeatFitOf({
		...settings,
		variant: variantOf(settings),
		box: { minX: 0, minY: 0, maxX: tile.width, maxY: tile.height },
	});
	const isResized = fit?.size?.some((side) => Math.abs(side - settings.size) >= 0.05);
	const isTurned = fit?.angle !== undefined && offLine(settings.angle, fit.angle) >= 0.5;

	return [
		...(fit?.size && isResized ? [pxOf(fit.size)] : []),
		...(fit?.count && fit.count !== Math.round(settings.count) ? [`count ${fit.count}`] : []),
		...(fit?.angle !== undefined && isTurned ? [`${round(fit.angle, 1)}°`] : []),
	].join(", ");
};

interface IRepeatFieldsProps {
	settings: TPatternSettings;
	/** How large the pattern is, which is how large its tile is, where that's known. */
	tile?: { width: number; height: number };
	onChange: (patch: Partial<TPatternSettings>) => void;
}

/**
 * Whether a pattern is a tile that repeats, how its copies are laid, and the size and angle its
 * cells come out at, since a whole number of them has to go into the tile. A kind that can't be
 * one has none of this; a style that can't, in a kind that can, has it greyed.
 */
export const RepeatFields = ({ settings, tile, onChange }: IRepeatFieldsProps) => {
	if (whyNoRepeat({ kind: settings.kind })) {
		return null;
	}

	const whyNot = whyNoRepeat({ kind: settings.kind, variant: variantOf(settings) });
	const isOn = isRepeating({ ...settings, variant: variantOf(settings) });
	const drawn = isOn && tile ? drawnAt(settings, tile) : "";

	return (
		<OwnedFields
			name="Repeats"
			keywords="layout straight half-drop brick drawn at"
			owner={
				<SwitchField
					label="Repeats"
					hint={
						whyNot ??
						"Makes it a tile whose edges meet, so copies side by side join without a seam: for fabric, wallpaper and web backgrounds."
					}
					checked={isOn}
					disabled={!!whyNot}
					onChange={(repeats) => onChange({ repeats })}
				/>
			}
		>
			{isOn && (
				<SegmentedField
					label="Layout"
					hint="How copies of the tile are laid: in a straight grid, or each column or row half a tile on from the last, which hides the grid."
					value={settings.repeatLayout}
					options={LAYOUTS}
					keepsLabelsWhole
					onChange={(repeatLayout) => onChange({ repeatLayout })}
				/>
			)}

			{drawn && (
				<Field
					label="Drawn at"
					hint="A whole number of cells goes into a tile, at an angle that meets itself, so they come out at the nearest that fits."
				>
					<span className={styles.drawn}>{drawn}</span>
				</Field>
			)}
		</OwnedFields>
	);
};
