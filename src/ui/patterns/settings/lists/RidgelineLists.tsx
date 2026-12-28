import { useId } from "react";

import { landformNameOf, type TLandform } from "#/doc/patterns/ridgelines/landforms";
import {
	LINE_WAVE_SETTINGS,
	landformSettingsOf,
	ORB_SETTINGS,
	RIM_SETTINGS,
	rimListOf,
	type TOrb,
} from "#/doc/patterns/ridgelines/ridgelineSettings";
import { oneColor } from "#/doc/patterns/sashiko/sashikoSettings";
import { pickedIn } from "#/doc/patterns/settings/itemLists";
import { markColorsOf, rampOf } from "#/doc/patterns/shared/parts";
import { type TPatternSettings } from "#/editor/commands/patterns";
import { OwnedFields } from "#/ui/kit";

import { ItemFields, PickList, PickRow, withItem } from "../PickList";
import { type IPlacedListProps, PlacedRows, PlacingButtons, usePickedPlace } from "../Placing";
import { movedIn, RowGrip } from "../RowGrip";
import { inPercent } from "../sharedWords";

import { LineSample } from "./OneLineLists";

import styles from "../PatternSettings.module.css";

/** What each way of drawing an orb is called, as its Style field says it. */
const ORB_STYLE_NAMES = Object.fromEntries(
	ORB_SETTINGS.flatMap((one) =>
		one.type === "choice" ? one.options.map(({ value, label }) => [value, label]) : [],
	),
);

/** How an orb looks, small: its style and color, on the pattern's ground. */
const OrbSample = ({ orb, colors }: { orb: TOrb; colors: string[] }) => {
	const id = useId();
	const color = rampOf(markColorsOf(colors), orb.tone);
	const radius = 3 + Math.min(orb.size, 0.8) * 5;
	const isFilled = orb.style === "full" || orb.style === "fading";
	const turn = `rotate(${orb.angle} 14 8)`;

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<defs>
					<linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
						<stop offset="0.1" stopColor={color} />

						<stop offset="1" stopColor={color} stopOpacity="0" />
					</linearGradient>

					<clipPath id={`${id}-round`}>
						<circle cx="14" cy="8" r={radius} />
					</clipPath>
				</defs>

				{orb.style === "lines" ? (
					<path
						d="M0 2h28M0 4h28M0 6h28M0 8h28M0 10h28M0 12h28M0 14h28"
						clipPath={`url(#${id}-round)`}
						stroke={color}
						transform={turn}
					/>
				) : (
					<circle
						cx="14"
						cy="8"
						r={radius}
						transform={turn}
						fill={orb.style === "fading" ? `url(#${id}-fade)` : isFilled ? color : "none"}
						stroke={isFilled ? "none" : color}
					/>
				)}
			</svg>
		</span>
	);
};

export interface IOrbsProps extends IPlacedListProps {
	/** No orb's settings show until one is picked, which keeps the list short. */
	isFolded?: boolean;
}

/** The suns, moons and planets behind a land, the nearest first, and the settings of the one picked. */
export const Orbs = ({ settings, list, places, isFolded, keyOf, onChange }: IOrbsProps) => {
	const { colors, ridgelines } = settings;
	const { orbs } = ridgelines;
	const { pickedId, setPickedId } = usePickedPlace(places);
	const last = pickedIn(orbs, pickedId);
	const picked = isFolded && !places?.isOn && last?.id !== pickedId ? undefined : last;
	const change = (next: TOrb[]) => onChange({ ridgelines: { ...ridgelines, orbs: next } });
	const nearestFirst = orbs.map((orb, place) => ({
		orb,
		name: `${list.name} ${place + 1}`,
		place,
	}));
	nearestFirst.reverse();
	/** Which end of the list it is, said on both, since its order is what's in front of what. */
	const endOf = (place: number) =>
		orbs.length < 2 || (place > 0 && place < orbs.length - 1)
			? ""
			: ` · ${place === 0 ? "farthest" : "nearest"}`;
	const whyOff = (path: string) =>
		path === "tone"
			? oneColor(settings)
			: path === "separation" && picked === orbs[0]
				? orbs.length > 1
					? "It's the farthest, so there's nothing behind it. Drag it up the list to bring it nearer."
					: "There's nothing behind it to stand out from."
				: null;

	return (
		<PickList
			keywords={orbs.length === 0 ? ORB_SETTINGS.map((one) => one.name).join(" ") : ""}
			holdsStill={places?.isOn}
			add={
				<PlacingButtons
					list={list}
					hint="Puts one more in the sky, where there's room for it: a sun, a moon or a planet. Each stands in front of those under it in the list."
					places={places}
					onAdd={() => {
						const { patch, id } = list.withAdded();
						onChange(patch);
						setPickedId(id);
					}}
				/>
			}
		>
			{nearestFirst.map(({ orb, name, place }, index) => (
				<div key={orb.id} data-grip-row>
					<OwnedFields
						name={name}
						owner={
							<PickRow
								name={name}
								sample={<OrbSample orb={orb} colors={colors} />}
								text={`${place + 1}: ${ORB_STYLE_NAMES[orb.style]} · ${inPercent(orb.size)}% wide${endOf(place)}`}
								isPicked={orb === picked}
								grip={
									orbs.length > 1 && (
										<RowGrip
											index={index}
											count={orbs.length}
											itemName={list.name.toLowerCase()}
											itemNumber={place + 1}
											onMove={(from, to) =>
												change(movedIn(orbs, orbs.length - 1 - from, orbs.length - 1 - to))
											}
										/>
									)
								}
								onPick={() => setPickedId(orb.id)}
								onRemove={() => onChange(list.without(orb.id))}
							/>
						}
					>
						{orb === picked && (
							<ItemFields
								name={name.toLowerCase()}
								path="ridgelines.orbs"
								item={picked}
								settings={ORB_SETTINGS.filter((one) => !isFolded || !one.isUnderAll)}
								whyOff={whyOff}
								keyOf={keyOf}
								onChange={(next) => change(withItem(orbs, { ...next, isPlaced: true }))}
							/>
						)}
					</OwnedFields>
				</div>
			))}
		</PickList>
	);
};

