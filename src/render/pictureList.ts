import {
	buildDisplayList,
	finishedList,
	type IDisplayList,
	type IDrawGroup,
} from "#/doc/displayList";
import { docOfPicture, finishSheetOfPicture, type IPatternPicture } from "#/editor/patternLink";

/**
 * What to draw for a picture of the patterns page, and how it's handed from a worker to the page.
 * What's under a picture's finishes is kept, and each finish that stays as it is, so while only
 * one of them changes (a slider, or grain that lives) nothing else is made or handed over again.
 */

let under: { key: string; list: IDisplayList } | null = null;

export const listOfPicture = (picture: IPatternPicture): IDisplayList => {
	const { settings, motion } = picture;
	if (settings.finishes.length === 0 || motion?.tracks.length) {
		return buildDisplayList(docOfPicture(picture), 0);
	}
	const plain = { ...picture, settings: { ...settings, finishes: [] } };
	const key = JSON.stringify(plain);
	if (under?.key !== key) {
		under = { key, list: buildDisplayList(docOfPicture(plain), 0) };
	}
	const sheet = under.list.groups.length > 0 ? finishSheetOfPicture(picture) : null;
	return sheet ? finishedList(under.list, sheet) : under.list;
};

/** A list with more in it than this takes the page long enough to draw to be felt. */
const HEAVY = 20_000;

/** Whether a list takes long to draw, by its pieces of outline and marks: a gradient's cost more. */
export const isHeavy = ({ groups }: IDisplayList) => {
	const isPlain = (part?: { paint: { kind: string } }) => !part || part.paint.kind === "solid";
	let weight = 0;
	for (const { path, fill, stroke } of groups.flatMap((group) => group.items)) {
		const marks = path.reduce((sum, part) => sum + (part[0] === "D" ? part[3].length / 2 : 0), 0);
		weight += (path.length + marks) * (isPlain(fill) && isPlain(stroke) ? 1 : 12);
	}
	return weight > HEAVY;
};

/** A list as it's handed over: a group that was in the one before is only its place in that. */
export interface IPackedList extends Omit<IDisplayList, "groups"> {
	groups: (IDrawGroup | number)[];
}

/** The worker's end: `before` is what it handed over last. */
export const packedList = (list: IDisplayList, before: IDrawGroup[]): IPackedList => {
	const places = new Map(before.map((group, at) => [group, at]));
	return { ...list, groups: list.groups.map((group) => places.get(group) ?? group) };
};

/** The page's end, by whose list it is, since each worker goes by its own last one. */
const lastOf = new WeakMap<Worker, IDrawGroup[]>();

export const unpackedList = (from: Worker, packed: IPackedList): IDisplayList => {
	const before = lastOf.get(from) ?? [];
	const groups = packed.groups.map((group) => (typeof group === "number" ? before[group] : group));
	lastOf.set(from, groups);
	return { ...packed, groups };
};
