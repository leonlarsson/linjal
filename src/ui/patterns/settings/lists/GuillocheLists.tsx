import {
	bandNameOf,
	fieldNameOf,
	rosetteNameOf,
	type TBorder,
	type TField,
	type TRibbon,
	type TRosette,
} from "#/doc/patterns/guilloche/guillocheParts";
import {
	BORDER_SETTINGS,
	borderListOf,
	FIELD_SETTINGS,
	fieldListOf,
	RIBBON_SETTINGS,
	ROSETTE_SETTINGS,
	ribbonIdOf,
} from "#/doc/patterns/guilloche/guillocheSettings";

import { InkField, inkOfPart, partPathOf } from "../GuillocheParts";
import { PlacedRows } from "../Placing";
import { inPercent } from "../sharedWords";

import { LineSample } from "./OneLineLists";
import { type IOrbsProps } from "./RidgelineLists";

type TGuillochePart = TRosette | TRibbon | TBorder | TField;

/** Which colors a part of a guilloche is drawn in. */
const inksOfPart =
	(colors: string[]) =>
	<T extends TGuillochePart>(part: T, name: string, onChange: (part: T) => void) => (
		<InkField
			name={name}
			colors={colors}
			inks={part.inks}
			onChange={(inks) => onChange({ ...part, inks })}
		/>
	);

/** A guilloche's rosettes, as a list, and the settings of the one picked. */
export const Rosettes = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, guilloche } = settings;

	return (
		<PlacedRows
			{...rest}
			items={guilloche.rosettes}
			path="guilloche.rosettes"
			itemSettings={ROSETTE_SETTINGS}
			hint="Puts one more rosette where there's room for it, over those before it."
			nameOf={rosetteNameOf}
			textOf={({ petalCount, size }) => `${petalCount} petals, ${inPercent(size)}% wide`}
			sampleOf={(one) => (
				<LineSample path={partPathOf.rosette(one)} colors={colors} ink={inkOfPart(one, colors)} />
			)}
			whole={settings}
			moreOf={inksOfPart(colors)}
			onItemsChange={(rosettes) => rest.onChange({ guilloche: { ...guilloche, rosettes } })}
		/>
	);
};

/** A guilloche's ribbons, as a list, and the settings of the one picked: any of its places picks it. */
export const Ribbons = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, guilloche } = settings;

	return (
		<PlacedRows
			{...rest}
			items={guilloche.ribbons}
			path="guilloche.ribbons"
			itemSettings={RIBBON_SETTINGS}
			hint="Runs one more ribbon from side to side, behind the rosettes."
			idOf={ribbonIdOf}
			nameOf={bandNameOf}
			textOf={({ points, width }) => `${inPercent(width)}% wide, ${points.length} bends`}
			sampleOf={(one) => (
				<LineSample path={partPathOf.band(one)} colors={colors} ink={inkOfPart(one, colors)} />
			)}
			whole={settings}
			moreOf={inksOfPart(colors)}
			onItemsChange={(ribbons) => rest.onChange({ guilloche: { ...guilloche, ribbons } })}
		/>
	);
};

/** The borders round a guilloche, as a list, and the settings of the one picked. */
export const GuillocheBorders = ({ settings, ...rest }: Omit<IOrbsProps, "list" | "places">) => {
	const { colors, guilloche } = settings;

	return (
		<PlacedRows
			{...rest}
			list={borderListOf(settings)}
			items={guilloche.borders}
			path="guilloche.borders"
			itemSettings={BORDER_SETTINGS}
			hint="Puts one more border inside those there are."
			nameOf={bandNameOf}
			textOf={({ width, inset }) => `${inPercent(width)}% wide, ${inPercent(inset)}% in`}
			sampleOf={(one) => (
				<LineSample path={partPathOf.band(one)} colors={colors} ink={inkOfPart(one, colors)} />
			)}
			whole={settings}
			moreOf={inksOfPart(colors)}
			onItemsChange={(borders) => rest.onChange({ guilloche: { ...guilloche, borders } })}
		/>
	);
};

/** The fields behind a guilloche, as a list, and the settings of the one picked. */
export const GuillocheFields = ({ settings, ...rest }: Omit<IOrbsProps, "list" | "places">) => {
	const { colors, guilloche } = settings;

	return (
		<PlacedRows
			{...rest}
			list={fieldListOf(settings)}
			items={guilloche.fields}
			path="guilloche.fields"
			itemSettings={FIELD_SETTINGS}
			hint="Lays one more field of fine lines behind everything, across the last one."
			nameOf={fieldNameOf}
			textOf={({ angle, strength }) => `${Math.round(angle)}°, ${inPercent(strength)}% strong`}
			sampleOf={(one) => (
				<LineSample path={partPathOf.field(one)} colors={colors} ink={inkOfPart(one, colors)} />
			)}
			whole={settings}
			moreOf={inksOfPart(colors)}
			onItemsChange={(fields) => rest.onChange({ guilloche: { ...guilloche, fields } })}
		/>
	);
};
