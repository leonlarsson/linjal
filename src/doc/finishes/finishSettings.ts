import { type TPatternSettings } from "#/doc/patterns/patternSchema";

import { freeIdIn, type IItemList } from "../patterns/settings/items";
import { type TOwnSetting } from "../patterns/settings/kinds";
import { type TDoc } from "../schema";

import { finestAsciiSize } from "./finishAscii";
import { finestDitherSize } from "./finishDither";
import { ASCII_KIND } from "./finishKinds/ascii";
import { DITHER_KIND } from "./finishKinds/dither";
import { FOLDS_KIND } from "./finishKinds/folds";
import { GLASS_KIND, whyNoGlassThrow } from "./finishKinds/glass";
import { GLOW_KIND } from "./finishKinds/glow";
import { GRAIN_KIND } from "./finishKinds/grain";
import { INK_KIND } from "./finishKinds/ink";
import { type IFinishKind } from "./finishKinds/kindParts";
import { LIGHT_KIND } from "./finishKinds/light";
import { MISPRINT_KIND } from "./finishKinds/misprint";
import { PIXELS_KIND } from "./finishKinds/pixels";
import { SCREEN_KIND } from "./finishKinds/screen";
import { SPLIT_KIND } from "./finishKinds/split";
import { WEAR_KIND } from "./finishKinds/wear";
import { WIREFRAME_KIND } from "./finishKinds/wireframe";
import { isLight, LAMP_COLORS, LAMP_SETTINGS, lampsOf, newLamp } from "./finishLamps";
import { finestPixelSize } from "./finishPixels";
import { RING_SETTINGS, ringsOf } from "./finishRings";
import { FinishSchema, MOST_FINISHES, type TFinish, type TFinishKind } from "./finishSchema";
import { finestScreenSize } from "./finishScreen";

const KINDS: { [K in TFinishKind]: IFinishKind<K> } = {
	ink: INK_KIND,
	grain: GRAIN_KIND,
	misprint: MISPRINT_KIND,
	glow: GLOW_KIND,
	light: LIGHT_KIND,
	wear: WEAR_KIND,
	folds: FOLDS_KIND,
	screen: SCREEN_KIND,
	split: SPLIT_KIND,
	pixels: PIXELS_KIND,
	dither: DITHER_KIND,
	ascii: ASCII_KIND,
	glass: GLASS_KIND,
	wireframe: WIREFRAME_KIND,
};

const FINISH_KINDS = Object.keys(KINDS) as TFinishKind[];

const kindOf = (kind: TFinishKind) => KINDS[kind] as unknown as IFinishKind<TFinishKind>;

export const finishNameOf = ({ kind }: Pick<TFinish, "kind">) => KINDS[kind].name;

export const finishTextOf = (finish: TFinish) => kindOf(finish.kind).textOf(finish);

export const finishThrowOf = ({ kind }: TFinish) => KINDS[kind].throws;

/** Why another throw of its seed would change nothing just now. */
export const whyNoFinishThrow = (finish: TFinish) =>
	finish.kind === "glass"
		? whyNoGlassThrow(finish)
		: finish.kind === "dither" && finish.method !== "noise"
			? "Only noise is strewn: pick it as the method."
			: undefined;

export const finishColorsOf = (finish: TFinish) =>
	KINDS[finish.kind].colors.filter((one) => !one.isLeftOut?.(finish));

/** What a finish is set by: those that only move something, where motion is set alone. */
export const finishSettingsOf = (
	finish: TFinish,
	showsMotion: boolean,
	pictureSize?: { width: number; height: number },
): TOwnSetting<TFinish>[] => {
	const all = kindOf(finish.kind).settings.filter((one) => showsMotion || !one.isForMotion);
	const finest =
		pictureSize && finish.kind === "screen"
			? finestScreenSize(finish, pictureSize)
			: pictureSize && finish.kind === "pixels"
				? finestPixelSize(finish, pictureSize)
				: pictureSize && finish.kind === "ascii"
					? finestAsciiSize(finish, pictureSize)
					: pictureSize && finish.kind === "dither"
						? finestDitherSize(finish, pictureSize)
						: 0;
	const shown = all.map((one) =>
		one.type === "number" && one.path === "size" && finest > one.min
			? { ...one, min: finest }
			: one,
	);

	return shown as TOwnSetting<TFinish>[];
};

