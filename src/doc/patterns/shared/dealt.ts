import type { TPatternSettings } from "#/doc/patterns/patternSchema";

interface IDealt {
	group: keyof TPatternSettings;
	/** The switch that says they're laid out by the kind, and the list they're in once they aren't. */
	deals: string;
	list: string;
	goesByStyle: boolean;
	goesByCount: boolean;
}

const DEALT: Partial<Record<TPatternSettings["kind"], IDealt>> = {
	pixelLand: {
		group: "pixelLand",
		deals: "dealsThings",
		list: "things",
		goesByStyle: true,
		goesByCount: true,
	},
	spectrogram: {
		group: "spectrogram",
		deals: "dealsVoices",
		list: "voices",
		goesByStyle: true,
		goesByCount: false,
	},
	scanlines: {
		group: "scanlines",
		deals: "dealsPictures",
		list: "pictures",
		goesByStyle: true,
		goesByCount: false,
	},
	blackHole: {
		group: "blackHole",
		deals: "dealsHoles",
		list: "holes",
		goesByStyle: true,
		goesByCount: false,
	},
	folded: {
		group: "folded",
		deals: "dealsScreens",
		list: "screens",
		goesByStyle: true,
		goesByCount: false,
	},
	wireframe: {
		group: "wireframe",
		deals: "dealsThings",
		list: "things",
		goesByStyle: true,
		goesByCount: false,
	},
	splitColor: {
		group: "split",
		deals: "dealsFigures",
		list: "figures",
		goesByStyle: false,
		goesByCount: false,
	},
	flux: {
		group: "flux",
		deals: "dealsParts",
		list: "parts",
		goesByStyle: true,
		goesByCount: false,
	},
	carved: {
		group: "carved",
		deals: "dealsPillars",
		list: "pillars",
		goesByStyle: false,
		goesByCount: false,
	},
	lightBars: {
		group: "lightBars",
		deals: "dealsRows",
		list: "rows",
		goesByStyle: true,
		goesByCount: false,
	},
	glassLights: {
		group: "glassLights",
		deals: "dealsPieces",
		list: "pieces",
		goesByStyle: true,
		goesByCount: true,
	},
	ascii: {
		group: "ascii",
		deals: "dealsScenes",
		list: "scenes",
		goesByStyle: true,
		goesByCount: false,
	},
	readouts: {
		group: "readouts",
		deals: "dealsCards",
		list: "cards",
		goesByStyle: true,
		goesByCount: true,
	},
	figures: {
		group: "figures",
		deals: "dealsCards",
		list: "cards",
		goesByStyle: true,
		goesByCount: true,
	},
};

/** Whether what a pattern lays out by itself is someone's own by now. */
export const hasOwnThings = (settings: TPatternSettings) => {
	const dealt = DEALT[settings.kind];

	return !!dealt && (settings[dealt.group] as Record<string, unknown>)[dealt.deals] === false;
};

/** The change that has the kind lay them out by itself again; none while it does. */
export const dealtAnew = (
	settings: TPatternSettings,
	by?: "goesByStyle" | "goesByCount",
): Partial<TPatternSettings> => {
	const dealt = DEALT[settings.kind];

	if (!dealt || !hasOwnThings(settings) || (by && !dealt[by])) {
		return {};
	}

	return {
		[dealt.group]: { ...(settings[dealt.group] as object), [dealt.deals]: true, [dealt.list]: [] },
	};
};
