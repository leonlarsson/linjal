import { newId } from "#/doc/ids";
import { makeGroup, newShapeOf } from "#/doc/makers";
import type { TOneLine } from "#/doc/patterns/oneLine/lineBends";
import type { TStretch } from "#/doc/patterns/oneLine/lineDashes";
import type { TLookAt } from "#/doc/patterns/oneLine/lineLook";
import { type IPatternMade } from "#/doc/patterns/shared/patternMade";
import { type TShape } from "#/doc/schema/shape";
import { shade } from "#/lib/color";
import { type TVec } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { circlesOf } from "../shared/markShapes";
import { middleOf } from "../shared/outlines";
import { backdropOf, NO_STROKE, outlinesParts } from "../shared/outlinesShape";
import { markColorsOf } from "../shared/shares";

import { dashesIn } from "./lineDashes";
import { drawnPartOf, FULLEST, lookOf } from "./lineLook";
import { drawnParts, isWholeRing, laidIn, lineShape, type TCap, underRuns } from "./lineRuns";
import { lineOf, spotAlong } from "./oneLineCourse";

/**
 * One line: a single unbroken line that fills the picture and never crosses itself.
 * Where it lies is worked out in `patternOneLineCourse.ts`.
 */

type TCompanion = TOneLine["companions"][number];

const COMPANIONS = {
	inline: { name: "Inline", colorOf: ([ground]: string[], _: string) => ground },
	casing: { name: "Casing", colorOf: (_: string[], mark: string) => mark },
	shadow: { name: "Shadow", colorOf: ([ground]: string[], _: string) => shade(ground, -0.28) },
	track: { name: "Track", colorOf: (_: string[], mark: string) => mark },
};

