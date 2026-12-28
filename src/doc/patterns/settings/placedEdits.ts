import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { thousandths } from "#/lib/math";

import { freeIdIn, type IPlacedList } from "./items";

interface IPlaced {
	id: string;
	x: number;
	y: number;
}

interface IPlacedEdits<T extends IPlaced> {
	items: T[];
	/** What the ids of its things start with. */
	letter: string;
	withThem: (next: T[]) => Partial<TPatternSettings>;
	newOne: (id: string, what?: string) => T;
	/** Whether the picked one is of the sort asked for, so that the new one starts as a copy of it. */
	isLike?: (one: T, what?: string) => boolean;
	/** What a copy has of its own. */
	changesInCopy?: (one: T) => Partial<T>;
	/** Where a place on the picture is kept, for things that are seen elsewhere than they're kept. */
	keptAt?: (x: number, y: number) => { x: number; y: number };
}

const inThousandths = (x: number, y: number) => ({ x: thousandths(x), y: thousandths(y) });

/** How a list of things that just lie somewhere is added to, moved in and taken from. */
export const placedEdits = <T extends IPlaced>({
	items,
	letter,
	withThem,
	newOne,
	isLike = () => true,
	changesInCopy,
	keptAt = inThousandths,
}: IPlacedEdits<T>): Pick<IPlacedList, "withAdded" | "withMoved" | "without"> => ({
	withAdded: (at, what, pickedId) => {
		const id = freeIdIn(items, letter);
		const like = items.find((one) => one.id === pickedId && isLike(one, what));
		const added = like ? { ...like, id, ...changesInCopy?.(like) } : newOne(id, what);
		const placed = at ? { ...added, ...keptAt(at.x, at.y) } : added;

		return { patch: withThem([...items, placed]), id };
	},
	withMoved: (id, x, y) =>
		withThem(items.map((one) => (one.id === id ? { ...one, ...keptAt(x, y) } : one))),
	without: (id) => withThem(items.filter((one) => one.id !== id)),
});
