import { z } from "zod";

import { SpeedSchema } from "#/doc/animation/speed";
import { ColorSchema, hasOwnIds, ItemIdSchema, OWN_IDS } from "#/doc/schema/values";

/** What a gradient can be shaped as. */
export const GRADIENT_SHAPES = [
	"drape",
	"mercury",
	"ink",
	"ember",
	"haze",
	"orbit",
	"veil",
	"fade",
	"bloom",
	"shore",
	"pleats",
	"strands",
	"dunes",
	"beams",
	"aurora",
	"pool",
	"crystal",
	"petals",
	"bubbles",
	"smoke",
	"relief",
	"pearls",
	"shell",
	"mesh",
	"turbine",
	"sunburst",
	"carafe",
	"sheets",
	"cords",
	"clouds",
	"ring",
	"echo",
	"strata",
	"plume",
	"gleam",
	"nacre",
	"filament",
	"whirl",
	"globe",
	"cellophane",
	"cocoon",
	"delta",
	"lens",
	"fringe",
] as const;

export type TGradientShape = (typeof GRADIENT_SHAPES)[number];

export const MOST_COLORS = 8;
export const MOST_BENDS = 40;
/** The most places a stir goes through between its ends. */
export const MOST_PATH = 120;
/** The most places a mesh has a color in: a hand takes hold of them as it does of bends. */
export const MOST_SPOTS = MOST_BENDS;
/** The most gradients one loop goes through. */
export const MOST_IN_LOOP = 6;

/** A place in the picture's own units, from its middle and up (`unitsOf()`): far past the widest there is. */
export const FARTHEST_PLACE = 1000;
const place = z.number().min(-FARTHEST_PLACE).max(FARTHEST_PLACE);

/** The longest link a pattern a gradient is seen through can have. */
export const LONGEST_PATTERN = 20_000;

const share = (unsaid: number) => z.number().min(0).max(1).default(unsaid);

const GradientColorSchema = z.object({
	id: ItemIdSchema,
	color: ColorSchema,
	/** Where on the way from dark to light it is, 0 to 1. */
	at: z.number().min(0).max(1),
	/** Whether it stays when the gradient gets other colors; unsaid it doesn't, so links needn't say it of each. */
	isKept: z.boolean().optional(),
});

export type TGradientColor = z.output<typeof GradientColorSchema>;

/** One color of a mesh: where it is, before the picture is moved, turned and sized, and how far it reaches. */
const GradientSpotSchema = z.object({
	id: ItemIdSchema,
	x: place,
	y: place,
	/** Which color: where on the way from dark to light. */
	tone: share(0.5),
	reach: z.number().min(0.03).max(3).default(0.6),
});

export type TGradientSpot = z.output<typeof GradientSpotSchema>;

/**
 * What a hand does to the picture.
 * It pulls, turns and sizes one place, stirs it as if it were liquid, combs all of it, or drops color into it.
 */
export const BEND_KINDS = ["pull", "stir", "comb", "drop"] as const;

export type TBendKind = (typeof BEND_KINDS)[number];

/**
 * Where the picture was taken hold of, and what was done to it there.
 * What was at `x`, `y` is now at `toX`, `toY`, turned and grown, and less so the farther from it.
 */
const GradientBendSchema = z.object({
	id: ItemIdSchema,
	kind: z.enum(BEND_KINDS).default("pull"),
	x: place,
	y: place,
	toX: place,
	toY: place,
	/** Where a stir went on its way there. */
	path: z
		.array(z.tuple([place, place]))
		.max(MOST_PATH)
		.default([]),
	/** How far round it the picture goes along, how far apart a comb's teeth are, or how large a drop is. */
	reach: z.number().min(0.03).max(3).default(0.7),
	/** In degrees. */
	turn: z.number().min(-720).max(720).default(0),
	/** How many times larger what's there is. */
	growth: z.number().min(0.2).max(5).default(1),
	/** Which color a drop is: where on the way from dark to light. */
	tone: share(0),
});

export type TGradientBend = z.output<typeof GradientBendSchema>;

export const MOST_RIBBONS = 8;
export const MOST_LETTERS = 40;

