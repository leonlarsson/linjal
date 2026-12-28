import { useCallback, useEffect, useRef, useState } from "react";

import type { THeld } from "#/doc/patterns/holds";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import type { IPictureLook } from "#/doc/patterns/pictureLook";
import {
	type IMoodStep,
	type IPatternVariation,
	pickVariations,
	VARIATION_COUNT,
} from "#/doc/patterns/variations";
import { DEFAULT_GRID, type IPatternPicture } from "#/editor/patterns/patternLink";
import { keepOnHotReload } from "#/lib/hot";

import { NotWantedError } from "../workers/workerPool";

import { type IVariationStudio, openVariationStudio } from "./variationStudio";

/** One of the six, drawn. */
export interface IShownVariation extends IPatternVariation {
	image: ImageBitmap;
}

/** A place among the six: undefined until it's settled, null when nothing's left to put there. */
type TPlace = IShownVariation | null | undefined;

interface IRound {
	six: TPlace[];
	isSettled: boolean;
}

/** Where the choosing stands for a pattern: which throw of six, and what led to it. */
interface ITurn {
	seed: number;
	/** The step it was reached by, which one of its six goes on from. */
	last?: IMoodStep;
	/** What the sixes thrown for it before this one offered, passed over. */
	passed: string[];
}

const FIRST_TURN: ITurn = { seed: 1, passed: [] };

/** How many sixes are kept drawn, so undoing a choice brings back the six it was made from. */
const ROUNDS_KEPT = 8;
const LOOKS_KEPT = 300;

/**
 * What's been shown this visit: each pattern's turn, the sixes drawn last, and what the patterns
 * among them look like. Kept while the page shows something else, so the six are still there.
 */
const memory = keepOnHotReload("patternVariations", () => ({
	turns: new Map<string, ITurn>(),
	rounds: new Map<string, IRound>(),
	looks: new Map<string, IPictureLook>(),
	/** Pictures of what was in hand before, small. */
	befores: new Map<string, ImageBitmap>(),
}));

const dropOldest = <T>(kept: Map<string, T>, most: number, drop?: (value: T) => void) => {
	for (const [key, value] of kept) {
		if (kept.size <= most) {
			return;
		}

		kept.delete(key);
		drop?.(value);
	}
};

const closeImages = ({ six }: IRound) => {
	for (const one of six) {
		one?.image.close();
	}
};

const BEFORES_KEPT = 24;
/** What those are drawn for, and how wide. */
const BEFORE = "before";
const BEFORE_WIDTH = 240;
const keyOfBefore = (picture: IPatternPicture) => JSON.stringify({ ...picture, motion: undefined });

/** How wide the small pictures are drawn: the next of these, so a resized window reuses them. */
const WIDTHS = [240, 320, 480, 640, 960];

/** A pattern left alone this long gets its six; one being changed keeps those it had. */
const REST_MS = 260;

interface IWanted {
	settings: TPatternSettings;
	width: number;
	height: number;
	held: THeld;
	/** How wide each is shown, in the screen's own pixels. */
	shownWidth: number;
	/** What was in hand before, or gone back from, to be drawn too once the six are. */
	befores: IPatternPicture[];
}

/**
 * Six variations of a pattern, drawn: each comes as soon as it's settled, and until then its place
 * holds the one before, stale. They're made by workers (`variationStudio.ts`) and kept, so an undo
 * or a look at something else brings the same six back. `prepare()` starts on the six of a pattern
 * that's about to be taken.
 */
