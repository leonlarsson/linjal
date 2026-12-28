import { clamp, type TVec } from "#/lib/math";

import { allPlacedOf } from "../finishes/finishSettings";

import { patternKindOf, whyLeftOut } from "./kinds/kinds";
import { type TPatternSetting } from "./kinds/kindTypes";
import { type TPattern } from "./patternSchema";
import { type IPictureSize, type IPlacedList } from "./settings/items";
import { isAngleOfColors, whyNoAngle } from "./settings/whyGreyed";
import { sizeRangeIn } from "./sizes";

type TSettings = Omit<TPattern, "box">;

/**
 * What of a pattern can be taken hold of on its picture, read off its kind's entry, so a new kind
 * has all of it with no more code: its size (or how many there are), its angle, its middle and
 * whatever is placed on it.
 */

/** One that does nothing just now says why, and is null where it does. */
interface IGrip {
	whyOff: string | null;
}

/** What's pulled out to have more of it: how large the pattern is, or else how many there are. */
export interface IPull extends IGrip {
	key: "size" | "count";
	name: string;
	/** What it's at: the least there is for a size kept from before that draws the same as that. */
	value: number;
	suffix: string;
	least: number;
	most: number;
	step: number;
}

export interface IPatternGrips {
	pull: IPull | null;
	turn: IGrip | null;
	center: IGrip | null;
}

const pullOf = (settings: TSettings, picture: IPictureSize): IPull | null => {
	const kind = patternKindOf(settings.kind);

	if (kind.uses.includes("size")) {
		const [least, most] = sizeRangeIn(settings, picture);

		return {
			key: "size",
			name: kind.sizeName ?? "Size",
			value: Math.max(settings.size, least),
			suffix: " px",
			least,
			most,
			step: kind.sizeStep ?? 1,
			whyOff: whyLeftOut(settings, "size"),
		};
	}

	if (kind.uses.includes("count")) {
		const [least, most] = kind.countRange ?? [1, 16];

		return {
			key: "count",
			name: kind.countName ?? "Count",
			value: settings.count,
			suffix: "",
			least,
			most,
			step: 1,
			whyOff: whyLeftOut(settings, "count"),
		};
	}

	return null;
};

/** What there is to take hold of on a pattern. What its kind doesn't have is null. */
export const patternGripsOf = (settings: TSettings, picture: IPictureSize): IPatternGrips => {
	const kind = patternKindOf(settings.kind);
	const has = (setting: TPatternSetting) => kind.uses.includes(setting);
	const hasAngle = has("angle") || isAngleOfColors(settings) || kind.id === "oneLine";
	const grips: IPatternGrips = {
		pull: pullOf(settings, picture),
		turn: hasAngle ? { whyOff: whyNoAngle(settings) } : null,
		center: has("center") ? { whyOff: whyLeftOut(settings, "center") } : null,
	};

	if (!kind.leavesOutUnused) {
		return grips;
	}

	// Its panel shows nothing of what does nothing, so neither does the picture.
	const used = <T extends IGrip>(grip: T | null) => (grip?.whyOff ? null : grip);

	return { pull: used(grips.pull), turn: used(grips.turn), center: used(grips.center) };
};

/** A size or a count as its setting takes it: in whole steps (`steps` of them at once), in its range. */
export const pulledTo = ({ least, most, step }: IPull, value: number, steps = 1) =>
	clamp(Number((Math.round(value / (step * steps)) * step * steps).toFixed(3)), least, most);

/** An angle within half a turn either way, as the setting has it: a whole one, or whole `by`s. */
export const turnedTo = (angle: number, by = 1) => {
	const whole = Math.round(angle / by) * by;
	const within = (((whole % 360) + 540) % 360) - 180;

	// Half a turn is the same either way: it's said the way it was reached.
	return within === -180 && whole > 0 ? 180 : within;
};

/** How far round it is from one angle to another, the short way. */
export const turnBetween = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/** A thing placed on a picture, by its list and itself. */
export interface IPlaced {
	listId: IPlacedList["id"];
	id: string;
}

/** Everything in a value, however deep, with an item of a list made like another one of it. */
const madeLike = (value: unknown, id: string, likeId: string): unknown => {
	if (Array.isArray(value)) {
		const like = value.find((one) => one?.id === likeId);

		return value.map((one) =>
			like && one?.id === id ? { ...like, id } : madeLike(one, id, likeId),
		);
	}

	if (value !== null && typeof value === "object") {
		return Object.fromEntries(
			Object.entries(value).map(([key, inner]) => [key, madeLike(inner, id, likeId)]),
		);
	}

	return value;
};

/**
 * The settings with one more of a thing placed on the picture, in the same place and in every way
 * like it, and its id. Null where there can't be one more.
 */
export const withPlaceCopied = (
	settings: TSettings,
	picture: IPictureSize,
	{ listId, id }: IPlaced,
): { settings: TSettings; id: string } | null => {
	const list = allPlacedOf(settings, picture).find((one) => one.id === listId);
	const item = list?.items.find((one) => one.id === id);

	if (!list || !item || (list.count ?? list.items.length) >= list.most) {
		return null;
	}

	const { patch, id: added } = list.withAdded({ x: item.x, y: item.y }, item.addedAs, id);
	const made = { ...settings, ...(madeLike(patch, added, id) as Partial<TSettings>) };
	const now = allPlacedOf(made, picture).find((one) => one.id === listId)?.items ?? [];
	// What's part of a larger thing (a bend of a ribbon) isn't copied by itself.
	const isOneMore =
		now.length === list.items.length + 1 && now.some((one) => one.id === added && one.x === item.x);

	return isOneMore ? { settings: made, id: added } : null;
};

/**
 * Where a pattern's middle goes when it's dragged there: in whole hundredths, and into the very
 * middle of the picture from within `reach` (shares of it) of that.
 */
export const centerAt = ([x, y]: TVec, reach: TVec = [0, 0]): TVec => {
	const at = (share: number, near: number) =>
		Math.abs(share - 0.5) <= near ? 0.5 : Math.round(clamp(share, 0, 1) * 100) / 100;

	return [at(x, reach[0]), at(y, reach[1])];
};
