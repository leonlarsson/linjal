import { z } from "zod";

import { PatternSchema } from "../patterns/patternSchema";

import { AnimationSchema, EffectSchema } from "./animation";
import { BlendSchema } from "./look";
import { FollowSchema, ShapeSchema, TransformSchema } from "./shape";
import { ColorSchema } from "./values";

/**
 * The document: everything that is drawn, exported or animated. It's plain JSON, checked by
 * these schemas, and the single source of truth: the editor's own state (what's selected, the
 * view, the playhead) never goes in here.
 */

export const DOC_VERSION = 1;

export const BackgroundSchema = z.object({
	color: ColorSchema.default("#07080b"),
	/** No background at all: exports keep it see-through. */
	isTransparent: z.boolean().default(false),
	/** A pattern drawn over the colour, as part of the picture. */
	pattern: z.enum(["none", "grid", "dots", "hexagons", "triangles"]).default("none"),
	patternColor: ColorSchema.default("#2ff0b422"),
	/** The size of one cell. */
	patternSize: z.number().min(2).max(500).default(24),
	patternLineWidth: z.number().min(0.1).max(20).default(1),
});

export type TBackground = z.output<typeof BackgroundSchema>;

/**
 * The name a track gives as its `shapeId` when its keyframes are the document's own: a setting
 * of the background, by its path (`background.patternSize`).
 */
export const DOCUMENT_ID = "document";

/** The document as what a track keyframes: its own settings, under the name its tracks use. */
export interface IDocOwner {
	id: typeof DOCUMENT_ID;
	background: TBackground;
}

export const docOwnerOf = (doc: { background: TBackground }): IDocOwner => ({
	id: DOCUMENT_ID,
	background: doc.background,
});

export const GroupSchema = z.object({
	id: z.string(),
	name: z.string().default("Group"),
	/** The group it's in, or null at the top of the list. */
	parentId: z.string().nullable().default(null),
	/** Its bottom shape is a mask: everything above it in the group shows only inside that shape. */
	isClipped: z.boolean().default(false),
	/** How much of the group shows, as one thing: its shapes don't show through each other. */
	opacity: z.number().min(0).max(1).default(1),
	/** How the group as a whole mixes with what's under it. */
	blend: BlendSchema.default("normal"),
	/**
	 * Where the group as one is moved, turned and resized from where its shapes are, around the
	 * middle of everything in it. At rest it does nothing; keyframes animate it.
	 */
	transform: TransformSchema.prefault({}),
	/**
	 * Effects on the group as one: it turns, grows and fades around its own middle. The
	 * effects that work on points or strokes are taken by each of its shapes.
	 */
	effects: z.array(EffectSchema).default([]),
	/** The line the group as one rides, if any: its middle is carried along that line. */
	follow: FollowSchema.nullable().default(null),
	/**
	 * The settings its shapes were generated from, when it's a pattern: making it again
	 * replaces everything in it but a clipped group's mask.
	 */
	pattern: PatternSchema.nullable().default(null),
});

export type TGroup = z.output<typeof GroupSchema>;

/**
 * A guide: a line across the whole canvas to line things up with and snap to. It's the
 * editor's own mark, never part of the picture, so no export shows it.
 */
export const GuideSchema = z.object({
	id: z.string(),
	/** Which way the line runs: a horizontal one lies at a height, a vertical one at a distance across. */
	axis: z.enum(["horizontal", "vertical"]),
	/** Where it is on the artboard, in px from the top for a horizontal one, from the left for a vertical. */
	position: z.number(),
});

export type TGuide = z.output<typeof GuideSchema>;

export const DocSchema = z.object({
	version: z.literal(DOC_VERSION).default(DOC_VERSION),
	id: z.string(),
	name: z.string().default("Untitled"),
	/** The artboard: what exports show. */
	width: z.number().min(1).max(8192).default(512),
	height: z.number().min(1).max(8192).default(512),
	background: BackgroundSchema.prefault({}),
	/** Bottom first: later shapes are drawn on top. */
	shapes: z.array(ShapeSchema).default([]),
	/** The groups shapes name with `groupId`. */
	groups: z.array(GroupSchema).default([]),
	animation: AnimationSchema.prefault({}),
	/** Colours kept with the document, offered wherever a colour is picked. */
	palette: z.array(ColorSchema).default([]),
	/** Lines to line things up with, drawn by the editor only. */
	guides: z.array(GuideSchema).default([]),
});

export type TDoc = z.output<typeof DocSchema>;
