import { forgetHash } from "#/lib/forgetHash";
import { keepOnHotReload } from "#/lib/hot";

import { linkIfAny, setAside, stepsWithout } from "../keeping/startAnew";
import { type ITabSteps, keepStepsIn, readStepsIn } from "../keeping/tabSteps";

import { patternBrought } from "./patternBrought";
import { arrivedAt, type IPictureHistory, startHistory } from "./pictureHistory";

interface IPlayInHandOptions<T> {
	/** What it's kept by while the app is open. */
	name: string;
	/** Where this browser keeps the last one, and this tab the steps to it: both under the app's name. */
	key: string;
	stepsKey: string;
	toLink: (picture: T) => string;
	fromLink: (link: string) => T | null;
}

/**
 * The picture in hand of a page to play on, as the page opens on it: the one a link holds, else this
 * tab's with its undo steps, else the one this browser showed last, else none.
 */
export const playInHand = <T extends object>({
	name,
	key,
	stepsKey,
	toLink,
	fromLink,
}: IPlayInHandOptions<T>) => {
	/** The page's while the app is open: the editor or the generator is a click away and back. */
	const page = keepOnHotReload(name, () => ({
		history: null as IPictureHistory<T> | null,
		linked: null as T | null,
	}));
	const last = () => {
		try {
			return fromLink(window.localStorage.getItem(key) ?? "");
		} catch {
			return null;
		}
	};
	const now = (): ITabSteps<T> | null => {
		if (page.history) {
			return { history: page.history, linked: page.linked };
		}

		const steps = readStepsIn(stepsKey, fromLink);

		if (steps) {
			return steps;
		}

		const picture = last();

		return picture && { history: startHistory(picture), linked: null };
	};
	/**
	 * What the page opens on; null for someone new. What was in hand is an undo back from what a link
	 * brings, and stays where the link holds no picture (`isUnreadable`).
	 */
	const opening = (hash: string): { inHand: ITabSteps<T> | null; isUnreadable: boolean } => {
		const inHand = now();
		const linked = hash.length > 1 ? fromLink(hash) : null;

		if (!linked) {
			return { inHand, isUnreadable: hash.length > 1 };
		}

		const isInHand = inHand && toLink(inHand.history.picture) === toLink(linked);
		const history = !inHand
			? startHistory(linked)
			: isInHand
				? inHand.history
				: arrivedAt(inHand.history, linked);

		return { inHand: { history, linked }, isUnreadable: false };
	};
	/** Keeps the picture for the next visit, and the steps to it for this tab. */
	const keep = (inHand: ITabSteps<T>) => {
		try {
			window.localStorage.setItem(key, toLink(inHand.history.picture));
		} catch {
			// A browser that keeps nothing opens the page on its first picture instead.
		}

		keepStepsIn(stepsKey, inHand, toLink);
	};
	/** The link of the picture the page has, or had when it broke. */
	const linkInHand = () => {
		const inHand = now();

		return inHand && linkIfAny(inHand.history.picture, toLink);
	};
	/**
	 * The way out for a page whose picture can't be drawn, as `startWithNewPattern()` is for a
	 * pattern: the first of these that isn't that one takes its place, those before it stay an undo
	 * away, and its link is set aside.
	 */
	const startAnew = (pictures: [T, ...T[]]) => {
		const broken = linkInHand();
		setAside(`${key}SetAside`, broken);
		const picture = pictures.find((one) => toLink(one) !== broken) ?? pictures[0];
		const steps = stepsWithout(broken, now() ?? { history: null, linked: null }, picture, toLink);
		Object.assign(page, steps);
		patternBrought.picture = null;
		keep(steps);
		forgetHash();
	};

	return { page, last, opening, keep, linkInHand, startAnew };
};
