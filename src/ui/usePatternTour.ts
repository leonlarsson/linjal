import { useEffect, useRef, useState } from "react";

import { PATTERN_KINDS, patternKindOf } from "#/doc/patterns";
import type { TPatternSettings } from "#/editor/patterns";
import { APP_NAME } from "#/lib/app";

const TOURED_KEY = `${APP_NAME.toLowerCase()}:toured:patterns`;

const wasToured = () => {
	try {
		return window.localStorage.getItem(TOURED_KEY) !== null;
	} catch {
		// A browser that keeps nothing would be offered it at every visit.
		return true;
	}
};

const rememberToured = () => {
	try {
		window.localStorage.setItem(TOURED_KEY, "1");
	} catch {
		// Nothing to keep it in: it isn't offered there at all.
	}
};

const TOUR_KEY = `${APP_NAME.toLowerCase()}:tour:patterns`;

/** Where this tab is in the tour: greeted and not answered yet, or at a step. */
interface ITourPlace {
	/** Null at the welcome. */
	at: number | null;
	hasBrought: boolean;
}

/** Kept with the tab, so a refresh goes on from there. */
const keptPlace = (): ITourPlace | null => {
	try {
		const kept: unknown = JSON.parse(window.sessionStorage.getItem(TOUR_KEY) ?? "null");
		if (typeof kept !== "object" || kept === null || !("at" in kept)) {
			return null;
		}
		const { at } = kept;
		const isStep = Number.isInteger(at) && Number(at) >= 0 && Number(at) < ORDER.length;
		return at === null || isStep
			? { at: isStep ? Number(at) : null, hasBrought: "hasBrought" in kept && !!kept.hasBrought }
			: null;
	} catch {
		return null;
	}
};

const keepPlace = (place: ITourPlace | null) => {
	try {
		if (place) {
			window.sessionStorage.setItem(TOUR_KEY, JSON.stringify(place));
		} else {
			window.sessionStorage.removeItem(TOUR_KEY);
		}
	} catch {
		// Nothing to keep it in: a refresh ends the tour there.
	}
};

type TTourStepId = "randomize" | "remix" | "kinds" | "change" | "share" | "save";

interface IWords {
	title: string;
	text: string;
}

interface ITourStep {
	id: TTourStepId;
	/** The controls it's about, by their marks (`data-tour`). */
	pointsAt: () => HTMLElement[];
	/** Where a change to the pattern completes it, if not just at what it points at. */
	takesIn?: () => HTMLElement[];
	/** It only says what's there: nobody has to copy or save something to go on. */
	isOnlyTold?: boolean;
	side: "beside" | "under" | "over";
	/** By the kind in hand, and what Randomize says on it, which is shorter where it's narrow. */
	asks: (kindName: string, randomizeName: string) => IWords;
	/** What its words name once it's done, by the control it was done with: outlined in place of the rest. */
	thenOutlines?: (doneWith: string) => HTMLElement[];
	/** What just happened, once it's done, by the control it was done with. */
	tells?: (kindName: string, doneWith: string) => IWords;
}

const marked = (...marks: string[]) =>
	marks.flatMap((mark) => [...document.querySelectorAll<HTMLElement>(`[data-tour="${mark}"]`)]);

/** The first slider that works, whatever this kind goes by. */
const firstSlider = () =>
	document.querySelector<HTMLElement>(
		'[data-tour="settings"] [data-slider-field]:not([data-disabled])',
	);

