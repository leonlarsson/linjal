import { formNameOf, type TEngravingForm } from "#/doc/patterns/engraving/engravingLook";
import {
	ENGRAVING_LIGHT_SETTINGS,
	FOLD_SETTINGS,
	FORM_SETTINGS,
	foldListOf,
	HATCH_SETTINGS,
	hatchListOf,
} from "#/doc/patterns/engraving/engravingSettings";

import { PlacedRows } from "../Placing";
import { inPercent } from "../sharedWords";

import { LineSample } from "./OneLineLists";
import type { TUnplacedProps } from "./placedLists";
import type { IOrbsProps } from "./RidgelineLists";

/** What each thing in an Engraving looks like, small. */
const FORM_PATHS: Record<TEngravingForm["kind"], string> = {
	ball: "M20 8A6 6 0 1 1 8 8A6 6 0 1 1 20 8M9.6 5.6Q14 7.6 18.4 5.6M8 8.4Q14 11 20 8.4M9.4 11.4Q14 13.4 18.6 11.4",
	ring: "M20.5 8A6.5 6.5 0 1 1 7.5 8A6.5 6.5 0 1 1 20.5 8M17 8A3 3 0 1 1 11 8A3 3 0 1 1 17 8",
	shell:
		"M20.5 13H12A5 5 0 1 1 16.8 7.6A3 3 0 1 1 12 6.6A1.4 1.4 0 0 1 14 8M20.5 13C21.6 7 18.6 2.2 13.6 1.8",
	knot: "M10 13C5 11 8 4 13 6S19 14 22 9S16 1 12 4S8 12 12 13S21 12 20 7",
	cloud: "M8 13A3.2 3.2 0 0 1 8 6.6A4 4 0 0 1 15 4.4A3.4 3.4 0 0 1 20.4 7.4A2.9 2.9 0 0 1 20 13Z",
};

/** The things in an Engraving, as a list, and the settings of the one picked. */
export const EngravingForms = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, engraving } = settings;

	return (
		<PlacedRows
			{...rest}
			items={engraving.forms}
			path="engraving.forms"
			itemSettings={FORM_SETTINGS}
			hint="Puts one more in the picture, lit and shaded with the rest. The larger a thing is, the nearer it stands."
			nameOf={formNameOf}
			textOf={({ size }) => `${inPercent(size)}% large`}
			sampleOf={({ kind }) => <LineSample path={FORM_PATHS[kind]} colors={colors} />}
			whole={settings}
			onItemsChange={(forms) => rest.onChange({ engraving: { ...engraving, forms } })}
		/>
	);
};

/** The lights on an Engraving, as a list, and the settings of the one picked. */
export const EngravingLights = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, engraving } = settings;

	return (
		<PlacedRows
			{...rest}
			items={engraving.lights}
			path="engraving.lights"
			itemSettings={ENGRAVING_LIGHT_SETTINGS}
			hint="Lights everything from one more side. In a sky it's one more sun."
			nameOf={() => "Light"}
			textOf={({ strength, height }) =>
				[strength !== 1 && `${inPercent(strength)}% bright`, `${inPercent(height)}% high`]
					.filter(Boolean)
					.join(", ")
			}
			sampleOf={() => (
				<LineSample
					path="M17 8A3 3 0 1 1 11 8A3 3 0 1 1 17 8M14 1V3M14 13V15M7 8H9M19 8H21M9 3L10.4 4.4M17.6 11.6L19 13M9 13L10.4 11.6M17.6 4.4L19 3"
					colors={colors}
				/>
			)}
			whole={settings}
			onItemsChange={(lights) => rest.onChange({ engraving: { ...engraving, lights } })}
		/>
	);
};

/** A few lines at an angle, across a sample's middle. */
const hatchPath = (angle: number, spacing: number) => {
	const [c, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
	const apart = 2 + spacing;

	return [-2, -1, 0, 1, 2]
		.map((line) => {
			const [x, y] = [14 - s * line * apart, 8 + c * line * apart];

			return `M${x - c * 7} ${y - s * 7}L${x + c * 7} ${y + s * 7}`;
		})
		.join("");
};

/** An Engraving's layings of lines, as a list, and the settings of the one picked. */
export const Hatches = ({ settings, ...rest }: TUnplacedProps) => {
	const { colors, engraving } = settings;

	return (
		<PlacedRows
			{...rest}
			list={hatchListOf(settings)}
			items={engraving.hatches}
			path="engraving.hatches"
			itemSettings={HATCH_SETTINGS}
			hint="Lays one more set of lines across the others, where it's dark enough. The first carries the form."
			nameOf={() => "Hatching"}
			textOf={({ angle, startsAt }) => `${angle}°, from ${inPercent(startsAt)}% dark`}
			sampleOf={({ angle, spacing }) => (
				<LineSample path={hatchPath(angle, spacing)} colors={colors} />
			)}
			whole={settings}
			onItemsChange={(hatches) => rest.onChange({ engraving: { ...engraving, hatches } })}
		/>
	);
};

/** The folds in an Engraving's cloth or the waves on its sea, as a list, and the settings of the one picked. */
export const Folds = ({ settings, ...rest }: TUnplacedProps) => {
	const { colors, engraving } = settings;
	const list = foldListOf(settings);

	return (
		<PlacedRows
			{...rest}
			list={list}
			items={engraving.folds}
			path="engraving.folds"
			itemSettings={FOLD_SETTINGS}
			hint="Runs more of another size through those there are."
			nameOf={() => list.name}
			textOf={({ size, depth }) => `${inPercent(size)}% wide, ${inPercent(depth)}% deep`}
			sampleOf={() => (
				<LineSample
					path="M0 6C4 1 6 1 9.3 6S15 11 18.6 6S25 1 28 6M0 11C4 6 6 6 9.3 11S15 16 18.6 11S25 6 28 11"
					colors={colors}
				/>
			)}
			onItemsChange={(folds) => rest.onChange({ engraving: { ...engraving, folds } })}
		/>
	);
};
