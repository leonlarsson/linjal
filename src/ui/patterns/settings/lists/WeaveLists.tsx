import { type CSSProperties, type ReactNode, useState } from "react";

import { freeIdIn } from "#/doc/patterns/settings/items";
import { type TWeaveArea } from "#/doc/patterns/weave/weaveAreas";
import { hasDraft } from "#/doc/patterns/weave/weaveDrafts";
import {
	AREA_SETTINGS,
	MOST_AREAS,
	MOST_STRIPES,
	newArea,
	STRIPE_SETTINGS,
} from "#/doc/patterns/weave/weaveSettings";
import { dealtStripes, newStripe, type TWeaveStripe } from "#/doc/patterns/weave/weaveStripes";
import { type TPatternSettings } from "#/editor/commands/patterns";
import { Button, ColorSwatch, Field, IconButton, OwnedFields, Tooltip } from "#/ui/kit";

import { ItemFields, PickList, PickRow, withItem } from "../PickList";
import { movedIn, RowGrip } from "../RowGrip";
import { inPercent } from "../sharedWords";
import { WeaveDraft } from "../WeaveDraft";

import styles from "../PatternSettings.module.css";

/** Whether a setting is the mirror switch of the stripes that run one way. */
export const isMirrorOf = (path: string, way: "warp" | "weft") =>
	path === (way === "warp" ? "weave.mirrorsWarpStripes" : "weave.mirrorsWeftStripes");

interface IWeaveStripesProps {
	/** The strands that run down, or those that run across. */
	way: "warp" | "weft";
	settings: TPatternSettings;
	keyOf: (path: string, name: string) => ReactNode;
	/** The switch that has them run back again. */
	mirror: ReactNode;
	onChange: (weave: Partial<TPatternSettings["weave"]>) => void;
}