const STEPS: Record<TTourStepId, ITourStep> = {
	randomize: {
		id: "randomize",
		pointsAt: () => marked("randomize"),
		side: "beside",
		asks: (_kindName, randomizeName) => ({
			title: `Press ${randomizeName}`,
			text: "Every press makes a whole new pattern.",
		}),
		tells: (kindName) => ({
			title: `This one is ${kindName}`,
			text: `It's one of ${PATTERN_KINDS.length} kinds of pattern. Keep pressing until you like one. Undo brings the last one back.`,
		}),
	},
	remix: {
		id: "remix",
		pointsAt: () => marked("remix"),
		takesIn: () => marked("remix", "shuffle"),
		thenOutlines: (doneWith) => marked(doneWith === "shuffle" ? "remix" : "shuffle"),
		side: "beside",
		asks: (kindName) => ({
			title: "Press Remix",
			text: `It makes another version of this pattern. It will still be ${kindName}, with new colors and settings.`,
		}),
		tells: (kindName, doneWith) =>
			doneWith === "shuffle"
				? {
						title: "Same colors, new layout",
						text: "You pressed Shuffle. For new colors and settings as well, press Remix.",
					}
				: {
						title: `Another ${kindName}`,
						text: "Like these colors? The dice beside it, Shuffle, keeps them and only moves things around.",
					},
	},
	kinds: {
		id: "kinds",
		pointsAt: () => marked("kinds"),
		side: "beside",
		asks: () => ({
			title: "Pick a pattern yourself",
			text: `All ${PATTERN_KINDS.length} kinds are here, under four tabs. Press one to try it.`,
		}),
		tells: (kindName) => ({
			title: `Now it's ${kindName}`,
			text: "The examples below are finished ones you can start from.",
		}),
	},
	change: {
		id: "change",
		pointsAt: () => {
			const slider = firstSlider();
			return [...(slider ? [slider] : []), ...marked("colors")];
		},
		takesIn: () => marked("settings"),
		thenOutlines: () => marked("shown"),
		side: "beside",
		asks: () => ({
			title: "Change it by hand",
			text: "Drag a slider, or pick other colors.",
		}),
		tells: () => ({
			title: "That's how you change it",
			text: "Want more to change? All, at the bottom, shows every setting. Simple brings back the short list.",
		}),
	},
	share: {
		id: "share",
		pointsAt: () => marked("share"),
		isOnlyTold: true,
		side: "under",
		asks: () => ({
			title: "Share it with a link",
			text: "Copy link gives you a link that opens this pattern. The arrow beside it has more ways, like a short link.",
		}),
	},
	save: {
		id: "save",
		pointsAt: () => marked("save"),
		isOnlyTold: true,
		side: "under",
		asks: () => ({
			title: "Save it",
			text: "Export saves it as a picture, or as a video if it moves.",
		}),
	},
};

/** The same steps where the controls are a bar under the picture, which has fewer of them. */
const STEPS_IN_SIMPLE: Record<TTourStepId, ITourStep> = {
	...STEPS,
	randomize: { ...STEPS.randomize, side: "over" },
	remix: { ...STEPS.remix, side: "over" },
	kinds: {
		...STEPS.kinds,
		side: "over",
		asks: () => ({
			title: "Pick a pattern yourself",
			text: `Press its name to see all ${PATTERN_KINDS.length} kinds, then press one to try it.`,
		}),
		tells: (kindName) => ({
			title: `Now it's ${kindName}`,
			text: "Try as many as you like. The name closes them again.",
		}),
	},
	change: {
		...STEPS.change,
		pointsAt: () => marked("colors"),
		takesIn: () => marked("colors"),
		side: "over",
		asks: () => ({
			title: "Change its colors",
			text: "Press a set of colors. There are more along the row.",
		}),
		tells: () => ({
			title: "Same pattern, new colors",
			text: "Want more to change? All settings has everything else: size, lines, motion and more.",
		}),
	},
	share: {
		...STEPS.share,
		asks: () => ({
			title: "Share it with a link",
			text: "Copy link gives you a link that opens this pattern. The dots at the end have more ways, like a short link.",
		}),
	},
};

/** Someone with nothing in hand starts with a throw; one who brought a pattern keeps it at first. */
const ORDER: TTourStepId[] = ["randomize", "remix", "kinds", "change", "share", "save"];
const ORDER_FOR_ONE_BROUGHT: TTourStepId[] = [
	"change",
	"remix",
	"kinds",
	"randomize",
	"share",
	"save",
];

