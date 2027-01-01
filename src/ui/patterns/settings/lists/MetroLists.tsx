import { useState } from "react";

import {
	METRO_HUB_SETTINGS,
	METRO_LINE_SETTINGS,
	METRO_RIVER_SETTINGS,
	metroHubsAt,
	withMetroLine,
} from "#/doc/patterns/metro/metroPlaced";
import {
	MOST_METRO_LINES,
	type TMetroHub,
	type TMetroLine,
} from "#/doc/patterns/metro/metroSchema";
import { percentOf } from "#/lib/words";
import { Button, OwnedFields, SelectField, Tooltip } from "#/ui/kit";

import { BackToAuto } from "../BackToAuto";
import { ItemFields, PickList, PickRow, withItem } from "../PickList";
import { PlacedRows } from "../Placing";
import { MetroSample } from "../samples/MetroSample";
import { useSettingsPanel } from "../settingsPanel";
import { withEnd } from "../sharedWords";

import type { TUnplacedProps } from "./placedLists";
import type { IOrbsProps } from "./RidgelineLists";

/** Where the lines of a Metro meet, and the settings of the one picked. */
export const MetroHubs = ({ settings, picture, ...rest }: IOrbsProps) => {
	const { colors, metro } = settings;
	const withHubs = (hubs: TMetroHub[]) =>
		rest.onChange({ metro: { ...metro, dealsHubs: false, hubs } });

	return (
		<>
			<PlacedRows
				{...rest}
				// The style's own can't be keyframed: they're no settings until one is changed.
				keyOf={metro.dealsHubs ? () => null : rest.keyOf}
				items={metroHubsAt(settings, picture)}
				path="metro.hubs"
				itemSettings={METRO_HUB_SETTINGS}
				whole={settings}
				hint="Puts one more hub on the map, for lines to meet at."
				nameOf={() => "Hub"}
				textOf={({ x, y }) => `${percentOf(x)}%, ${percentOf(y)}%`}
				sampleOf={() => <MetroSample what="hub" colors={colors} />}
				onItemsChange={withHubs}
			/>

			{!metro.dealsHubs && (
				<BackToAuto
					hint="Drops these, and your own lines through them, and lets the style place hubs again."
					onClick={() =>
						rest.onChange({ metro: { ...metro, dealsHubs: true, hubs: [], lines: [] } })
					}
				/>
			)}
		</>
	);
};

/** The rivers under the lines of a Metro, and the settings of the one picked. */
export const MetroRivers = ({ settings, picture: _picture, ...rest }: IOrbsProps) => {
	const { colors, metro } = settings;

	return (
		<PlacedRows
			{...rest}
			items={metro.rivers}
			path="metro.rivers"
			itemSettings={METRO_RIVER_SETTINGS}
			hint="Puts a river under the lines."
			nameOf={() => "River"}
			textOf={({ width }) => `${percentOf(width)}% wide`}
			sampleOf={() => <MetroSample what="river" colors={colors} />}
			onItemsChange={(rivers) => rest.onChange({ metro: { ...metro, rivers } })}
		/>
	);
};

/** The lines someone made, each through the hubs it names, and the settings of the one picked. */
export const MetroLines = ({ settings, keyOf, onChange }: TUnplacedProps) => {
	const { metro, colors } = settings;
	const { lines } = metro;
	const { pictureSize } = useSettingsPanel();
	const hubs = metroHubsAt(settings, pictureSize);
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = lines.find((one) => one.id === pickedId) ?? lines.at(-1);
	const withLines = (next: TMetroLine[]) => onChange({ metro: { ...metro, lines: next } });
	const change = (next: TMetroLine) => withLines(withItem(lines, next));
	const numberOf = (id: string) => hubs.findIndex((hub) => hub.id === id) + 1;
	const ends = hubs.map(({ id, x, y }, i) => ({
		value: id,
		label: `Hub ${i + 1} (${percentOf(x)}%, ${percentOf(y)}%)`,
	}));
	const offAdding =
		hubs.length < 2
			? "Add two hubs first"
			: lines.length >= MOST_METRO_LINES
				? `${MOST_METRO_LINES} lines at most`
				: null;
	const addButton = (
		<Button
			size="sm"
			icon="plus"
			disabled={offAdding !== null}
			disabledReason={offAdding ?? undefined}
			onClick={() => {
				const added = withMetroLine(metro, hubs);
				onChange({ metro: added.metro });
				setPickedId(added.id);
			}}
		>
			Add line
		</Button>
	);

	return (
		<PickList
			keywords={lines.length === 0 ? "from to through hub color" : ""}
			add={
				offAdding ? (
					addButton
				) : (
					<Tooltip label="Adds a line through the hubs you pick, besides those the style makes. Set Lines to 1 to have nearly only yours.">
						{addButton}
					</Tooltip>
				)
			}
		>
			{lines.map((one, place) => (
				<OwnedFields
					key={one.id}
					name={`Line ${place + 1}`}
					owner={
						<PickRow
							name={`Line ${place + 1}`}
							sample={<MetroSample what="line" colors={colors} color={one.color} />}
							text={`${place + 1}: hubs ${one.hubIds.map(numberOf).join(", ")}`}
							isPicked={one === picked}
							onPick={() => setPickedId(one.id)}
							onRemove={() => withLines(lines.filter((other) => other !== one))}
						/>
					}
				>
					{one === picked && (
						<>
							{picked.hubIds.map((hub, i) => (
								<SelectField
									// biome-ignore lint/suspicious/noArrayIndexKey: A stop is its place in the line.
									key={i}
									label={i === 0 ? "From" : i === picked.hubIds.length - 1 ? "To" : `Hub ${i + 1}`}
									hint="A hub it goes through, in this order."
									value={hub}
									options={[
										...ends,
										...(picked.hubIds.length > 2 ? [{ value: "", label: "Leave out" }] : []),
									]}
									onChange={(id) =>
										change({
											...picked,
											hubIds:
												id === ""
													? picked.hubIds.filter((_, at) => at !== i)
													: withEnd(picked.hubIds, i, id),
										})
									}
								/>
							))}

							<Button
								size="sm"
								icon="plus"
								disabled={picked.hubIds.length >= hubs.length}
								disabledReason="It goes through every hub already"
								onClick={() => {
									const next = hubs.find(({ id }) => !picked.hubIds.includes(id));

									if (next) {
										change({ ...picked, hubIds: [...picked.hubIds, next.id] });
									}
								}}
							>
								Go on to another hub
							</Button>

							<ItemFields
								name={`line ${lines.indexOf(picked) + 1}`}
								path="metro.lines"
								item={picked}
								settings={METRO_LINE_SETTINGS.map((one) =>
									one.type === "color" ? { ...one, autoColor: colors[1] ?? colors[0] } : one,
								)}
								keyOf={keyOf}
								onChange={change}
							/>
						</>
					)}
				</OwnedFields>
			))}
		</PickList>
	);
};