/** A ribbon of silk over the picture, along a way a hand drew. */
const GradientRibbonSchema = z.object({
	id: ItemIdSchema,
	path: z
		.array(z.tuple([place, place]))
		.min(2)
		.max(MOST_PATH),
	/** Whether its end goes on into its beginning. */
	isClosed: z.boolean().default(false),
	/** What it writes along its way; without, it's a plain ribbon. */
	text: z.string().max(MOST_LETTERS).default(""),
	/** Half of how wide it is where it lies flat. */
	width: z.number().min(0.03).max(1).default(0.17),
	/** Which color it mostly is: where on the way from dark to light. */
	tone: share(0.5),
	/** How much it turns over along its way. */
	twist: share(0.5),
});

export type TGradientRibbon = z.output<typeof GradientRibbonSchema>;

/** What lies over a gradient, or changes how it's seen. */
export const GRADIENT_EFFECTS = [
	"flutes",
	"rings",
	"frost",
	"fisheye",
	"mirrors",
	"halo",
	"prism",
	"bands",
	"dots",
	"edges",
	"pattern",
	"depth",
	"lamps",
	"trails",
	"streaks",
	"stars",
	"pixels",
	"dither",
	"focus",
	"rain",
	"strayLight",
	"rays",
	"downpour",
	"puddle",
] as const;

export type TGradientEffectKind = (typeof GRADIENT_EFFECTS)[number];

export const MOST_LAMPS = 4;

/** A lamp over the picture. */
const GradientLampSchema = z.object({
	id: ItemIdSchema,
	x: place.default(-0.4),
	y: place.default(0.4),
	color: ColorSchema.default("#ffd19a"),
	brightness: share(0.6),
	/** How far from it its light has mostly gone. */
	reach: z.number().min(0.1).max(3).default(0.9),
	/** How far it swings to each side as the gradient plays. */
	swing: share(0.4),
});

export type TGradientLamp = z.output<typeof GradientLampSchema>;

/** The most places one effect is at: a list all the same, for one that's at several some day. */
export const MOST_EFFECT_PLACES = 1;

/** Where on the picture an effect is, for one that's somewhere: what's sharp, or where rays come from. */
const EffectPlaceSchema = z.object({
	id: ItemIdSchema,
	x: place.default(0),
	y: place.default(0),
});

export type TEffectPlace = z.output<typeof EffectPlaceSchema>;

const GradientEffectSchema = z.object({
	id: ItemIdSchema,
	kind: z.enum(GRADIENT_EFFECTS),
	/** How much of it there is; below nothing is the other way round, for what has one. */
	amount: z.number().min(-1).max(1).default(0.5),
	/** How large each part of it is, or how far it reaches. */
	size: share(0.5),
	/** In degrees. */
	angle: z.number().min(-180).max(180).default(0),
	/** The pattern whose cells it's seen through, as a pattern's link holds it. */
	pattern: z
		.string()
		.regex(/^[\w-]*$/)
		.max(LONGEST_PATTERN)
		.default(""),
	/** What it's lit by, for one with lamps. */
	lamps: z.array(GradientLampSchema).max(MOST_LAMPS).refine(hasOwnIds, OWN_IDS).default([]),
	/** What else there is to set on it: each effect says what that is (`gradientEffects.ts`). */
	trait: share(0.5),
	/** How fast it goes beside the gradient, for one that keeps time of its own. */
	speed: z.number().min(0.25).max(4).default(1),
	places: z.array(EffectPlaceSchema).max(MOST_EFFECT_PLACES).refine(hasOwnIds, OWN_IDS).default([]),
	/** Whether what's sharp is all along a line through its place. */
	isLine: z.boolean().default(false),
});

export type TGradientEffect = z.output<typeof GradientEffectSchema>;

/**
 * How a second shape meets the gradient's own.
 * It lies over it, is under it as a form is under cloth, throws its light on it, or melts into it.
 */
export const MEETINGS = ["over", "under", "light", "melt"] as const;

export type TMeeting = (typeof MEETINGS)[number];

/** The most shapes a gradient has beside its own. */
export const MOST_MORE_SHAPES = 1;

/** Another shape in the same picture, which goes along with all that's done to the first. */
const SecondShapeSchema = z.object({
	id: ItemIdSchema,
	shape: z.enum(GRADIENT_SHAPES).default("mercury"),
	seed: z.number().int().min(0).max(1e9).default(1),
	/** How large it is and which way up, against the first. */
	size: z.number().min(0.25).max(4).default(1),
	turn: z.number().min(-180).max(180).default(0),
	meets: z.enum(MEETINGS).default("over"),
	/** How much of it there is; at none it's the first shape alone. */
	amount: share(0.6),
});

