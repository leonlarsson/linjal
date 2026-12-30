import { type ReactNode, useState } from "react";

import {
	allPlacedOf,
	LAMP_COLORS,
	LAMP_SETTINGS,
	lampsOf,
	withLamps,
} from "#/doc/finishes/finishLamps";
import { RING_SETTINGS, ringsOf, withRings } from "#/doc/finishes/finishRings";
import type { TFinish } from "#/doc/finishes/finishSchema";
import {
	FINISH_WORDS,
	finishColorsOf,
	finishListOf,
	finishNameOf,
	finishSettingsOf,
	finishTextOf,
	finishThrowOf,
	whyNoFinishThrow,
} from "#/doc/finishes/finishSettings";
import { hasSplitMiddle } from "#/doc/finishes/finishSplit";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { pickedIn } from "#/doc/patterns/settings/itemLists";
import { isRepeating } from "#/doc/patterns/shared/repeats/whyNoRepeat";
import { FULL_HD } from "#/lib/size";
import { percentOf } from "#/lib/words";
import { Button, FieldRow, Hint, Icon, OwnedFields } from "#/ui/kit";

import { FinishInks } from "./FinishInks";
import {
	FinishColors,
	FinishLooks,
	FinishSample,
	finishSummaryOf,
	NO_FINISH_ON_TILES,
} from "./PatternFinishes";
import { ItemFields, PickList, PickRow, withItem } from "./PickList";
import {
	type IPicturePlaces,
	PlacedRows,
	PlacingButtons,
	placesOfList,
	shownOrNot,
} from "./Placing";
import { movedIn, RowGrip } from "./RowGrip";
import { Group, Searchable } from "./SettingsGroup";
import { LAMP_NAMES, LOOK_WORDS } from "./searchWords";

import styles from "./PatternSettings.module.css";

interface IFinishesProps {
	settings: TPatternSettings;
	base?: TPatternSettings;
	pictureSize?: { width: number; height: number };
	swatches: string[];
	/** Under Simple the looks alone, folded away at first; the settings that only move, under Animate. */
	isAll: boolean;
	isAnimate?: boolean;
	places?: IPicturePlaces;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (patch: Pick<TPatternSettings, "finishes">) => void;
	/** Takes a look, on a pattern that moves; where nothing does, it's a change like any other. */
	onLook?: (finishes: TFinish[]) => void;
}