/** The stripes a weave's strands lie in, in order, and the settings of the one picked. */
export const WeaveStripes = ({ way, settings, keyOf, mirror, onChange }: IWeaveStripesProps) => {
	const { colors, weave } = settings;
	const name = way === "warp" ? "Warp" : "Weft";
	const key = way === "warp" ? "warpStripes" : "weftStripes";
	const stripes = weave[key];
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = stripes.find((one) => one.id === pickedId) ?? stripes.at(-1);
	const isFull = stripes.length >= MOST_STRIPES;
	const put = (next: TWeaveStripe[]) => onChange({ [key]: next });
	// As the number is drawn: one past the last starts over, after the background.
	const colorNumberOf = ({ colorNumber }: TWeaveStripe) =>
		colorNumber === 1 || colors.length === 1 ? 1 : 2 + ((colorNumber - 2) % (colors.length - 1));
	const textOf = (one: TWeaveStripe) =>
		[
			`${one.strandCount} ${one.strandCount === 1 ? "strand" : "strands"}`,
			`color ${colorNumberOf(one)}`,
			one.widthScale === 1 ? "" : `width ${inPercent(one.widthScale)}%`,
			one.finish.enabled ? "own finish" : "",
		]
			.filter(Boolean)
			.join(" · ");
	const fields = STRIPE_SETTINGS.filter((one) => one.path !== "colorNumber").map((one) =>
		one.path === "widthScale" && !hasDraft(settings.variant)
			? { ...one, whyOff: () => "Cane and Hexagonal have strands of one width." }
			: one,
	);
	const dealt = stripes.length > 0 ? "" : dealtStripes(settings, way === "warp" ? 0 : 1);
	const isWarps =
		way === "weft" &&
		stripes.length === 0 &&
		weave.warpStripes.length > 0 &&
		weave.weftOrder === "same" &&
		!weave.splitsColors;

	return (
		<PickList
			label={name}
			hint={
				way === "warp"
					? "The strands that run down as stripes, over and over from the middle, in place of what Warp colors deals: write your own tartan."
					: isWarps
						? "The strands that run across. They take the warp's stripes until they have some of their own."
						: "The strands that run across as stripes, over and over from the middle, in place of what Weft colors deals."
			}
			keywords={stripes.length === 0 ? "stripe strands color width finish" : ""}
			add={
				<>
					{stripes.length > 0 ? (
						<Button size="sm" icon="reset" onClick={() => put([])}>
							Back to dealt
						</Button>
					) : (
						<Button
							size="sm"
							icon="dice"
							disabled={typeof dealt === "string"}
							disabledReason={typeof dealt === "string" ? dealt : undefined}
							onClick={() => {
								if (typeof dealt !== "string") {
									onChange({
										[key]: dealt.stripes,
										[way === "warp" ? "mirrorsWarpStripes" : "mirrorsWeftStripes"]:
											dealt.isMirrored,
									});
									setPickedId(dealt.stripes[0].id);
								}
							}}
						>
							List dealt
						</Button>
					)}

					<IconButton
						size="sm"
						icon="plus"
						label={isFull ? `${MOST_STRIPES} stripes at most` : `Add ${way} stripe`}
						disabled={isFull}
						onClick={() => {
							const added = newStripe(stripes, freeIdIn(stripes, "t"), colors.length);
							put([...stripes, added]);
							setPickedId(added.id);
						}}
					/>
				</>
			}
		>
			{stripes.map((one, place) => (
				<div key={one.id} data-grip-row>
					<OwnedFields
						name={`${name} stripe ${place + 1}`}
						owner={
							<PickRow
								name={`${name} stripe ${place + 1}`}
								sample={
									<span
										className={styles.stripeChip}
										style={{ "--bar-width": `${one.widthScale * 4}px` } as CSSProperties}
									>
										{Array.from({ length: Math.min(one.strandCount, 6) }, (_, n) => (
											<span
												// biome-ignore lint/suspicious/noArrayIndexKey: the bars are all alike
												key={n}
												style={{ background: colors[colorNumberOf(one) - 1] }}
											/>
										))}
									</span>
								}
								text={textOf(one)}
								isPicked={one === picked}
								grip={
									<RowGrip
										index={place}
										count={stripes.length}
										itemName={`${way} stripe`}
										onMove={(from, to) => put(movedIn(stripes, from, to))}
									/>
								}
								onPick={() => setPickedId(one.id)}
								onRemove={() => put(stripes.filter((other) => other !== one))}
							/>
						}
					>
						{one === picked && (
							<>
								<Field label="Color" hint={STRIPE_SETTINGS[0].hint}>
									<div className={styles.stripeColors}>
										{colors.map((color, index) => (
											<ColorSwatch
												// biome-ignore lint/suspicious/noArrayIndexKey: two of the colours can be alike
												key={index}
												color={color}
												label={index === 0 ? "Color 1, the background" : `Color ${index + 1}`}
												isSelected={colorNumberOf(picked) === index + 1}
												onClick={() =>
													put(withItem(stripes, { ...picked, colorNumber: index + 1 }))
												}
											/>
										))}
									</div>
								</Field>

								<ItemFields
									name={`${way} stripe ${place + 1}`}
									path={`weave.${key}`}
									item={picked}
									settings={fields}
									keyOf={keyOf}
									onChange={(next) => put(withItem(stripes, next))}
								/>
							</>
						)}
					</OwnedFields>
				</div>
			))}

			{stripes.length > 0 && mirror}
		</PickList>
	);
};

/** Each shape an area comes in, as its row shows it: 28 by 16. */
const AREA_SAMPLES: Record<TWeaveArea["shape"], string> = {
	border: "M0 0H28V16H0ZM4 4V12H24V4Z",
	down: "M4 0H8V16H4ZM12 0H16V16H12ZM20 0H24V16H20Z",
	across: "M0 2H28V6H0ZM0 10H28V14H0Z",
	squares: "M4 2H8V6H4ZM12 2H16V6H12ZM20 2H24V6H20ZM4 10H8V14H4ZM12 10H16V14H12ZM20 10H24V14H20Z",
	checks: "M0 0H7V8H0ZM14 0H21V8H14ZM7 8H14V16H7ZM21 8H28V16H21Z",
	diamonds: "M7 2L13 8L7 14L1 8ZM21 2L27 8L21 14L15 8Z",
};

