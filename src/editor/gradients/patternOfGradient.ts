import { colorAt } from "#/doc/gradients/gradientRamp";
import { LONGEST_PATTERN, type TGradient } from "#/doc/gradients/gradientSchema";
import { colorSetPatch } from "#/doc/patterns/colors";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { withKind } from "#/doc/patterns/kinds/changeKind";
import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { lightnessOf } from "#/lib/color";
import { clamp } from "#/lib/math";
import type { ISize } from "#/lib/size";

import { lastPatternLink } from "../patterns/lastPattern";
import {
	DEFAULT_GRID,
	type IPatternPicture,
	patternFromLink,
	patternToLink,
	pictureAcross,
} from "../patterns/patternLink";

import { effectIn } from "./effects";
import type { IBroughtPattern } from "./gradientBrought";
import { GRADIENT_PATTERNS } from "./gradientPatterns";

/** The side of the square a pattern is made for at its usual size, in its own px. */
const USUAL_SIDE = 1300;
/** The grays the patterns to choose from are made in, which come out as how light each cell is. */
const GRAYS = ["#6f6f6f", "#9a9a9a", "#c4c4c4", "#f0f0f0"];

/** The settings of a pattern a gradient is seen through: one kind of them as it is, or a link's. */
export const patternSettingsOf = (pattern: string, size: ISize): TPatternSettings | null => {
	const kind = PATTERN_KINDS.find(({ id }) => id === pattern);

	return kind
		? withKind({ ...DEFAULT_PATTERN, seed: 7, colors: GRAYS }, kind.id)
		: (patternFromLink(pattern, pictureAcross(DEFAULT_PATTERN, size))?.settings ?? null);
};

/** How many times larger than usual a pattern's parts are, from a third to three times. */
export const patternScaleOf = (size: number) => 3 ** (size * 2 - 1);

/** The size of the picture a pattern is made for, to lie over another of a size. */
export const patternSizeFor = ({ width, height }: ISize, scale: number): ISize => {
	const by = USUAL_SIDE / scale / Math.sqrt(width * height);

	return { width: Math.round(width * by), height: Math.round(height * by) };
};

/** A gradient's colors for a pattern: as many as it has, the light ones where its own are light. */
const colorsLike = (own: string[], gradient: TGradient) => {
	const ranked = own
		.map((color, i) => ({ i, light: lightnessOf(color) }))
		.sort((one, other) => one.light - other.light)
		.map(({ i }) => i);

	return own.map((_, i) => colorAt(gradient, ranked.indexOf(i) / Math.max(own.length - 1, 1)));
};

/** The pattern a gradient is seen through in its colors, or else the one last worked on in them. */
export const patternInColorsOf = (gradient: TGradient): IPatternPicture => {
	const effect = effectIn(gradient, "pattern");
	const size = patternSizeFor(gradient, patternScaleOf(effect?.size ?? 0.5));
	const settings =
		patternSettingsOf(effect?.pattern || lastPatternLink() || GRADIENT_PATTERNS[0].id, size) ??
		DEFAULT_PATTERN;

	return pictureAcross(
		{ ...settings, ...colorSetPatch(settings, { colors: colorsLike(settings.colors, gradient) }) },
		size,
	);
};

/** The link of a pattern to be seen through, without what only a picture of its own has. */
const linkToSeeThrough = (picture: IPatternPicture) =>
	patternToLink({ ...picture, grid: DEFAULT_GRID, motion: undefined });

/** The pattern last worked on, to be seen through, or nothing where there's none, or one too large to hold. */
export const lastToSeeThrough = (gradient: TGradient) => {
	const last = lastPatternLink();
	const picture = last ? patternFromLink(last, pictureAcross(DEFAULT_PATTERN, gradient)) : null;
	const link = picture ? linkToSeeThrough(picture) : "";

	return link.length <= LONGEST_PATTERN ? link : "";
};

/** What a gradient takes over from a pattern: its colors, and the pattern to be seen through. */
export const broughtFrom = (picture: IPatternPicture): IBroughtPattern => {
	const { settings, width, height } = picture;
	const scale = USUAL_SIDE / Math.sqrt(width * height);

	return {
		link: linkToSeeThrough(picture),
		colors: settings.colors,
		width,
		height,
		// What `patternScaleOf()` makes that scale of again.
		size: clamp((Math.log(scale) / Math.log(3) + 1) / 2, 0, 1),
	};
};