/** How a peak or valley looks from the side, small: its height and width, on the pattern's ground. */
const LandformSample = ({ form, colors }: { form: TLandform; colors: string[] }) => {
	const color = rampOf(markColorsOf(colors), 1);
	const half = 4 + Math.min(form.width, 1) * 9;
	const level = form.height < 0 ? 4 : 13;
	const tip = level - Math.sign(form.height) * (2 + Math.abs(form.height) * 9);
	const isCrater = form.shape === "crater" && form.height >= 0;
	const [left, right] = [14 - half, 14 + half];
	const path = isCrater
		? `M0 ${level}H${left}L${14 - half * 0.45} ${tip}Q14 ${level + 2} ${14 + half * 0.45} ${tip}L${right} ${level}H28`
		: `M0 ${level}H${left}C${14 - half * 0.4} ${level} ${14 - half * 0.3} ${tip} 14 ${tip}S${14 + half * 0.4} ${level} ${right} ${level}H28`;

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<path d={path} fill="none" stroke={color} strokeLinejoin="round" />
			</svg>
		</span>
	);
};

/** The peaks and valleys on a land, as a list, and the settings of the one picked. */
export const Landforms = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, ridgelines } = settings;

	return (
		<PlacedRows
			{...rest}
			items={ridgelines.landforms}
			path="ridgelines.landforms"
			itemSettings={landformSettingsOf(settings)}
			hint="Puts one more on the land, where there's room for it. Its height goes from a deep valley, below 0%, to a high peak."
			nameOf={landformNameOf}
			textOf={({ height }) => `${inPercent(Math.abs(height))}% ${height < 0 ? "deep" : "high"}`}
			sampleOf={(form) => <LandformSample form={form} colors={colors} />}
			onItemsChange={(landforms) => rest.onChange({ ridgelines: { ...ridgelines, landforms } })}
		/>
	);
};

/** A wave of a land's lines, small: the lower and shorter it is, the more so its crests. */
const waveSampleOf = ({ height, length }: TPatternSettings["ridgelines"]["waves"][number]) => {
	const tall = 1.5 + Math.min(height, 1) * 8;
	const half = Math.min(Math.max(length * 14, 3), 28) / 2;
	const turns = Math.ceil(28 / half) + 1;

	return `M0 ${8 + tall / 2}${Array.from({ length: turns }, (_, i) => `s${half * 0.63} ${i % 2 === 0 ? -tall : tall} ${half} ${i % 2 === 0 ? -tall : tall}`).join("")}`;
};

/** The waves a land's lines run in, as a list, and the settings of the one picked. */
export const LineWaves = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, ridgelines } = settings;

	return (
		<PlacedRows
			{...rest}
			items={ridgelines.waves}
			path="ridgelines.waves"
			itemSettings={LINE_WAVE_SETTINGS}
			whole={settings}
			hint="Another wave on top of the others: a finer and quicker one. Drag it on the picture to give it a place of its own."
			nameOf={() => "Wave"}
			textOf={({ height, length }) => `${inPercent(height)}% high, ${inPercent(length)}% long`}
			sampleOf={(wave) => <LineSample path={waveSampleOf(wave)} colors={colors} />}
			onItemsChange={(waves) => rest.onChange({ ridgelines: { ...ridgelines, waves } })}
		/>
	);
};

/** A rim round a land, small: flat, or with a front. */
const RIM_PATHS = {
	flat: "M9 3H19L24 13H4Z",
	slab: "M9 2H19L24 9H4ZM4 9L5 14H23L24 9",
};

/** The rims round a land, as a list, and the settings of the one picked. */
export const Rims = ({
	settings,
	...rest
}: Pick<IOrbsProps, "settings" | "keyOf" | "onChange">) => {
	const { colors, ridgelines } = settings;

	return (
		<PlacedRows
			{...rest}
			list={rimListOf(settings)}
			items={ridgelines.rims}
			path="ridgelines.rims"
			itemSettings={RIM_SETTINGS}
			hint="A line round the whole land, as round a slab cut out of it. Turn up its Front to see how thick the slab is."
			nameOf={() => "Rim"}
			textOf={({ width, drop }) => `${width} wide${drop > 0 ? ", with a front" : ""}`}
			sampleOf={({ drop }) => (
				<LineSample path={RIM_PATHS[drop > 0 ? "slab" : "flat"]} colors={colors} />
			)}
			onItemsChange={(rims) => rest.onChange({ ridgelines: { ...ridgelines, rims } })}
		/>
	);
};
