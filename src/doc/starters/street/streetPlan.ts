import { WIDTH_PROFILES } from "#/doc/geometry/widthProfiles";
import { mixColors } from "#/lib/color";
import { type TVec } from "#/lib/math";

import { newEffect } from "../../animation/effects";
import type { TEffect, TEffectKind } from "../../schema/animation";
import { facing, glow, metreAt, parts, spot, stroke } from "../streetKit";

export const PINK = "#ff3d9a";

export const CYAN = "#22e0ff";

export const AMBER = "#ffb020";

export const RED = "#ff3b30";

export const VIOLET = "#9b6bff";

export const GREEN = "#5dff8f";

export const WARM = "#ffb15c";

export const PAPER = "#fff1d6";

export const INK = "#06070d";

export const DURATION = 8;

export const LEFT_WALL = -3.3;

export const RIGHT_WALL = 2.63;

export const CORNER = 1.2;

export const profile = (id: string) => WIDTH_PROFILES.find((each) => each.id === id)?.stops ?? [];

export const effect = (kind: TEffectKind, rest: Partial<TEffect> = {}): TEffect => ({
	...newEffect(kind),
	...rest,
});

export const scaleShare = (depth: number) => 1 / (1 + depth);

export const tube = (
	name: string,
	lines: TVec[][],
	color: string,
	width: number,
	isClosed = false,
) =>
	parts(name, lines, isClosed, {
		stroke: stroke(mixColors(color, "#ffffff", 0.72), width),
		glow: glow(color, width * 4 + 5, 2.6),
	});

export const front = (left: number, right: number, bottom: number, top: number) =>
	facing(left, right, bottom, top, CORNER);

export const corner = (x: number, y: number) => spot(x, y, CORNER);

export const sag = (from: TVec, to: TVec, drop: number, count = 8): TVec[] =>
	Array.from({ length: count + 1 }, (_, i): TVec => {
		const t = i / count;

		return [
			from[0] + (to[0] - from[0]) * t,
			from[1] + (to[1] - from[1]) * t + Math.sin(t * Math.PI) * drop,
		];
	});

export const STALL = 0.56;

export const stall = (x: number, y: number) => spot(x, y, STALL);

export const stallBox = (left: number, right: number, bottom: number, top: number) =>
	facing(left, right, bottom, top, STALL);

export const stallLeft = -3.02;

export const stallRight = -0.86;

export const m = metreAt(STALL);

export const roofLeft = stallLeft - 0.18;

export const roofRight = stallRight + 0.18;

export const CROSSING = 5.6;
