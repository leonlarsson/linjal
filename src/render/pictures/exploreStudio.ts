import { NOTHING_HELD } from "#/doc/patterns/holds";
import type { IPictureLook } from "#/doc/patterns/pictureLook";
import { pickVariations } from "#/doc/patterns/variations";
import {
	type IExploreStep,
	NO_SIX,
	stepOfVariation,
	stillOf,
	type TSix,
	wallKeyOf,
} from "#/editor/explore/explore";
import type { IPatternPicture } from "#/editor/patterns/patternLink";

import { workersFor } from "../workers/smallDevice";
import { startPatternWorker } from "../workers/startPatternWorker";
import { openWorkerPool } from "../workers/workerPool";

import { type IVariationWork, type IWholeWork, makeVariation, makeWhole } from "./smallPictures";
import type { IVariationPicture } from "./variationPicture";

/**
 * Where Explore's pictures come from, and the six round each pattern: ready-made ones for the first
 * wall and those just inside it, and workers for the rest. It's told what's wanted, the nearest to
 * where someone is going first, each time that changes, and a worker that comes free takes the
 * first of those not made yet; what's no longer wanted is passed over, and waits in case it's
 * wanted again. The page itself never draws a pattern.
 */

/** One of a pattern's two pictures: as it is among the six, or as it is alone. */
export type TPictureSize = "small" | "large";

export type TExploreWish =
	| { what: TPictureSize; step: IExploreStep }
	| { what: "six"; step: IExploreStep };

/** What's just been made: a picture of a step, by its id, or more of the six on a wall, by its key. */
export type TExploreMade = { what: TPictureSize; id: string } | { what: "six"; wall: string };

/** What's there ready-made: a picture's address, and the six round a pattern. */
export interface IReadyMade {
	addressOf: (step: IExploreStep, size: TPictureSize) => string | undefined;
	/** The six there are from the start, by their wall. */
	sixes: ReadonlyMap<string, TSix>;
	/** Null where they're to be picked. */
	sixOf: (step: IExploreStep) => Promise<TSix> | null;
}

type TWork = IVariationWork | IWholeWork;
type TMade = IVariationPicture | ImageBitmap;

/** A drawing that's to be made once it's wanted and a worker is free. */
interface IDrawing {
	/** What it's for: a wish's key. */
	purpose: string;
	work: TWork;
	resolve: (made: TMade) => void;
	reject: (reason: unknown) => void;
}

/**
 * How many pixels of pictures are kept, at 4 bytes each: a few walls back and on, and a large one
 * or two. By their pixels and not their number, as on a fine screen each takes several times more.
 */
const MOST_KEPT = { small: 16e6, large: 5e6 };
/** How many of those tried for a wall are held on to: one taken after that is drawn again. */
const MOST_TRIED = 12;

const pixelsOf = ({ width, height }: ImageBitmap) => width * height;

/** How many pictures a worker draws before a fresh one takes its place, between two walls. */
const MOST_EACH = 40;

const purposeOf = ({ what, step }: TExploreWish) =>
	what === "six" ? `six ${wallKeyOf(step)}` : `${what} ${step.id}`;

