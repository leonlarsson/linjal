import { stepsUpTo } from "#/doc/gradients/gradientBends";
import { gazeAt, gazeOfTilt } from "#/doc/gradients/gradientGaze";
import { alongLoop, zoomedAt } from "#/doc/gradients/gradientLoop";
import { lookedBack, trailLength } from "#/doc/gradients/gradientTrails";

import { createLattice } from "./lattice";
import { visitorHands } from "./playPageHands";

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

export type TPlayPageParts = typeof PLAY_PAGE_PARTS;