export type TSecondShape = z.output<typeof SecondShapeSchema>;

/** What a gradient looks like, whatever its size. */
const LOOK = {
	/** How fast it moves. One by itself plays that much sooner; in a loop each has its own, and as long as before. */
	speed: SpeedSchema.default(1),
	/** How long it has in a loop, beside the others there: at 2 twice as long as one at 1. */
	stay: z.number().min(0.001).max(1000).default(1),
	shape: z.enum(GRADIENT_SHAPES).default("drape"),
	seed: z.number().int().min(0).max(1e9).default(1),
	colors: z.array(GradientColorSchema).min(2).max(MOST_COLORS).refine(hasOwnIds, OWN_IDS),
	/** The shapes in the picture beside its own. */
	moreShapes: z
		.array(SecondShapeSchema)
		.max(MOST_MORE_SHAPES)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** Where the colors of a mesh are; with none they're laid out by the seed. */
	spots: z.array(GradientSpotSchema).max(MOST_SPOTS).refine(hasOwnIds, OWN_IDS).default([]),
	/**
	 * How one color becomes the next: evenly to the eye, as light does, or with hardly a blend.
	 * Or by the hues between them, so far ones never go gray in the middle.
	 */
	blend: z.enum(["even", "light", "crisp", "rich"]).default("even"),
	/** The view of it: how large, which way up, and how far it was moved. */
	size: z.number().min(0.25).max(4).default(1),
	turn: z.number().min(-180).max(180).default(0),
	shiftX: z.number().min(-20).max(20).default(0),
	shiftY: z.number().min(-20).max(20).default(0),
	softness: share(0.4),
	/** How much it curls and folds. */
	folds: share(0.5),
	/** How much there is in it to look at up close. */
	detail: share(0.4),
	/** How strong its highlights are. */
	light: share(0.6),
	/** How much of a rainbow its highlights have in them, as a soap film does. */
	film: share(0),
	bends: z.array(GradientBendSchema).max(MOST_BENDS).refine(hasOwnIds, OWN_IDS).default([]),
	ribbons: z.array(GradientRibbonSchema).max(MOST_RIBBONS).refine(hasOwnIds, OWN_IDS).default([]),
	effects: z
		.array(GradientEffectSchema)
		.max(GRADIENT_EFFECTS.length)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	grain: share(0.2),
	exposure: z.number().min(-1).max(1).default(0),
	contrast: z.number().min(-1).max(1).default(0),
	saturation: z.number().min(-1).max(1).default(0),
	/** In degrees. */
	hue: z.number().min(-180).max(180).default(0),
	/** How much stronger its colors are on a screen that has stronger ones, and in a picture for those. */
	vividness: share(0),
	/** How much of what's dark is black altogether, where a screen that lights each dot by itself is off. */
	blackness: share(0),
	/** How far it sways as it plays. */
	sway: share(0.5),
	/** How much of what hands did is taken back halfway through the loop, and done again by its end. */
	rewind: share(0),
	/** How far it goes into itself as it plays, or below nothing out of itself. */
	zoom: z.number().min(-1).max(1).default(0),
};

/** How long a loop is as it comes, and the longest it can be, in seconds. */
export const USUAL_LOOP = 12;
export const LONGEST_LOOP = 240;

export const GradientSchema = z.object({
	width: z.number().int().min(16).max(16384).default(1920),
	height: z.number().int().min(16).max(16384).default(1200),
	...LOOK,
	/** Whether it has the sky's colors at the hour it's looked at, in place of its own. */
	followsDay: z.boolean().default(false),
	/** How many seconds until it's back where it began. */
	loopSeconds: z.number().min(2).max(LONGEST_LOOP).default(USUAL_LOOP),
	/** Those the loop goes on through, in turn, before it's back at this one. */
	others: z
		.array(z.object({ id: ItemIdSchema, ...LOOK }))
		.max(MOST_IN_LOOP - 1)
		.refine(hasOwnIds, OWN_IDS)
		.default([]),
	/** Which of the loop this one is, as they're shown in a row: the one in hand is always this one. */
	place: z
		.number()
		.int()
		.min(0)
		.max(MOST_IN_LOOP - 1)
		.default(0),
});

export type TGradient = z.output<typeof GradientSchema>;
