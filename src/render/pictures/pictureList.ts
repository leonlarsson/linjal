import { buildDisplayList, finishedList } from "#/doc/display/buildDisplayList";
import { type IDisplayList } from "#/doc/display/drawList";
import {
	docOfPicture,
	finishSheetOfPicture,
	type IPatternPicture,
} from "#/editor/patterns/patternLink";

/**
 * What to draw for a picture of the patterns page. What's under its finishes is kept, and each
 * finish that stays as it is, so while only one of them changes (a slider, or grain that lives)
 * nothing else is made, or handed over again by a worker (`patternWire.ts`).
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
		const marks = path.reduce(
			(sum, part) =>
				sum + (part[0] === "D" ? part[3].length / 2 : part[0] === "R" ? part[1].length / 3 : 0),
			0,
		);
		weight += (path.length + marks) * (isPlain(fill) && isPlain(stroke) ? 1 : 12);
	}

	return weight > HEAVY;
};
