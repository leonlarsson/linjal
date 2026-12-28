import { type RefObject, useEffect, useRef, useState } from "react";

import { openDrawing } from "#/editor/keeping/openDrawing";
import {
	DRAWING_COLOR_SETS,
	FIRST_LINES,
	fittedTo,
	type IDrawnLine,
	type IFirstLine,
	tintAfter,
} from "#/editor/patterns/drawnLines";
import { keepOnHotReload } from "#/lib/hot";
import type { TVec } from "#/lib/math";

import type { IEaselHandle } from "./Easel";

/** How often each line is there, and what that does to it, for whoever hasn't seen it. */
export const REPEATS = [
	{ value: "1", label: "None", about: "Each line on its own, as you drew it" },
	{ value: "2", label: "Mirror", about: "Each line and its mirror image" },
	{
		value: "6",
		label: "6",
		about: "Each line 6 times around the middle, every other one mirrored",
	},
	{
		value: "12",
		label: "12",
		about: "Each line 12 times around the middle, every other one mirrored",
	},
] as const;
type TRepeats = (typeof REPEATS)[number]["value"];

const NONE: IDrawnLine[] = [];

/** What undo puts back: the lines, and how often each new one is there. */
interface IStep {
	lines: IDrawnLine[];
	repeats: TRepeats;
}

interface IWork extends IStep {
	/** Someone's own; until then there's the one that drew itself, which undo doesn't bring back. */
	isOwn: boolean;
	past: IStep[];
	future: IStep[];
}

const MOST_STEPS = 100;

/** A change of one's own lines, with the way back from it. */
const changed = (work: IWork, change: Partial<IStep>): IWork => {
	const { lines, repeats, isOwn, past } = work;
	const before = { lines: isOwn ? lines : NONE, repeats };

	return {
		...{ ...before, ...change, isOwn: true },
		...{ past: [...past, before].slice(-MOST_STEPS), future: [] },
	};
};

const undone = (work: IWork): IWork => {
	const { lines, repeats, past, future } = work;
	const step = past[past.length - 1];

	return step
		? { ...work, ...step, past: past.slice(0, -1), future: [{ lines, repeats }, ...future] }
		: work;
};

const redone = (work: IWork): IWork => {
	const { lines, repeats, past, future } = work;
	const [step, ...rest] = future;

	return step ? { ...work, ...step, past: [...past, { lines, repeats }], future: rest } : work;
};

/** Which of the ready lines came last: from one at random, then each in turn. */
let lastReady: number | null = null;
const nextReadyLine = (): IFirstLine => {
	const before = lastReady ?? Math.floor(Math.random() * FIRST_LINES.length);
	lastReady = (before + 1) % FIRST_LINES.length;

	return FIRST_LINES[lastReady];
};

/** Someone's own lines and their colors, for the visit: they're there again after a look at a pattern. */
const kept = keepOnHotReload("startPageLines", () => ({
	work: null as IWork | null,
	set: 0,
	lastId: 0,
}));

export const hasKeptLines = () => (kept.work?.lines.length ?? 0) > 0;

const newId = () => {
	kept.lastId += 1;

	return kept.lastId;
};

/** Whatever else shows a line while it's drawn, as the large tile does. */
export interface ILineEcho {
	begin: () => void;
	add: (spots: TVec[]) => void;
	/** It came to nothing. */
	drop: () => void;
}

/** The lines someone draws, their colors and copies: held by the page, wherever they show. */
export const useDrawnLines = (echo: RefObject<ILineEcho | null>) => {
	const easel = useRef<IEaselHandle>(null);
	const [first] = useState(nextReadyLine);
	const [work, setWork] = useState<IWork>(
		() =>
			kept.work ?? {
				lines: [{ ...first, id: newId(), drawnAs: first.spots, turn: 1 }],
				repeats: "12",
				...{ isOwn: false, past: [], future: [] },
			},
	);
	const { lines, repeats, isOwn } = work;
	const [isDrawing, setDrawing] = useState(false);
	const [set, setSet] = useState(() =>
		kept.work ? kept.set : DRAWING_COLOR_SETS.findIndex((one) => one.name === first.set),
	);
	const { colors } = DRAWING_COLOR_SETS[set];
	useEffect(() => {
		kept.work = work.isOwn ? work : null;
		kept.set = set;
	}, [work, set]);
	const own = isOwn ? lines : NONE;
	const tint = tintAfter(own[own.length - 1]?.tint ?? colors.length - 2, colors);

	return {
		...{ easel, lines, isOwn, isDrawing, colors, tint, repeats, set, setSet, own },
		hasDrawn: own.length > 0,
		setRepeats: (value: TRepeats) => {
			// The lines already there take it too, so a press is seen to do something.
			const all = lines.map((line) => ({ ...line, copyCount: Number(value) }));
			setWork((now) =>
				own.length > 0
					? changed(now, { lines: all, repeats: value })
					: { ...now, lines: all, repeats: value },
			);
		},
		begin: () => {
			setDrawing(true);
			echo.current?.begin();

			if (!isOwn) {
				setWork((now) => ({ ...now, lines: NONE, isOwn: true }));
			}
		},
		add: (spots: TVec[]) => echo.current?.add(spots),
		end: (line: Omit<IDrawnLine, "id"> | null) => {
			setDrawing(false);

			if (line) {
				setWork((now) => changed(now, { lines: [...now.lines, { ...line, id: newId() }] }));
			} else {
				echo.current?.drop();
			}
		},
		/** A line for whoever would rather not draw one, or has only a keyboard. */
		addReadyLine: () => {
			const ready = nextReadyLine().spots;
			const spots = easel.current ? fittedTo(ready, easel.current.size()) : ready;
			const turn = own[own.length - 1]?.turn === 1 ? -1 : 1;
			const added: IDrawnLine = {
				id: newId(),
				spots,
				drawnAs: spots,
				copyCount: Number(repeats),
				turn,
				tint,
			};
			setWork((now) => changed(now, { lines: [...own, added] }));
		},
		canUndo: work.past.length > 0 && !isDrawing,
		canRedo: work.future.length > 0 && !isDrawing,
		undo: () => setWork(undone),
		redo: () => setWork(redone),
		clear: () =>
			setWork((now) =>
				own.length > 0 ? changed(now, { lines: NONE }) : { ...now, lines: NONE, isOwn: true },
			),
		/** In the editor each is a shape, just as it's seen here; the document has them from then on. */
		open: async () => {
			const { current } = easel;

			if (current) {
				const [size, seconds] = [current.size(), current.seconds()];
				const shown = isOwn
					? lines
					: lines.map((line) => ({ ...line, spots: fittedTo(line.spots, size) }));
				await openDrawing({ lines: shown, colors, size, seconds });
				kept.work = null;
			}
		},
	};
};

export type TDrawnLines = ReturnType<typeof useDrawnLines>;