export const usePatternVariations = ({
	settings,
	width,
	height,
	held,
	shownWidth,
	befores,
}: IWanted) => {
	const drawnWidth = WIDTHS.find((one) => one >= shownWidth) ?? WIDTHS[WIDTHS.length - 1];
	const studio = useRef<IVariationStudio | null>(null);
	const [, setChange] = useState(0);
	const redraw = useCallback(() => setChange((count) => count + 1), []);

	const patternKey = (of: TPatternSettings) => `${JSON.stringify(of)} ${width} ${height}`;
	const turnOf = (of: TPatternSettings) => memory.turns.get(patternKey(of)) ?? FIRST_TURN;
	const roundKey = (of: TPatternSettings) =>
		`${patternKey(of)} ${JSON.stringify([turnOf(of), held, drawnWidth])}`;
	const key = roundKey(settings);

	/** Starts on the six of a pattern, unless they're there or on their way. */
	const start = (of: TPatternSettings) => {
		const purpose = roundKey(of);
		const drawn = studio.current;

		if (!drawn || memory.rounds.has(purpose)) {
			return;
		}

		const round: IRound = {
			six: Array.from({ length: VARIATION_COUNT }, () => undefined),
			isSettled: false,
		};
		memory.rounds.set(purpose, round);
		const { seed, last, passed } = turnOf(of);
		const images = new Map<TPatternSettings, ImageBitmap>();
		const pictureOf = (one: TPatternSettings): IPatternPicture => ({
			settings: one,
			grid: DEFAULT_GRID,
			width,
			height,
		});
		const lookAt = async (one: TPatternSettings) => {
			const known = memory.looks.get(patternKey(one));

			if (one === of && known) {
				return known;
			}

			const { look, image } = await drawn.draw(purpose, pictureOf(one), drawnWidth);
			images.set(one, image);
			memory.looks.set(patternKey(one), look);
			dropOldest(memory.looks, LOOKS_KEPT);

			return look;
		};
		const onTaken = (place: number, one: IPatternVariation | null) => {
			const image = one && images.get(one.settings);
			round.six = round.six.map((was, other) =>
				other === place ? (one && image ? { ...one, image } : null) : was,
			);

			if (image) {
				images.delete(one.settings);
			}

			redraw();
		};
		pickVariations(of, { seed, last, passed, held, picture: { width, height } }, lookAt, onTaken)
			.then(() => {
				round.isSettled = true;
				redraw();
			})
			.catch((error) => {
				// No longer wanted: asked for again, it starts afresh.
				if (memory.rounds.get(purpose) === round) {
					memory.rounds.delete(purpose);
				}

				closeImages(round);

				if (!(error instanceof NotWantedError)) {
					console.error(error);
				}
			})
			.finally(() => {
				for (const image of images.values()) {
					image.close();
				}
			});
	};

	useEffect(() => {
		studio.current = openVariationStudio();

		return () => {
			studio.current?.close();
			studio.current = null;

			for (const [purpose, round] of memory.rounds) {
				if (!round.isSettled) {
					memory.rounds.delete(purpose);
				}
			}

			dropOldest(memory.rounds, 2, closeImages);
		};
	}, []);

	/** Whether the pattern now in hand was chosen here, so its six are wanted at once. */
	const isChosen = useRef(true);
	useEffect(() => {
		const begin = () => {
			studio.current?.keepOnly([key, BEFORE]);
			start(settings);
			// The one in hand is the last to go.
			const round = memory.rounds.get(key);

			if (round) {
				memory.rounds.delete(key);
				memory.rounds.set(key, round);
			}

			dropOldest(memory.rounds, ROUNDS_KEPT, closeImages);
			redraw();
		};
		const isKnown = memory.rounds.has(key);
		const wait = isChosen.current || isKnown ? 0 : REST_MS;
		isChosen.current = false;

		if (wait === 0) {
			begin();

			return;
		}

		const timer = setTimeout(begin, wait);

		return () => clearTimeout(timer);
	}, [key]);

	const round = memory.rounds.get(key);
	const isSettled = round?.isSettled ?? false;
	const wantedBefore = befores.map(keyOfBefore);
	const asked = useRef(new Set<string>());
	useEffect(() => {
		const drawn = studio.current;

		if (!isSettled || !drawn) {
			return;
		}

		for (const [index, before] of befores.entries()) {
			const wanted = wantedBefore[index];

			if (!memory.befores.has(wanted) && !asked.current.has(wanted)) {
				asked.current.add(wanted);
				drawn
					.draw(BEFORE, { ...before, motion: undefined }, BEFORE_WIDTH)
					.then(({ image }) => {
						memory.befores.set(wanted, image);
						dropOldest(memory.befores, BEFORES_KEPT, (old) => old.close());
						redraw();
					})
					// No longer wanted, or it can't be drawn: its place stays empty.
					.catch(() => {})
					.finally(() => asked.current.delete(wanted));
			}
		}
	}, [isSettled, wantedBefore.join()]);
	// What each place last held, for as long as there's nothing new for it.
	const before = useRef<TPlace[]>(Array.from({ length: VARIATION_COUNT }, () => undefined));
	const places = before.current.map((was, place) => {
		const now = round?.six[place];

		return now === undefined
			? { variation: was ?? null, isStale: true }
			: { variation: now, isStale: false };
	});
	useEffect(() => {
		before.current = places.map(({ variation }) => variation);
	});

	return {
		places,
		isSettled,
		/** The pictures of `befores`, those drawn so far. */
		drawnBefores: wantedBefore.map((wanted) => memory.befores.get(wanted)),
		/** To be called as one of them becomes the pattern in hand, for its own six to follow at once. */
		take: (place: number, taken: IShownVariation) => {
			isChosen.current = true;
			const taking = patternKey(taken.settings);

			if (!memory.turns.has(taking)) {
				memory.turns.set(taking, { ...FIRST_TURN, last: taken.step });
			}

			// Its place is empty now: it's in the middle.
			before.current = before.current.map((was, other) => (other === place ? null : was));
		},
		/** Six others for the same pattern. */
		throwAgain: () => {
			isChosen.current = true;
			const { seed, last, passed } = turnOf(settings);
			const offered = places.flatMap(({ variation }) => (variation ? [variation.change] : []));
			memory.turns.set(patternKey(settings), {
				seed: seed + 1,
				last,
				passed: [...new Set([...offered, ...passed])].slice(0, VARIATION_COUNT * 3),
			});
			redraw();
		},
		/** Starts on the six of one that looks like being taken, once these are done. */
		prepare: (likely: IShownVariation) => {
			if (!isSettled) {
				return;
			}

			const taking = patternKey(likely.settings);

			if (!memory.turns.has(taking)) {
				memory.turns.set(taking, { ...FIRST_TURN, last: likely.step });
			}

			studio.current?.keepOnly([key, BEFORE, roundKey(likely.settings)]);
			start(likely.settings);
		},
	};
};