interface IPatternTourOptions {
	settings: TPatternSettings;
	/** Never in the generator before, and here on their own: it's offered, once. */
	isNewcomer: boolean;
	/** They came with a pattern picked on another page of the site. */
	hasBrought: boolean;
	/** The generator shows Simple: the picture and a bar under it, with no column of settings. */
	isSimple: boolean;
}

/**
 * The tour of the pattern generator: a few things to do, on one's own pattern, each done when the
 * pattern changes by the control it's about. It's offered once, by
 * a welcome that says what this place is, goes on where it was after a refresh, and is started again
 * from About.
 */
export const usePatternTour = ({
	settings,
	isNewcomer,
	hasBrought,
	isSimple,
}: IPatternTourOptions) => {
	const [kept] = useState(keptPlace);
	// Started again from About, it begins as for anyone.
	const [order, setOrder] = useState(
		(kept?.hasBrought ?? hasBrought) ? ORDER_FOR_ONE_BROUGHT : ORDER,
	);
	const [isWelcomed, setIsWelcomed] = useState(() =>
		kept ? kept.at === null : isNewcomer && !wasToured(),
	);
	const [at, setAt] = useState<number | null>(kept?.at ?? null);
	const [doneWith, setDoneWith] = useState<string | null>(null);
	const step = at === null ? null : (isSimple ? STEPS_IN_SIMPLE : STEPS)[order[at]];
	const isOn = step !== null;
	useEffect(() => {
		if (isOn || isWelcomed) {
			rememberToured();
		}
		keepPlace(isOn || isWelcomed ? { at, hasBrought: order === ORDER_FOR_ONE_BROUGHT } : null);
	}, [isOn, isWelcomed, at, order]);
	const [randomizeName, setRandomizeName] = useState("Randomize");
	useEffect(() => {
		if (!isOn) {
			return;
		}
		// biome-ignore lint/performance/useDomNodeTextContent: it holds both words, and only what's shown counts.
		const read = () => setRandomizeName(marked("randomize")[0]?.innerText.trim() || "Randomize");
		read();
		window.addEventListener("resize", read);
		return () => window.removeEventListener("resize", read);
	}, [isOn]);
	// What was last pressed or stepped into, of what the step is about.
	const heldMark = useRef<string | null>(null);
	useEffect(() => {
		if (!step) {
			return;
		}
		heldMark.current = null;
		const note = ({ target }: Event) => {
			const within = step.takesIn ?? step.pointsAt;
			const held = within().find((one) => target instanceof Node && one.contains(target));
			heldMark.current = held ? (held.dataset.tour ?? null) : null;
		};
		window.addEventListener("pointerdown", note, { capture: true });
		window.addEventListener("focusin", note, { capture: true });
		return () => {
			window.removeEventListener("pointerdown", note, { capture: true });
			window.removeEventListener("focusin", note, { capture: true });
		};
	}, [step]);
	const last = useRef(settings);
	useEffect(() => {
		if (last.current !== settings) {
			last.current = settings;
			if (heldMark.current) {
				setDoneWith(heldMark.current);
			}
		}
	}, [settings]);
	const goTo = (next: number | null) => {
		setDoneWith(null);
		setAt(next);
	};
	const kindName = patternKindOf(settings.kind).name;
	return {
		/** What greets a newcomer: the tour starts, or doesn't, from there. */
		welcome: isWelcomed && {
			stepCount: order.length,
			onStart: () => {
				setIsWelcomed(false);
				goTo(0);
			},
			onSkip: () => setIsWelcomed(false),
		},
		card: step &&
			at !== null && {
				...((doneWith && step.tells?.(kindName, doneWith)) || step.asks(kindName, randomizeName)),
				step: at + 1,
				stepCount: order.length,
				isDone: doneWith !== null,
				isOnlyTold: step.isOnlyTold,
				pointsAt: step.pointsAt,
				outlines:
					doneWith !== null && step.thenOutlines
						? () => step.thenOutlines?.(doneWith) ?? []
						: undefined,
				side: step.side,
				onNext: () => goTo(at + 1 < order.length ? at + 1 : null),
				onEnd: () => goTo(null),
			},
		start: () => {
			setOrder(ORDER);
			goTo(0);
		},
	};
};
