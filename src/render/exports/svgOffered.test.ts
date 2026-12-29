import { describe, expect, it } from "vitest";

import type { TFinishKind } from "#/doc/finishes/finishSchema";
import { FinishSchema } from "#/doc/finishes/finishSchema";
import { rectShape } from "#/doc/makers";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import type { TPattern } from "#/doc/patterns/patternSchema";
import { hidesSvg } from "#/doc/svg/hidesSvg";
import { docOfPicture, pictureAcross } from "#/editor/patterns/patternLink";

import { exportFormatsOf } from "./formats";

const docOf = (kind: TPattern["kind"], ...finishes: TFinishKind[]) =>
	docOfPicture(
		pictureAcross(
			{
				...DEFAULT_PATTERN,
				kind,
				size: 80,
				count: 12,
				finishes: finishes.map((one) => FinishSchema.parse({ kind: one, id: one })),
			},
			{ width: 320, height: 180 },
		),
	);

describe("where SVG is offered", () => {
	it("isn't for a pattern that would only be a picture in one", () => {
		const marbled = docOf("marbling", "grain");

		expect(hidesSvg(marbled)).toBe(true);
		expect(exportFormatsOf(marbled).map(({ id }) => id)).toEqual([
			"png",
			"pdf",
			"gif",
			"video",
			"spriteSheet",
		]);
		expect(hidesSvg(docOf("triangles"))).toBe(false);
	});

	it.each(["screen", "ascii", "pixels", "wireframe"] as const)("is once %s draws it anew", (kind) =>
		expect(hidesSvg(docOf("marbling", kind))).toBe(false),
	);

	it("is once something else is drawn beside it", () => {
		const marbled = docOf("marbling");

		expect(hidesSvg({ ...marbled, shapes: [...marbled.shapes, rectShape(0, 0, 9, 9)] })).toBe(
			false,
		);
	});
});