/** Whether anything in a document has a finish of a kind that shows. */
export const hasFinish = ({ shapes }: Pick<TDoc, "shapes">, kind: TFinish["kind"]) =>
	shapes.some(
		({ finish, isHidden }) =>
			!isHidden && finish?.finishes.some((one) => one.kind === kind && !one.isHidden),
	);

/** Whether a finish that shows draws all of a document anew, in shapes of its own. */
export const isDrawnAnew = ({ shapes }: Pick<TDoc, "shapes">) =>
	shapes.some(
		({ finish, isHidden }) =>
			!isHidden && finish?.finishes.some((one) => KINDS[one.kind].drawsAnew && !one.isHidden),
	);

/** What a search finds the finishes by: their names and those of their settings. */
export const FINISH_WORDS = FINISH_KINDS.flatMap((kind) => [
	KINDS[kind].name,
	...KINDS[kind].settings.map(({ name }) => name),
]).join(" ");

/** One more finish of a kind: as they start, but another throw than those of its kind there. */
export const newFinish = (finishes: TFinish[], kind: TFinishKind): TFinish => {
	const alike = finishes.filter((one) => one.kind === kind);
	const more: Record<string, unknown> =
		alike.length === 0
			? {}
			: kind === "folds"
				? { columns: 3, rows: 3 }
				: kind === "glow"
					? { reach: 160 }
					: kind === "screen" || kind === "ascii"
						? { size: 60 }
						: kind === "dither"
							? { size: 14 }
							: kind === "glass"
								? { turn: 90 }
								: kind === "split"
									? { angle: 90 }
									: {};

	return FinishSchema.parse({
		...KINDS[kind].startsWith,
		...more,
		...(kind === "light" && { lamps: [newLamp([])] }),
		...(!["glow", "ink", "screen", "split", "wireframe"].includes(kind) && {
			seed: alike.length + 1,
		}),
		id: freeIdIn(finishes, kind),
		kind,
	});
};

/** The finishes, for what adds and removes them. */
export const finishListOf = ({ finishes }: Pick<TPatternSettings, "finishes">): IItemList => ({
	name: "Finish",
	names: "Finishes",
	items: finishes,
	most: MOST_FINISHES,
	adds: FINISH_KINDS.map((value) => ({
		value,
		label: KINDS[value].name,
		hint: KINDS[value].hint,
	})),
	withAdded: (_at, what) => {
		const added = newFinish(finishes, FINISH_KINDS.find((one) => one === what) ?? "grain");

		return { patch: { finishes: [...finishes, added] }, id: added.id };
	},
	without: (id) => ({ finishes: finishes.filter((one) => one.id !== id) }),
});

/** What a setting of a finish is called, by its path: `finishes.grain1.strength` is Grain strength. */
export const finishSettingName = (
	{ finishes = [] }: Partial<Pick<TPatternSettings, "finishes">>,
	path: string,
): string | null => {
	const [list, id, first, lampId, last] = path.split(".");
	const finish = list === "finishes" ? finishes.find((one) => one.id === id) : undefined;

	if (!finish) {
		return null;
	}

	const named = (settings: { path: string; name: string }[], key: string) =>
		(settings.find((one) => one.path === key)?.name ?? key).toLowerCase();

	if (isLight(finish) && first === "lamps") {
		const place = lampsOf({ finishes }).findIndex((one) => path.startsWith(`finishes.${one.id}.`));

		return `Lamp ${place + 1} ${named([...LAMP_SETTINGS, ...LAMP_COLORS], last)}`;
	}

	if (finish.kind === "glass" && first === "rings") {
		const place = ringsOf({ finishes }).findIndex((one) => path.startsWith(`finishes.${one.id}.`));

		return `Glass middle ${place + 1} ${named(RING_SETTINGS, last)}`;
	}

	const { name, settings, colors } = kindOf(finish.kind);
	const key = [first, lampId, last].filter(Boolean).join(".");
	const alike = finishes.filter((one) => one.kind === finish.kind);
	const which = alike.length > 1 ? ` ${alike.indexOf(finish) + 1}` : "";

	return `${name}${which} ${named([...settings, ...colors], key)}`;
};
