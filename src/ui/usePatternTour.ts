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

type TTourStepId = "randomize" | "remix" | "kinds" | "change" | "take";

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
	side: "beside" | "under";
	asks: (kindName: string) => IWords;
	/** What its words name once it's done, outlined with the rest. */
	thenOutlines?: () => HTMLElement[];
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
		asks: () => ({
			title: "Press Randomize",
			text: "Each press makes a whole new pattern: another kind, other colors.",
		}),
		tells: (kindName) => ({
			title: `This one is ${kindName}`,
			text: `It's one of ${PATTERN_KINDS.length} kinds. Press again until you like one: Undo brings back the last.`,
		}),
	},
	remix: {
		id: "remix",
		pointsAt: () => marked("remix", "shuffle"),
		side: "beside",
		asks: (kindName) => ({
			title: "Now stay near it",
			text: `Remix keeps the kind, ${kindName}, and changes the rest. Shuffle, the die, keeps the look and only lays it out again.`,
		}),
		tells: (kindName, doneWith) =>
			doneWith === "shuffle"
				? {
						title: "The same look, laid out again",
						text: "Remix, beside it, changes the colors and the style too.",
					}
				: {
						title: `Still ${kindName}, remixed`,
						text: "Shuffle, the die beside it, keeps these colors and only lays it out again.",
					},
	},
	kinds: {
		id: "kinds",
		pointsAt: () => marked("kinds"),
		side: "beside",
		asks: () => ({
			title: "Or pick a kind yourself",
			text: "They're under these four tabs, each shown in the colors you have.",
		}),
		tells: (kindName) => ({
			title: `Now it's ${kindName}`,
			text: "Just below are ready-made examples of it, to start from instead.",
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
			text: "Drag a slider, or pick other colors. The picture follows.",
		}),
		tells: () => ({
			title: "It's yours now",
			text: "Want more? All has every other setting, and Animate sets it moving.",
		}),
	},
	take: {
		id: "take",
		pointsAt: () => marked("take"),
		side: "under",
		asks: () => ({
			title: "Take it with you",
			text: "Export saves it as a picture, or as a video if it moves. Copy link sends it to someone as it is.",
		}),
	},
};

/** Someone with nothing in hand starts with a throw; one who brought a pattern, with that. */
const ORDER: TTourStepId[] = ["randomize", "remix", "kinds", "change", "take"];
const ORDER_FOR_ONE_BROUGHT: TTourStepId[] = ["remix", "change", "kinds", "randomize", "take"];

interface IPatternTourOptions {
	settings: TPatternSettings;
	/** Never in the generator before, and here on their own: it's offered, once. */
	isNewcomer: boolean;
	/** They came with a pattern picked on another page of the site. */
	hasBrought: boolean;
}

/**
 * The tour of the pattern generator: a few things to do, on one's own pattern, each done when the
 * pattern changes by the control it's about. It's offered once, and started again from About.
 */
export const usePatternTour = ({ settings, isNewcomer, hasBrought }: IPatternTourOptions) => {
	// How they came is asked once: it may be gone from the address at the next render.
	const [order, setOrder] = useState(hasBrought ? ORDER_FOR_ONE_BROUGHT : ORDER);
	const [at, setAt] = useState<number | null>(() => (isNewcomer && !wasToured() ? 0 : null));
	const [doneWith, setDoneWith] = useState<string | null>(null);
	const step = at === null ? null : STEPS[order[at]];
	const isOn = step !== null;
	useEffect(() => {
		if (isOn) {
			rememberToured();
		}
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
		card: step &&
			at !== null && {
				...((doneWith && step.tells?.(kindName, doneWith)) || step.asks(kindName)),
				step: at + 1,
				stepCount: order.length,
				isDone: doneWith !== null,
				pointsAt: step.pointsAt,
				alsoOutlines: doneWith === null ? undefined : step.thenOutlines,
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
