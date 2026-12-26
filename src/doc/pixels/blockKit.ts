/**
 * All there is to know about blocks, as one thing: hundreds of recipes, so it's only fetched when a
 * picture holds one or someone wants to place one (`blockLoader.ts`). Nothing else imports any of it.
 */
export type { IBlockImage, IBlockRecipe, TSets, TSetting } from "./block";
export { isLightOn, lightSwitchOf, lightTurned } from "./blockLight";
export { COLORS, cardOf, colorInWords, nameOfVersion, versionOfName } from "./cards";
export { problemsOfUse } from "./checkBlock";
export { BLOCK_GROUPS, blockOf } from "./library";
export {
	buildAhead,
	buildHere,
	drawLook,
	imageOfPlaced,
	imageToShow,
	isReady,
	keepBuilt,
	keyIfUnbuilt,
	makeOneAhead,
	movesByItself,
	onlySways,
	type TBlockLook,
	whenBuilt,
} from "./placed";
export {
	colorOfText,
	heldOf,
	idleSettingsOf,
	PLAIN,
	settingsOf,
	shadeOfTone,
	valuesOfPlaced,
	versionsOf,
} from "./settings";
