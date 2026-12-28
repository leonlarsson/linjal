import { z } from "zod";

import { storedColorOf } from "#/lib/cssColor";

export const VecSchema = z.tuple([z.number(), z.number()]);

/** "#rrggbb", or "#rrggbbaa" for a see-through colour. */
export const ColorSchema = z.string().regex(/^#([0-9a-f]{6}|[0-9a-f]{8})$/i);

/**
 * A pattern's colour: any text, as links have always taken it (other apps write "#fff" or a
 * name), made hex, since what a pattern blends its colours by reads nothing else. Its keyframes
 * blend as colours do (`doc/animation/animatable.ts`).
 */
export const PatternColorSchema = z.string().overwrite(storedColorOf);

/**
 * What one of a pattern's several (a hotspot, a ground) is called in its list: short, and with no
 * dot, since a keyframe's path goes through it (`heat.points.p1.x`).
 */
export const ItemIdSchema = z.string().regex(/^[\w-]{1,24}$/);

/** Each of a list has a name of its own, or a keyframe or a connection couldn't tell which. */
export const hasOwnIds = (items: { id: string }[]) =>
	new Set(items.map((one) => one.id)).size === items.length;

export const OWN_IDS = "Each needs an id of its own";
