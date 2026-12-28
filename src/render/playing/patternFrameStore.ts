import type { IBounds } from "#/lib/math";

import type { IRect } from "../canvas/drawCanvas";

import type { IPackedFrame } from "./patternFrame";

/**
 * The pictures of a moving pattern's frames that are kept while a document plays
 * (`patternPlayer.ts`). Each is found by its `key`, what it was made from (the settings at that
 * frame), and its `place`, the scale and the part it was drawn at, and by nothing of the
 * document's, so an edit elsewhere throws nothing away.
 *
 * They're kept twice: open, to be drawn, for the frames the playhead gets to next, and packed, a
 * tenth to a third the size, for the rest of the loop. Each has a limit of its own, for all the
 * patterns of a document together, past which goes what's needed again last.
 */

/** The most memory open pictures take together, and packed ones, in bytes. */
export const MOST_KEPT = { mostOpen: 64_000_000, mostPacked: 128_000_000 };
/** The same on a phone or a computer with little memory, whose browser closes a page that takes much. */
export const MOST_KEPT_SMALL = { mostOpen: 24_000_000, mostPacked: 48_000_000 };
/** How many are opened at a time. */
const OPENED_AT_ONCE = 3;

export interface IKeptFrame<TImage> {
	id: number;
	key: string;
	place: string;
	scale: number;
	area: IRect;
	bounds: IBounds;
	image: TImage | null;
	file: IPackedFrame | null;
	/** How much memory it takes while it's open, in bytes. */
	openSize: number;
	/** Where in the loop it was asked for last. */
	at: number;
	/** The later it was put away, the higher. */
	turn: number;
}

interface IStoreOptions<TImage> {
	/** Opens a packed picture. */
	open: (file: IPackedFrame) => Promise<TImage>;
	close: (image: TImage) => void;
	/** How many frames there are until it's needed; infinitely many when it's of no use any more. */
	waitOf: (frame: IKeptFrame<TImage>) => number;
	/** Whether it's on the canvas now, and stays. */
	isShown: (frame: IKeptFrame<TImage>) => boolean;
	onOpened: () => void;
	mostOpen: number;
	mostPacked: number;
}

export type TFrameStore<TImage> = ReturnType<typeof newFrameStore<TImage>>;

export const newFrameStore = <TImage>({
	open,
	close,
	waitOf,
	isShown,
	onOpened,
	mostOpen,
	mostPacked,
}: IStoreOptions<TImage>) => {
	const kept = new Map<string, IKeptFrame<TImage>[]>();
	const opening = new Set<IKeptFrame<TImage>>();
	const size = { open: 0, packed: 0 };
	/** Counts what's put away and let go, for whoever has looked through it all. */
	let changes = 0;
	let nextTurn = 1;

	const shut = (frame: IKeptFrame<TImage>) => {
		if (frame.image) {
			close(frame.image);
			frame.image = null;
			size.open -= frame.openSize;
		}
	};

	const drop = (frame: IKeptFrame<TImage>) => {
		shut(frame);

		if (frame.file) {
			size.packed -= frame.file.size;
			frame.file = null;
		}

		const left = (kept.get(frame.key) ?? []).filter((one) => one !== frame);

		if (left.length > 0) {
			kept.set(frame.key, left);
		} else {
			kept.delete(frame.key);
		}

		changes += 1;
	};

	/** The one that's needed last, of the open ones or the packed ones, and how far off that is. */
	const lastNeeded = (sort: "image" | "file") => {
		let last: IKeptFrame<TImage> | null = null;
		let longest = -1;

		for (const frames of kept.values()) {
			for (const frame of frames) {
				if (!frame[sort] || isShown(frame)) {
					continue;
				}

				const wait = waitOf(frame);

				if (wait > longest || (wait === longest && last && frame.turn < last.turn)) {
					last = frame;
					longest = wait;
				}
			}
		}

		return { last, wait: longest };
	};

	const trim = () => {
		while (size.open > mostOpen) {
			const { last } = lastNeeded("image");

			if (!last) {
				break;
			}

			if (last.file) {
				shut(last);
			} else {
				drop(last);
			}
		}

		while (size.packed > mostPacked) {
			const { last } = lastNeeded("file");

			if (!last) {
				break;
			}

			drop(last);
		}
	};

	/** The picture of a frame: made for the place asked for if there's one, else the latest of the others. */
	const find = (key: string, place: string, isOpen = false): IKeptFrame<TImage> | null => {
		let found: IKeptFrame<TImage> | null = null;

		for (const frame of kept.get(key) ?? []) {
			if (isOpen && !frame.image) {
				continue;
			}

			if (frame.place === place) {
				return frame;
			}

			if (!found || frame.turn > found.turn) {
				found = frame;
			}
		}

		return found;
	};

	return {
		size,
		changes: () => changes,
		find,
		has: (key: string, place: string) => find(key, place)?.place === place,
		add: (made: Omit<IKeptFrame<TImage>, "turn">): IKeptFrame<TImage> => {
			const before = (kept.get(made.key) ?? []).find(({ place }) => place === made.place);

			if (before) {
				// It may be on the canvas: that one stays.
				if (made.image) {
					close(made.image);
				}

				return before;
			}

			const frame = { ...made, turn: nextTurn++ };
			kept.set(frame.key, [...(kept.get(frame.key) ?? []), frame]);
			size.open += frame.image ? frame.openSize : 0;
			size.packed += frame.file?.size ?? 0;
			changes += 1;
			trim();

			return frame;
		},
		/** Keeps those a loop has no room for only while they're open. */
		unpack: (isUnkept: (frame: IKeptFrame<TImage>) => boolean) => {
			for (const frame of [...kept.values()].flat()) {
				if (!frame.file || !isUnkept(frame)) {
					continue;
				}

				if (frame.image) {
					size.packed -= frame.file.size;
					frame.file = null;
				} else {
					drop(frame);
				}
			}
		},
		/** Opens a packed one, unless that would close one that's needed sooner. */
		openSoon: (frame: IKeptFrame<TImage>) => {
			const { file } = frame;

			if (frame.image || !file || opening.has(frame) || opening.size >= OPENED_AT_ONCE) {
				return;
			}

			if (size.open + frame.openSize > mostOpen && lastNeeded("image").wait <= waitOf(frame)) {
				return;
			}

			opening.add(frame);
			open(file).then(
				(image) => {
					opening.delete(frame);

					if (!frame.file) {
						// Let go of meanwhile.
						close(image);

						return;
					}

					frame.image = image;
					size.open += frame.openSize;
					trim();
					onOpened();
				},
				() => {
					opening.delete(frame);
					drop(frame);
				},
			);
		},
		/** Lets the open pictures go, all but what's shown, once nothing plays. */
		shutAll: () => {
			for (const frame of [...kept.values()].flat()) {
				if (isShown(frame)) {
					continue;
				}

				if (frame.file) {
					shut(frame);
				} else {
					drop(frame);
				}
			}
		},
		clear: () => {
			for (const frame of [...kept.values()].flat()) {
				drop(frame);
			}
		},
	};
};