export const oneLineIn = (options: TPattern): IPatternMade => {
	const { colors, oneLine, lineEnds, lineStyle, lineOpacity } = options;
	const group = makeGroup("One line");
	const groups = [group];
	const line = lineOf(options);
	const look = lookOf(options, line);
	const [from, to] = drawnPartOf(oneLine).map((share) => share * line.length) as TStretch;
	const fadedAsOne = (name: string, shapes: TShape[], opacity: number): TShape[] => {
		if (opacity === 1 || shapes.length === 1) {
			return shapes.map((shape) => ({ ...shape, opacity }));
		}

		const inner = makeGroup(name, { parentId: group.id, opacity });
		groups.push(inner);

		return shapes.map((shape) => ({ ...shape, groupId: inner.id }));
	};
	const withEnds = (
		shape: TShape,
		cap: TCap,
		[start, end]: TStretch,
		lookAt: TLookAt,
		{ by = 0, dots = [] }: { by?: number; dots?: TOneLine["endDots"] } = {},
	): TShape[] => {
		const isRing = line.isClosed && start <= 0 && end >= line.length;
		const isCut = cap !== shape.stroke.cap;

		if (isRing || !shape.stroke.enabled) {
			return [shape];
		}

		const ends = [start, end].flatMap((far, index) => {
			const own = index === 0 ? "start" : "end";
			const dotSize = dots
				.filter(({ at }) => at === "both" || at === own)
				.reduce((most, { size }) => Math.max(most, size), 0);

			if (!isCut && dotSize === 0) {
				return [];
			}

			const { at, out, room, place, share } = spotAlong(line, far);
			const { color, width } = lookAt(share, place, room, out);
			const [middle, half]: [TVec, number] = [[at[0] + by, at[1] + by], width / 2];
			const isSquare = isCut && cap === "square" && room * FULLEST * dotSize <= width;
			const [fx, fy] =
				index === 0 ? [-out[0] * half, -out[1] * half] : [out[0] * half, out[1] * half];
			const cornerOf = (on: number, side: number): TVec => [
				middle[0] + fx * on - fy * side,
				middle[1] + fy * on + fx * side,
			];

			return newShapeOf({
				name: index === 0 ? "Start" : "End",
				...(isSquare
					? outlinesParts([
							[cornerOf(-0.1, -1), cornerOf(1, -1), cornerOf(1, 1), cornerOf(-0.1, 1)],
						])
					: circlesOf([
							{ at: middle, radius: Math.max(isCut ? half : 0, (room * FULLEST * dotSize) / 2) },
						])),
				origin: middleOf(options.box),
				fill: { kind: "solid", color },
				stroke: NO_STROKE,
			} as Partial<TShape>);
		});

		return [shape, ...ends];
	};

	const finest = line.square * line.finest;
	const narrowest = finest * line.roomShare;
	const { stretches, isDotted } = dashesIn(
		options,
		[from, to],
		line,
		Math.min(look.plainWidth(finest), narrowest * FULLEST),
		narrowest,
	);
	// Dashes are flat and lines round unless something else is asked for; a dot is always round.
	const cap: TCap =
		isDotted || lineEnds === "round" || (lineEnds === "auto" && lineStyle === "solid")
			? "round"
			: lineEnds === "square"
				? "square"
				: "butt";
	const isDashed = lineStyle !== "solid";
	const laid = laidIn(line, stretches, look.at, look.step, isDashed);
	// Where its color changes on its way it's cut flat, and its ends are put on after.
	// Round ends lying over each other all along it would show as beads.
	const isJoined = look.isManyColored && !isDashed;
	const drawn = lineShape(options, "Line", isJoined ? "butt" : cap, drawnParts(line, laid));
	// A shape has one glow, so the line carries the last.
	const glowing = oneLine.glows
		.filter(({ strength, reach }) => strength > 0 && reach > 0)
		.map(
			({ strength, reach }, index, { length }): TShape => ({
				...drawn,
				...(index < length - 1 && { id: newId(), name: "Glow" }),
				glow: { enabled: true, color: null, radius: reach, strength },
			}),
		);
	const glowsUnder = glowing.slice(0, -1);
	const lit = glowing.at(-1) ?? drawn;
	const beneath = isJoined
		? drawnParts(
				line,
				laid.map((runs) => underRuns(runs, isWholeRing(line, runs))),
			)
		: null;
	const lines = fadedAsOne(
		"Line",
		[
			...glowsUnder,
			...(beneath ? [lineShape(options, "Under the line", "butt", beneath)] : []),
			...withEnds(lit, cap, [from, to], look.at, { dots: oneLine.endDots }),
		],
		lineOpacity,
	);

	const mark = options.lineColor ?? markColorsOf(colors)[0];
	const companionOf = ({ style, width, strength }: TCompanion): TShape[] => {
		if (strength === 0) {
			return [];
		}

		const { name, colorOf } = COMPANIONS[style];
		const color = colorOf(colors, mark);
		const lookAt: TLookAt = (share, place, room, way) => {
			const own = look.at(share, place, room, way).width;
			const wide =
				style === "casing" ? own + (room - own) * width : style === "shadow" ? own : own * width;

			return { color, width: Math.max(wide, 0.1), pulse: 0 };
		};
		const stretch: TStretch = style === "track" ? [0, line.length] : [from, to];
		const by = style === "shadow" ? line.square * width * 0.5 : 0;
		const parts = drawnParts(line, laidIn(line, [stretch], lookAt, look.step, false));
		const shape = lineShape(options, name, "round", parts, by);

		return fadedAsOne(name, withEnds(shape, "round", stretch, lookAt, { by }), strength);
	};
	const under = oneLine.companions.filter(({ style }) => style !== "inline").flatMap(companionOf);
	const over = oneLine.companions.filter(({ style }) => style === "inline").flatMap(companionOf);

	return {
		shapes: [backdropOf(options, group.id), ...under, ...lines, ...over].map((shape) =>
			shape.groupId ? shape : { ...shape, groupId: group.id },
		),
		groups,
	};
};