const FinishRows = ({
	settings,
	pictureSize,
	swatches,
	isAnimate = false,
	places,
	keyOf,
	onChange,
}: IFinishesProps) => {
	const { finishes } = settings;
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = pickedIn(finishes, pickedId);
	const list = finishListOf(settings);
	const put = (next: TFinish[]) => onChange({ finishes: next });
	const lampList = allPlacedOf(settings).find((one) => one.id === "lamps");
	const ringList = allPlacedOf(settings).find((one) => one.id === "glassRings");
	const lampPlaces = placesOfList(places, "lamps");
	const throwName = picked && finishThrowOf(picked);
	const middlePlaces = placesOfList(places, "splitMiddles");

	return (
		<>
			<PickList
				label="Finishes"
				keywords={finishes.length === 0 ? FINISH_WORDS : ""}
				hint="What's done to the whole picture once it's drawn, each to what those above it left. A wireframe always comes first, then a misprint, since the rest happens to the print, then a split and a screen, wherever they are in the list."
				add={
					<PlacingButtons
						list={list}
						hint="Lays one more over the picture."
						onAdd={(what) => {
							const { patch, id } = list.withAdded(undefined, what);
							put(patch.finishes ?? finishes);
							setPickedId(id);
						}}
					/>
				}
			>
				{finishes.map((finish, place) => {
					const name = `${finishNameOf(finish)} ${place + 1}`;

					return (
						<div key={finish.id} data-grip-row>
							<OwnedFields
								name={name}
								owner={
									<PickRow
										name={name}
										sample={<FinishSample kind={finish.kind} />}
										text={`${finishNameOf(finish)} · ${finishTextOf(finish)}`}
										isPicked={finish === picked}
										grip={
											finishes.length > 1 && (
												<RowGrip
													index={place}
													count={finishes.length}
													itemName="finish"
													onMove={(from, to) => put(movedIn(finishes, from, to))}
												/>
											)
										}
										onPick={() => setPickedId(finish.id)}
										isShown={!finish.isHidden}
										onShow={(isShown) => put(withItem(finishes, shownOrNot(finish, isShown)))}
										onRemove={() => put(finishes.filter((one) => one !== finish))}
									/>
								}
							>
								{finish === picked && (
									<>
										<ItemFields
											name={finishNameOf(finish)}
											path="finishes"
											item={picked}
											settings={finishSettingsOf(picked, isAnimate, pictureSize)}
											keyOf={keyOf}
											onChange={(next) => put(withItem(finishes, next))}
										/>

										<FinishColors
											colors={finishColorsOf(picked)}
											item={picked}
											swatches={swatches}
											onChange={(next) => put(withItem(finishes, next))}
										/>

										{picked.kind === "dither" && picked.palette === "inks" && (
											<FinishInks
												inks={picked.inks}
												swatches={swatches}
												onChange={(inks) => put(withItem(finishes, { ...picked, inks }))}
											/>
										)}

										{picked.kind === "split" && hasSplitMiddle(picked) && (
											<FieldRow>
												<Button
													size="sm"
													icon={middlePlaces?.isOn ? "check" : "target"}
													disabled={!middlePlaces}
													disabledReason="Works on the patterns page, for one pattern"
													onClick={() => {
														middlePlaces?.onToggle(!middlePlaces.isOn);
														middlePlaces?.onPick(picked.id);
													}}
												>
													{middlePlaces?.isOn ? "Done placing" : "Place on picture"}
												</Button>
											</FieldRow>
										)}

										{throwName && "seed" in picked && (
											<FieldRow>
												<Button
													size="sm"
													icon="dice"
													disabled={!!whyNoFinishThrow(picked)}
													disabledReason={whyNoFinishThrow(picked)}
													onClick={() =>
														put(withItem(finishes, { ...picked, seed: (picked.seed + 1) % 9999 }))
													}
												>
													{throwName}
												</Button>
											</FieldRow>
										)}
									</>
								)}
							</OwnedFields>
						</div>
					);
				})}
			</PickList>

			{lampList && (
				<PlacedRows
					list={lampList}
					places={lampPlaces}
					items={lampsOf(settings)}
					canHide
					label="Lamps"
					path="finishes"
					itemSettings={LAMP_SETTINGS}
					hint="One more light on the picture, in another place than those there."
					nameOf={({ shape }) => LAMP_NAMES[shape]}
					textOf={({ strength }) => `${percentOf(strength)}%`}
					sampleOf={({ color }) => (
						<span className={styles.hotspotChip} style={{ background: color }} />
					)}
					moreOf={(lamp, _name, change) => (
						<FinishColors colors={LAMP_COLORS} item={lamp} swatches={swatches} onChange={change} />
					)}
					keyOf={keyOf}
					onChange={(patch) => put(patch.finishes ?? finishes)}
					onItemsChange={(lamps) => put(withLamps(finishes, lamps))}
				/>
			)}

			{ringList && (
				<PlacedRows
					list={ringList}
					places={placesOfList(places, "glassRings")}
					items={ringsOf(settings)}
					label="Middles"
					path="finishes"
					itemSettings={RING_SETTINGS}
					hint="One more middle for rings to go round. Each place is in the rings of the nearest."
					nameOf={() => "Middle"}
					sampleOf={() => <Icon name="target" size={13} />}
					textOf={({ x, y }) => `${percentOf(x)}% across, ${percentOf(y)}% down`}
					keyOf={keyOf}
					onChange={(patch) => put(patch.finishes ?? finishes)}
					onItemsChange={(rings) => put(withRings(finishes, rings))}
				/>
			)}
		</>
	);
};

/** What's done to the whole picture once it's drawn: a look, a click each, and under All what it's made of. */
export const Finishes = (props: IFinishesProps) => {
	const { settings, base = settings, pictureSize, isAll, onChange } = props;
	const { onLook = (finishes: TFinish[]) => onChange({ finishes }) } = props;

	return (
		<Group
			title="Finish"
			foldId={isAll ? "finish" : "simple.finish"}
			isFolding
			summary={finishSummaryOf(base.finishes)}
			keywords="look effect print paper texture film noise grain vignette shadow bloom"
		>
			{isRepeating(settings) ? (
				<Hint>{NO_FINISH_ON_TILES}</Hint>
			) : (
				<>
					<Searchable words={LOOK_WORDS}>
						<FinishLooks settings={base} pictureSize={pictureSize ?? FULL_HD} onChange={onLook} />
					</Searchable>

					{isAll && <FinishRows {...props} />}
				</>
			)}
		</Group>
	);
};
