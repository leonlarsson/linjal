import { type ReactNode, useState } from "react";

import { HeatSchema } from "#/doc/patterns/heatMap/heatSchema";
import {
	CONNECTION_SETTINGS,
	HOTSPOT_SETTINGS,
	type TConnection,
	type THotspot,
} from "#/doc/patterns/heatMap/heatSettings";
import { pickedIn } from "#/doc/patterns/settings/itemLists";
import { freeIdIn } from "#/doc/patterns/settings/items";
import { type TPatternSettings } from "#/editor/commands/patterns";
import { Button, OwnedFields, SelectField, Tooltip } from "#/ui/kit";

import { ItemFields, PickList, PickRow, withItem } from "../PickList";
import { type IPlacedListProps, PlacingButtons, usePickedPlace } from "../Placing";
import { inPercent, withEnd } from "../sharedWords";

import styles from "../PatternSettings.module.css";

/** The most lines there can be between hotspots, as many as a heat map has. */
const MOST_CONNECTIONS = 48;

/**
 * A new line between two hotspots: like the last one, from where that ended to the next hotspot
 * it isn't joined to yet, so adding them one after another strings the hotspots together.
 */
const newConnection = (points: THotspot[], connections: TConnection[]): TConnection => {
	const isJoined = (a: string, b: string) =>
		connections.some(({ pointIds }) =>
			pointIds.some(
				(id, i) => i > 0 && [id, pointIds[i - 1]].sort().join() === [a, b].sort().join(),
			),
		);
	const last = connections.at(-1);
	const from = Math.max(
		points.findIndex((point) => point.id === last?.pointIds.at(-1)),
		0,
	);
	const inTurn = (start: number) => points.map((_, i) => points[(start + i) % points.length].id);
	const pair = inTurn(from)
		.flatMap((a, i) => inTurn(from + i + 1).map((b) => [a, b]))
		.find(([a, b]) => a !== b && !isJoined(a, b)) ?? [points[0].id, points[1].id];
	const { connections: made } = HeatSchema.parse({
		connections: [{ ...last, id: freeIdIn(connections, "c"), pointIds: pair }],
	});

	return made[0];
};

interface IHeatListProps {
	heat: TPatternSettings["heat"];
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (heat: TPatternSettings["heat"]) => void;
}

/** The hotspots put where they're wanted, as a list, and the settings of the one picked. */
export const Hotspots = ({ settings, list, places, keyOf, onChange }: IPlacedListProps) => {
	const { heat, count } = settings;
	const { points } = heat;
	const { pickedId, setPickedId } = usePickedPlace(places);
	const picked = pickedIn(points, pickedId);
	const thrown = Math.max(Math.round(count) - points.length, 0);

	return (
		<PickList
			keywords={points.length === 0 ? "across down pull" : ""}
			holdsStill={places?.isOn}
			add={
				<PlacingButtons
					list={list}
					hint={`Puts a hotspot exactly where you want it. It counts among Hotspots above: ${thrown} of those ${thrown === 1 ? "is" : "are"} placed at random now.`}
					places={places}
					onAdd={() => {
						const { patch, id } = list.withAdded();
						onChange(patch);
						setPickedId(id);
					}}
				/>
			}
		>
			{points.map((point, place) => (
				<OwnedFields
					key={point.id}
					name={`Hotspot ${place + 1}`}
					owner={
						<PickRow
							name={`Hotspot ${place + 1}`}
							sample={
								<span className={styles.hotspotChip}>
									<span
										className={styles.hotspotDot}
										style={{
											left: `${10 + point.x * 80}%`,
											top: `${15 + point.y * 70}%`,
										}}
									/>
								</span>
							}
							text={`${place + 1}: ${inPercent(point.x)}%, ${inPercent(point.y)}% · pull ${inPercent(point.pull)}%`}
							isPicked={point === picked}
							onPick={() => setPickedId(point.id)}
							onRemove={() => onChange(list.without(point.id))}
						/>
					}
				>
					{point === picked && (
						<ItemFields
							name={`hotspot ${points.indexOf(picked) + 1}`}
							path="heat.points"
							item={picked}
							settings={HOTSPOT_SETTINGS}
							keyOf={keyOf}
							onChange={(point) => onChange({ heat: { ...heat, points: withItem(points, point) } })}
						/>
					)}
				</OwnedFields>
			))}
		</PickList>
	);
};

