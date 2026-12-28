import { CITY_PLACE_NAMES } from "#/doc/patterns/city/cityPlaces";
import {
	CITY_PLACE_SETTINGS,
	CITY_THING_SETTINGS,
	cityListOf,
} from "#/doc/patterns/city/citySettings";
import {
	CITY_LISTS,
	cityThingNameOf,
	type ICityItem,
	type TCityClouds,
	type TCityColorSet,
	type TCityList,
} from "#/doc/patterns/city/cityThings";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { TOwnSetting } from "#/doc/patterns/settings/kinds";
import { percentOf } from "#/lib/words";
import { Button, ColorField, Field, SelectField } from "#/ui/kit";

import { PlacedRows } from "../Placing";
import { MOST_COLORS, shareText } from "../sharedWords";

import type { IOrbsProps } from "./RidgelineLists";

import styles from "../PatternSettings.module.css";

type TCityPlace = TPatternSettings["city"]["places"][number];

/** What a place in a city is, small: rising houses, one tower, trees or water, in the city's colors. */
const CitySample = ({ place, colors }: { place: TCityPlace; colors: string[] }) => {
	const color = colors[place.kind === "center" || place.kind === "tower" ? colors.length - 1 : 1];
	const path = {
		center:
			place.height < 0
				? "M3 14V5H7V14ZM8 14V9H11V14ZM17 14V9H20V14ZM21 14V5H25V14Z"
				: "M4 14V10H7V14ZM8 14V6H11V14ZM12 14V2H16V14ZM17 14V6H20V14ZM21 14V10H24V14Z",
		tower: "M11 14V6L14 1L17 6V14Z",
		park: "M8 14V11A3 3 0 1 1 9 11V14ZM19 14V11A3 3 0 1 1 20 11V14ZM13 14V8A3.5 3.5 0 1 1 15 8V14Z",
		lake: "M14 3L26 9L14 15L2 9Z",
	}[place.kind];

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<path d={path} fill={color ?? "currentColor"} />
			</svg>
		</span>
	);
};

/** The centers, towers, parks and lakes of a city. */
export const CityPlaces = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, city } = settings;

	return (
		<PlacedRows
			{...rest}
			items={city.places}
			path="city.places"
			itemSettings={CITY_PLACE_SETTINGS}
			hint="Puts one more in the city, where there's room for it: a center it grows tall round, a tower, a park or a lake. The rest of the city stays as it is."
			nameOf={({ kind }) => CITY_PLACE_NAMES[kind]}
			sampleOf={(place) => <CitySample place={place} colors={colors} />}
			textOf={({ kind, height, reach }) =>
				kind === "park" || kind === "lake"
					? `${percentOf(reach)}% wide`
					: `${percentOf(Math.abs(height))}% ${height < 0 ? "low" : "tall"}`
			}
			onItemsChange={(places) => rest.onChange({ city: { ...city, places } })}
		/>
	);
};

/** What each sort of what a city has several of looks like, small. */
const CITY_THING_PATHS: Record<string, string> = {
	Round: "M8 14V11A3.5 3.5 0 1 1 9 11V14ZM19 14V11A3.5 3.5 0 1 1 20 11V14Z",
	Pointed: "M4 14L8.5 4L13 14ZM15 14L19.5 4L24 14Z",
	Tall: "M10 2A2 6 0 1 1 10 14A2 6 0 1 1 10 2ZM18 2A2 6 0 1 1 18 14A2 6 0 1 1 18 2Z",
	Cars: "M4 12V8.5H8L10.5 5H17L20 8.5H24V12Z",
	Buses: "M3 12V4H25V12Z",
	Boats: "M6 11H22L19 14H9ZM14 2V10H7Z",
	Windows: "M8 3H13V7H8ZM15 3H20V7H15ZM8 9H13V13H8ZM15 9H20V13H15Z",
	Lamps: "M13 14V6H15V14ZM14 6A3 2.5 0 1 1 14 1A3 2.5 0 1 1 14 6Z",
	Beacons: "M13 14V7H15V14ZM14 6A2 2 0 1 1 14 2A2 2 0 1 1 14 6Z",
	Clouds: "M7 13A3.5 3.5 0 0 1 7.5 6A5 5 0 0 1 17 5A4 4 0 0 1 21 13Z",
	Roofs: "M4 9L14 2L24 9Z",
	Walls: "M6 14V7H22V14Z",
	Buildings: "M6 14V8L14 2L22 8V14Z",
};

type TCityThing = ICityItem & { color?: string | null; colors?: string[] };

/** What one of them is colored with while it has no color of its own. */
const cityColorOf = (name: string, colors: string[]) => {
	const last = colors.at(-1) ?? colors[0];

	return name === "Beacons"
		? "#ff4436"
		: CITY_LISTS.trees.sorts.some(({ label }) => label === name)
			? (colors[1] ?? last)
			: last;
};

interface ICityThingsProps extends Pick<IOrbsProps, "settings" | "keyOf" | "onChange"> {
	list: TCityList;
	/** What adding one does, as the button's tooltip. */
	hint: string;
	textOf: (item: TCityThing) => string;
}