interface IWeaveAreasProps {
	settings: TPatternSettings;
	keyOf: (path: string, name: string) => ReactNode;
	onChange: (areas: TWeaveArea[]) => void;
}

/** The areas of a weave woven another way than the rest, the last on top, and the settings of the one picked. */
export const WeaveAreas = ({ settings, keyOf, onChange }: IWeaveAreasProps) => {
	const { areas } = settings.weave;
	const [pickedId, setPickedId] = useState<string | null>(null);
	const picked = areas.find((one) => one.id === pickedId) ?? areas.at(-1);
	const isWoven = hasDraft(settings.variant);
	const whyNot = "Cane and Hexagonal have one structure all over: pick another style.";
	const nameOf = (path: string, value: string) => {
		const setting = AREA_SETTINGS.find((one) => one.path === path);

		return setting?.type === "choice"
			? (setting.options.find((option) => option.value === value)?.label ?? value)
			: value;
	};
	const fields = isWoven
		? AREA_SETTINGS
		: AREA_SETTINGS.map((one) => ({ ...one, whyOff: () => whyNot }));
	const isFull = areas.length >= MOST_AREAS;
	const addButton = (
		<Button
			size="sm"
			icon="plus"
			disabled={isFull || !isWoven}
			disabledReason={isWoven ? `${MOST_AREAS} areas at most` : whyNot}
			onClick={() => {
				const added = newArea(settings);
				onChange([...areas, added]);
				setPickedId(added.id);
			}}
		>
			Add area
		</Button>
	);

	return (
		<PickList
			keywords={areas.length === 0 ? "shape width spacing offset style" : ""}
			add={
				isFull || !isWoven ? (
					addButton
				) : (
					<Tooltip label="Weaves a part of the cloth another way: a border round it, bands, checks or diamonds.">
						{addButton}
					</Tooltip>
				)
			}
		>
			{areas.map((one, place) => (
				<div key={one.id} data-grip-row>
					<OwnedFields
						name={`Area ${place + 1}`}
						owner={
							<PickRow
								name={`Area ${place + 1}`}
								sample={
									<span className={styles.hotspotChip}>
										<svg className={styles.areaSample} viewBox="0 0 28 16" aria-hidden="true">
											<path d={AREA_SAMPLES[one.shape]} fillRule="evenodd" />
										</svg>
									</span>
								}
								text={`${nameOf("shape", one.shape)} · ${nameOf("style", one.style)} · ${one.strandCount} wide`}
								isPicked={one === picked}
								grip={
									<RowGrip
										index={place}
										count={areas.length}
										itemName="area"
										onMove={(from, to) => onChange(movedIn(areas, from, to))}
									/>
								}
								onPick={() => setPickedId(one.id)}
								onRemove={() => onChange(areas.filter((other) => other !== one))}
							/>
						}
					>
						{one === picked && (
							<>
								<ItemFields
									name={`area ${place + 1}`}
									path="weave.areas"
									item={picked}
									settings={fields}
									keyOf={keyOf}
									onChange={(next) => onChange(withItem(areas, next))}
								/>

								<WeaveDraft
									key={one.id}
									style={{ id: picked.style, name: nameOf("style", picked.style) }}
									settings={picked}
									disabledReason={isWoven ? undefined : whyNot}
									onChange={(ownDraft) =>
										onChange(withItem(areas, { ...picked, style: "own", ownDraft }))
									}
								/>
							</>
						)}
					</OwnedFields>
				</div>
			))}
		</PickList>
	);
};