/** The lines drawn from one placed hotspot to another, and the settings of the one picked. */
export const Connections = ({ heat, keyOf, onChange }: IHeatListProps) => {
	const { points, connections } = heat;
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = connections.find((one) => one.id === pickedId) ?? connections.at(-1);
	const change = (next: TConnection) =>
		onChange({ ...heat, connections: withItem(connections, next) });
	const placeOf = (id: string) => points.findIndex((point) => point.id === id) + 1;
	const ends = points.map((point, place) => ({
		value: point.id,
		label: `Hotspot ${place + 1} (${inPercent(point.x)}%, ${inPercent(point.y)}%)`,
	}));
	const routeNameOf = (route: string) => {
		const [setting] = CONNECTION_SETTINGS;

		return setting.type === "choice"
			? setting.options.find((option) => option.value === route)?.label.toLowerCase()
			: route;
	};
	const addButton = (
		<Button
			size="sm"
			icon="plus"
			disabled={points.length < 2 || connections.length >= MOST_CONNECTIONS}
			disabledReason={
				points.length < 2 ? "Add two hotspots first" : `${MOST_CONNECTIONS} connections at most`
			}
			onClick={() => {
				const added = newConnection(points, connections);
				onChange({ ...heat, connections: [...connections, added] });
				setPickedId(added.id);
			}}
		>
			Add connection
		</Button>
	);

	return (
		<PickList
			keywords={connections.length === 0 ? "from to route" : ""}
			add={
				points.length < 2 ? (
					addButton
				) : (
					<Tooltip label="Draws a line from one placed hotspot to another, on top of the paths. Set Paths to 0 to have these alone.">
						{addButton}
					</Tooltip>
				)
			}
		>
			{connections.map((one, place) => {
				const stops = points.length > 0 ? one.pointIds.map(placeOf) : [];

				return (
					<OwnedFields
						key={one.id}
						name={`Connection ${place + 1}`}
						owner={
							<PickRow
								name={`Connection ${place + 1}`}
								sample={
									<span className={styles.hotspotChip}>
										<svg className={styles.connectionSample} viewBox="0 0 28 16" aria-hidden="true">
											<polyline
												points={stops
													.filter((stop) => stop > 0)
													.map((stop) => points[stop - 1])
													.map(({ x, y }) => `${3 + x * 22},${2.5 + y * 11}`)
													.join(" ")}
											/>
										</svg>
									</span>
								}
								text={`${stops.join(" to ")} · ${routeNameOf(one.route)}`}
								isPicked={one === picked}
								onPick={() => setPickedId(one.id)}
								onRemove={() =>
									onChange({ ...heat, connections: connections.filter((other) => other !== one) })
								}
							/>
						}
					>
						{one === picked && (
							<>
								<SelectField
									label="From"
									hint="Where it starts, and its pulses with it."
									value={picked.pointIds[0]}
									options={ends}
									onChange={(id) =>
										change({ ...picked, pointIds: withEnd(picked.pointIds, 0, id) })
									}
								/>

								<SelectField
									label="To"
									hint="Where it ends."
									value={picked.pointIds.at(-1) ?? ""}
									options={ends}
									onChange={(id) =>
										change({
											...picked,
											pointIds: withEnd(picked.pointIds, picked.pointIds.length - 1, id),
										})
									}
								/>

								<ItemFields
									name={`connection ${connections.indexOf(picked) + 1}`}
									path="heat.connections"
									item={picked}
									settings={CONNECTION_SETTINGS}
									keyOf={keyOf}
									onChange={change}
								/>
							</>
						)}
					</OwnedFields>
				);
			})}
		</PickList>
	);
};
