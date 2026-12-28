import { z } from "zod";

import { newPaint, packedPaint } from "./paint";
import { SHADES } from "./ramps";

/**
 * Paint as a person or a program writes it: rows of characters and what each one stands for. It's read
 * wherever a box of paint is and packed at once, so nothing past the schema knows of it, and a document
 * is always written back packed.
 */

/** What stands for nothing. */
const EMPTY = " .";

const MarkSchema = z.union([
	/** A color and how light it is, "bloom 4" or "bloom 4.5". */
	z.string().max(80),
	z.object({
		color: z.string().min(1).max(64),
		shade: z.number().min(0).max(31).default(4),
		/** Whether the light in the picture works on it; painted by hand it's the color that was picked. */
		takesLight: z.boolean().default(false),
		/** Which way it faces when the light does, to the right and down, -1 to 1 each. */
		faces: z.tuple([z.number().min(-1).max(1), z.number().min(-1).max(1)]).default([0, 0]),
	}),
]);

const markOf = (mark: z.output<typeof MarkSchema>) => {
	if (typeof mark !== "string") {
		return mark;
	}

	const [, color = mark, shade = "4"] = /^(\S+)\s+([\d.]+)$/.exec(mark.trim()) ?? [];

	return {
		color,
		shade: Number.parseFloat(shade) || 0,
		takesLight: false,
		faces: [0, 0] as const,
	};
};

/** The widest and tallest that's written so: past this, packed. */
const MOST_ROWS = 512;

export const PaintRowsSchema = z
	.looseObject({
		x: z.number().int().min(-8192).max(8192).default(0),
		y: z.number().int().min(-8192).max(8192).default(0),
		/** From the top down, a character a pixel; a dot or a space is empty, and a short row ends early. */
		rows: z.array(z.string().max(MOST_ROWS)).min(1).max(MOST_ROWS),
		/** What each character stands for. */
		marks: z.record(z.string().length(1), MarkSchema),
	})
	.transform(({ x, y, rows, marks }, context) => {
		const width = Math.max(1, ...rows.map((row) => row.length));
		const known = new Map(Object.entries(marks).map(([name, mark]) => [name, markOf(mark)]));
		const colors = [...new Set([...known.values()].map(({ color }) => color))];
		const paint = newPaint(width, rows.length);

		for (const [name, { color, shade }] of known) {
			if (shade > SHADES - 1) {
				context.addIssue({
					code: "custom",
					path: ["marks", name],
					message: `"${color} ${shade}": a color's shades go from 0, the darkest, to ${SHADES - 1}, the lightest.`,
				});
			}
		}

		const missing = new Set<string>();
		rows.forEach((row, down) => {
			for (let across = 0; across < row.length; across++) {
				const mark = known.get(row[across]);

				if (!mark) {
					if (!EMPTY.includes(row[across])) {
						missing.add(row[across]);
					}

					continue;
				}

				const at = down * width + across;
				paint.of[at] = colors.indexOf(mark.color);
				paint.shade[at] = Math.round(mark.shade * 8);
				paint.nx[at] = Math.round(mark.faces[0] * 8);
				paint.ny[at] = Math.round(mark.faces[1] * 8);
				paint.isFixed[at] = mark.takesLight ? 0 : 1;
			}
		});

		if (missing.size > 0) {
			context.addIssue({
				code: "custom",
				path: ["marks"],
				message: `"rows" has ${[...missing].map((one) => `"${one}"`).join(", ")}, which "marks" says nothing of.`,
			});
		}

		return packedPaint(paint, colors).map((box) => ({ ...box, x: box.x + x, y: box.y + y }));
	});
