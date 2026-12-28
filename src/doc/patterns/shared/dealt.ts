import { type TPattern } from "#/doc/patterns/patternSchema";

/**
 * The things a kind lays out by itself, from its style and its seed, until someone moves or
 * changes one: from then on all of them are that person's own, in a list. What says how they're
 * laid out would then do nothing, so changing it lets go of that list, and they're laid out anew
 * (Undo brings the list back).
 */

type TSettings = Omit<TPattern, "box">;

interface IDealt {
	/** Where its settings are, among a pattern's. */
	group: keyof TSettings;
	/** The switch that says they're laid out by the kind, and the list they're in once they aren't. */
	deals: string;
	list: string;
	/** Another style lays them out another way. */
	goesByStyle: boolean;
	/** Its count is how many of them there are. */
	goesByCount: boolean;
}

const DEALT: Partial<Record<TSettings["kind"], IDealt>> = {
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
	splitColor: {
		group: "split",
		deals: "dealsFigures",
		list: "figures",
		// Its styles are ways to draw the same figures.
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
export const hasOwnThings = (settings: TSettings) => {
	const dealt = DEALT[settings.kind];

	return !!dealt && (settings[dealt.group] as Record<string, unknown>)[dealt.deals] === false;
};

/** The change that has the kind lay them out by itself again; none while it does. */
export const dealtAnew = (
	settings: TSettings,
	by?: "goesByStyle" | "goesByCount",
): Partial<TSettings> => {
	const dealt = DEALT[settings.kind];

	if (!dealt || !hasOwnThings(settings) || (by && !dealt[by])) {
		return {};
	}

	return {
		[dealt.group]: { ...(settings[dealt.group] as object), [dealt.deals]: true, [dealt.list]: [] },
	};
};