export const openExploreStudio = (readyMade: IReadyMade, onMade: (made: TExploreMade) => void) => {
	const workers = workersFor(typeof navigator === "undefined" ? {} : navigator);
	const pool = openWorkerPool<TWork, TWork, TMade>({
		start: startPatternWorker,
		workOf: (work) => work,
		makeHere: (work) => (work.kind === "variation" ? makeVariation(work) : makeWhole(work)),
		// Each holds a hundred megabytes or more, and is back in a moment.
		restMs: 6_000,
		workers,
		mostEach: MOST_EACH,
	});
	const pictures = {
		small: new Map<string, ImageBitmap>(),
		large: new Map<string, ImageBitmap>(),
	};
	const sixes = new Map(readyMade.sixes);
	/** What's been begun, by its purpose, so it's asked for once. */
	const begun = new Set<string>();
	const waiting: IDrawing[] = [];
	let ranks = new Map<string, number>();
	let widths = { small: 480, large: 1440 };
	let making = 0;
	let isClosed = false;

	const pump = () => {
		while (making < workers && !isClosed) {
			let next = -1;
			let first = Number.POSITIVE_INFINITY;

			for (const [index, { purpose }] of waiting.entries()) {
				const rank = ranks.get(purpose);

				if (rank !== undefined && rank < first) {
					first = rank;
					next = index;
				}
			}

			if (next < 0) {
				// Unless what has just been made asks for more at once.
				setTimeout(() => {
					if (making === 0) {
						pool.renew();
					}
				});

				return;
			}

			const [{ work, resolve, reject }] = waiting.splice(next, 1);
			making += 1;
			pool
				.ask(work)
				.then(resolve, reject)
				.finally(() => {
					making -= 1;
					pump();
				});
		}
	};

	const drawn = <T extends TMade>(purpose: string, work: TWork) =>
		new Promise<T>((resolve, reject) => {
			waiting.push({ purpose, work, resolve: resolve as (made: TMade) => void, reject });
			pump();
		});

	const keep = (size: TPictureSize, id: string, image: ImageBitmap) => {
		const kept = pictures[size];
		kept.delete(id);
		kept.set(id, image);
		let pixels = [...kept.values()].reduce((sum, one) => sum + pixelsOf(one), 0);

		for (const [oldest, old] of kept) {
			if (pixels <= MOST_KEPT[size]) {
				break;
			}

			// What's wanted now is never let go of, nor what has just been made.
			if (oldest !== id && !ranks.has(`${size} ${oldest}`)) {
				pixels -= pixelsOf(old);
				kept.delete(oldest);
				begun.delete(`${size} ${oldest}`);
				old.close();
			}
		}

		onMade({ what: size, id });
	};

	const fetched = async (address: string) => {
		const response = await fetch(address);

		if (!response.ok) {
			throw new Error("The picture isn't there.");
		}

		return createImageBitmap(await response.blob());
	};

	const makePictureOf = async (step: IExploreStep, size: TPictureSize) => {
		const purpose = `${size} ${step.id}`;
		const address = readyMade.addressOf(step, size);
		const ready = address ? await fetched(address).catch(() => null) : null;

		if (ready) {
			return ready;
		}

		const picture = stillOf(step.picture);

		return size === "large"
			? drawn<ImageBitmap>(purpose, { kind: "whole", picture, width: widths.large })
			: (
					await drawn<IVariationPicture>(purpose, {
						kind: "variation",
						picture,
						width: widths.small,
					})
				).image;
	};

	/** Six variations of the pattern, each looked at before it's taken, and shown as soon as it is. */
	const pickSix = async (step: IExploreStep, purpose: string) => {
		const key = wallKeyOf(step);
		const ready = await readyMade.sixOf(step);

		if (ready) {
			sixes.set(key, ready);
			onMade({ what: "six", wall: key });

			return;
		}

		const { picture, mood, turn, differsIn } = step;
		/** How the settings look with the motion this pattern has. */
		const shownAs = (settings: IPatternPicture["settings"]) =>
			stillOf(stepOfVariation(step, { settings, change: "" }, 0).picture);
		const images = new Map<IPatternPicture["settings"], ImageBitmap>();
		const lookAt = async (settings: IPatternPicture["settings"]): Promise<IPictureLook> => {
			const { look, image } = await drawn<IVariationPicture>(purpose, {
				kind: "variation",
				picture: shownAs(settings),
				width: widths.small,
			});
			images.set(settings, image);

			if (images.size > MOST_TRIED) {
				const [[oldest, old]] = images;
				images.delete(oldest);
				old.close();
			}

			return look;
		};
		await pickVariations(
			picture.settings,
			{ seed: turn, last: mood, held: NOTHING_HELD, picture, hasNoShuffle: true, differsIn },
			lookAt,
			(place, variation) => {
				const known = sixes.get(key) ?? NO_SIX;
				const taken = variation && stepOfVariation(step, variation, place);
				const image = variation && images.get(variation.settings);
				sixes.set(
					key,
					known.map((one, other) => (other === place ? taken : one)),
				);

				if (taken && image) {
					images.delete(variation.settings);
					begun.add(`small ${taken.id}`);
					keep("small", taken.id, image);
				}

				onMade({ what: "six", wall: key });
			},
		);

		for (const image of images.values()) {
			image.close();
		}
	};

	const begin = (wish: TExploreWish) => {
		const purpose = purposeOf(wish);

		if (begun.has(purpose) || (wish.what === "six" && readyMade.sixes.has(wallKeyOf(wish.step)))) {
			return;
		}

		begun.add(purpose);
		const { what, step } = wish;
		(what === "six"
			? pickSix(step, purpose)
			: makePictureOf(step, what).then((image) => keep(what, step.id, image))
		).catch((error) => {
			begun.delete(purpose);

			if (!isClosed) {
				console.error(error);
			}
		});
	};

	return {
		pictureOf: ({ id }: IExploreStep, size: TPictureSize) => pictures[size].get(id),
		sixOf: (step: IExploreStep) => sixes.get(wallKeyOf(step)) ?? NO_SIX,
		/** How wide the pictures are drawn, in the screen's own pixels. */
		setWidths: (next: { small: number; large: number }) => {
			widths = next;
		},
		/** Everything that's wanted now, the first first; what isn't in it is no longer wanted. */
		want: (wishes: TExploreWish[]) => {
			ranks = new Map(wishes.map((wish, rank) => [purposeOf(wish), rank]));

			for (const wish of wishes) {
				begin(wish);
			}

			pump();
		},
		close: () => {
			isClosed = true;
			pool.close();

			for (const kept of Object.values(pictures)) {
				for (const image of kept.values()) {
					image.close();
				}

				kept.clear();
			}
		},
	};
};

export type TExploreStudio = ReturnType<typeof openExploreStudio>;