/** One of the lists of what a city has several sorts of, and the settings of the one picked. */
export const CityThings = ({ list, hint, textOf, settings, ...rest }: ICityThingsProps) => {
	const { colors, city } = settings;
	const items: TCityThing[] = city[list];
	const nameOf = (item: object) => cityThingNameOf(list, item);
	const places = city.places.flatMap((place, at) =>
		place.kind === "center" || place.kind === "tower"
			? [{ value: place.id, label: `${CITY_PLACE_NAMES[place.kind]} ${at + 1}` }]
			: [],
	);
	const everywhere = "";

	return (
		<PlacedRows
			{...rest}
			list={cityListOf(list, settings)}
			items={items}
			path={`city.${list}`}
			itemSettings={CITY_THING_SETTINGS[list] as unknown as TOwnSetting<TCityThing>[]}
			whole={settings}
			hint={hint}
			nameOf={nameOf}
			textOf={textOf}
			sampleOf={(item) => (
				<span className={styles.hotspotChip} style={{ background: colors[0] }}>
					<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
						<path
							d={CITY_THING_PATHS[nameOf(item)]}
							fill={item.color ?? item.colors?.[0] ?? cityColorOf(nameOf(item), colors)}
						/>
					</svg>
				</span>
			)}
			moreOf={(item, _name, change) =>
				item.colors ? (
					<>
						<SelectField
							label="Where"
							hint="All over the city, or only on the buildings round one of its centers, or one tower."
							value={(item as TCityColorSet).placeId ?? everywhere}
							options={[{ value: everywhere, label: "Everywhere" }, ...places]}
							onChange={(id) => change({ ...item, placeId: id || null } as TCityThing)}
						/>

						{item.colors.map((color, at) => (
							<ColorField
								// biome-ignore lint/suspicious/noArrayIndexKey: a color is known by its place
								key={at}
								label={`Color ${at + 1}`}
								hint="From its lowest buildings' color to its tallest's."
								value={color}
								swatches={colors}
								onChange={(next) =>
									change({
										...item,
										colors: item.colors?.map((old, other) => (other === at ? next : old)),
									})
								}
							/>
						))}

						<Field label="">
							<div className={styles.adds}>
								<Button
									size="sm"
									icon="plus"
									disabled={item.colors.length >= MOST_COLORS}
									disabledReason={`${MOST_COLORS} colors at most`}
									onClick={() =>
										change({
											...item,
											colors: [...(item.colors ?? []), item.colors?.at(-1) ?? "#ffffff"],
										})
									}
								>
									Add color
								</Button>

								<Button
									size="sm"
									icon="minus"
									disabled={item.colors.length < 2}
									disabledReason="It needs one color"
									onClick={() => change({ ...item, colors: item.colors?.slice(0, -1) })}
								>
									Remove color
								</Button>
							</div>
						</Field>
					</>
				) : (
					<ColorField
						label="Color"
						hint="Auto takes one from the pattern's colors. Pick one to have them all in it."
						value={item.color ?? cityColorOf(nameOf(item), colors)}
						isAuto={item.color === null}
						onAuto={() => change({ ...item, color: null })}
						swatches={colors}
						onChange={(color) => change({ ...item, color })}
					/>
				)
			}
			onItemsChange={(next) =>
				rest.onChange({ city: { ...city, [list]: next } } as Partial<TPatternSettings>)
			}
		/>
	);
};

/** The lists of what a city has several sorts of, each a group of its own in the panel. */
export const CITY_THINGS: {
	list: TCityList;
	keywords: string;
	hint: string;
	textOf: (item: TCityThing) => string;
}[] = [
	{
		list: "trees",
		keywords: "tree fir poplar forest wood autumn green park shape size color",
		hint: "One more sort of tree in its parks, squares and yards. Greenery says how many trees there are.",
		textOf: shareText("share"),
	},
	{
		list: "traffic",
		keywords: "car bus boat vehicle street road sail color",
		hint: "One more sort of what goes by: on its streets, or on its lakes.",
		textOf: shareText("amount"),
	},
	{
		list: "lights",
		keywords: "lit window lamp beacon night glow neon color",
		hint: "One more light, in a color of its own if you like: some windows warm and others blue.",
		textOf: shareText("amount"),
	},
	{
		list: "clouds",
		keywords: "cloud sky weather fog shadow size color",
		hint: "Clouds over the city, each with its shadow. Add another lot for some of another size.",
		textOf: (item) =>
			`${shareText("amount")(item)}, ${percentOf((item as unknown as TCityClouds).size)}% large`,
	},
	{
		list: "colorSets",
		keywords: "roof wall facade house building paint palette district quarter",
		hint: "Colors of their own for some of its roofs, walls or whole buildings, all over it or round one of its centers.",
		textOf: (item) => `${item.colors?.length === 1 ? "1 color" : `${item.colors?.length} colors`}`,
	},
];
