import { type IPatternPicture } from "#/editor/patterns/patternLink";
import { APP_NAME } from "#/lib/app";
import type { IStretch } from "#/lib/keptLook";

/**
 * The prints whose sides someone has dragged on the patterns' start page (`useStretch.ts`). A picture
 * dragged to another shape is of that size from there on, everywhere, so its size is what tells it from
 * one that hangs on a sheet as any other does; what's kept here is how large it hangs.
 */
interface IKeptStretch extends IStretch {
	size: string;
	/** What it was before it was first dragged, for it to be put back. */
	from: { width: number; height: number };
}

const KEY = `${APP_NAME.toLowerCase()}:stretchedPrints`;
/** Enough for every step back through a visit's. */
const MOST_KEPT = 40;

const sizeOf = ({ width, height }: Pick<IPatternPicture, "width" | "height">) =>
	`${width}x${height}`;

let kept: IKeptStretch[] | null = null;

const keptNow = (): IKeptStretch[] => {
	if (!kept) {
		try {
			const read: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
			kept = Array.isArray(read) ? read : [];
		} catch {
			kept = [];
		}
	}

	return kept;
};

/** How it was dragged, or null for a picture that hangs as any other does. */
export const stretchOf = (picture: IPatternPicture): IKeptStretch | null =>
	(!picture.grid.enabled && keptNow().find(({ size }) => size === sizeOf(picture))) || null;

export const keepStretch = (picture: IPatternPicture, stretch: Omit<IKeptStretch, "size">) => {
	const size = sizeOf(picture);
	const others = keptNow().filter((one) => one.size !== size);
	kept = [{ size, ...stretch }, ...others].slice(0, MOST_KEPT);

	try {
		localStorage.setItem(KEY, JSON.stringify(kept));
	} catch {
		// It's known for as long as the page is open.
	}
};
