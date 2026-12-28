import { APP_NAME } from "#/lib/app";
import { forgetHash } from "#/lib/forgetHash";

import { patternBrought } from "../patterns/patternBrought";
import {
	heldOfLink,
	type IPatternPicture,
	patternToLink,
	pictureOfHeld,
} from "../patterns/patternLink";

import { hereOf, type IExploreStep, type ITrail, wallKeyOf } from "./explore";

/**
 * Where someone has been in Explore, kept for as long as the tab is: a reload, or the browser's
 * Back to it, is on the same wall. A new visit starts on the first one.
 */
export const TRAIL_KEY = `${APP_NAME.toLowerCase()}:exploreTrail`;

/** A step with its pattern as its link holds it. */
type TKeptStep = Omit<IExploreStep, "picture"> & { held?: unknown };

const heldOf = (picture: IPatternPicture) => heldOfLink(patternToLink(picture));

export const keepTrail = ({ steps, at }: ITrail) => {
	const kept: TKeptStep[] = steps.map(({ picture, ...step }) => ({
		...step,
		held: heldOf(picture),
	}));

	try {
		window.sessionStorage.setItem(TRAIL_KEY, JSON.stringify({ steps: kept, at }));
	} catch {
		// No room for it, or none allowed: a reload then starts over.
	}
};

/** The trail as it was kept, at the wall that's asked for; null where that isn't on it. */
export const keptTrail = (key: string, first: IExploreStep): ITrail | null => {
	try {
		const kept = Object(JSON.parse(window.sessionStorage.getItem(TRAIL_KEY) ?? "null"));
		const steps = (kept.steps as TKeptStep[]).map(({ held, ...step }): IExploreStep => {
			const picture = pictureOfHeld(held, first.picture);

			if (!picture || typeof step.id !== "string") {
				throw new Error("Not a trail.");
			}

			return { ...step, picture };
		});
		const at = steps.findIndex((step) => wallKeyOf(step) === key);
		const [{ id, turn, differsIn }, ...rest] = steps;

		return at < 0 || id !== first.id || turn !== first.turn
			? null
			: { steps: [{ ...first, differsIn }, ...rest], at };
	} catch {
		return null;
	}
};

/** The trail someone was on, at the wall that's where the browser is in its history. */
export const trailWhereLeft = (first: IExploreStep): ITrail | null => {
	const key = window.history.state?.exploreAt;

	return typeof key === "string" ? keptTrail(key, first) : null;
};

/** Lets go of the trail, so the page starts over on its first wall: the way out for one that broke. */
export const startOver = () => {
	try {
		window.sessionStorage.removeItem(TRAIL_KEY);
	} catch {
		// A browser that keeps nothing starts over by itself.
	}

	patternBrought.picture = null;
	forgetHash();
};

export const keyOfTrail = (trail: ITrail) => wallKeyOf(hereOf(trail));
