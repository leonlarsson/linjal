import { stepsUpTo } from "#/doc/gradients/gradientBends";
import { carriedAlong } from "#/doc/gradients/gradientCarried";
import { gazeAt, gazeOfTilt } from "#/doc/gradients/gradientGaze";
import { alongLoop, zoomedAt } from "#/doc/gradients/gradientLoop";
import { ribbonPlaces, ribbonsDrawn } from "#/doc/gradients/gradientRibbons";
import { lookedBack, trailLength } from "#/doc/gradients/gradientTrails";
import { wovenOrder } from "#/doc/gradients/gradientWeave";

import { formSizeOf } from "./formSize";
import { createLattice } from "./lattice";
import { visitorHands } from "./playPageHands";
import { pageMeetings } from "./playPageMeets";
import { pageRibbons } from "./playPageRibbons";
import { tintsOf } from "./tints";

/**
 * What a page that plays a gradient needs of the rest, each written into the page as it is.
 * So none of these may name anything outside itself.
 */
export const PLAY_PAGE_PARTS = {
	latticeOf: createLattice,
	stepsOf: stepsUpTo,
	alongOf: alongLoop,
	gazeOf: gazeAt,
	tiltedTo: gazeOfTilt,
	zoomOf: zoomedAt,
	trailOf: trailLength,
	backOf: lookedBack,
	handsOf: visitorHands,
};

/** What only a page with ribbons on it needs besides. */
export const RIBBON_PARTS = {
	lays: pageRibbons,
	placesOf: ribbonPlaces,
	along: carriedAlong,
	orderOf: wovenOrder,
	drawnOf: ribbonsDrawn,
};

/** What only a page with a second shape on it needs besides. */
export const MEETING_PARTS = {
	meets: pageMeetings,
	latticeOf: createLattice,
	tintsOf,
	formSizeOf,
};

export type TPlayPageParts = typeof PLAY_PAGE_PARTS & {
	ribbons?: typeof RIBBON_PARTS;
	meetings?: typeof MEETING_PARTS;
};
