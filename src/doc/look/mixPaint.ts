import { mixColors } from "#/lib/color";
import { lerp } from "#/lib/math";

import { type TGradientStop, type TPaint } from "../schema/paint";

import { hasStops, type TStopsPaint } from "./paint";

/**
 * A paint part of the way from one to another, for keyframes. Two of a kind blend part by
 * part; a colour and a gradient blend as if the colour were a gradient of one colour; anything
 * else has no in-between and changes over at the second keyframe.
 */

type TGradient = TStopsPaint;

/** A gradient's colour at a place along it. */
const colorAlong = (stops: TGradientStop[], offset: number) => {
	const sorted = [...stops].sort((a, b) => a.offset - b.offset);

	if (offset <= sorted[0].offset) {
		return sorted[0].color;
	}

	for (let i = 1; i < sorted.length; i++) {
		if (offset <= sorted[i].offset) {
			const span = sorted[i].offset - sorted[i - 1].offset;

			return span > 0
				? mixColors(sorted[i - 1].color, sorted[i].color, (offset - sorted[i - 1].offset) / span)
				: sorted[i].color;
		}
	}

	return sorted[sorted.length - 1].color;
};

const mixStops = (from: TGradientStop[], to: TGradientStop[], t: number): TGradientStop[] => {
	if (from.length === to.length) {
		return from.map((stop, i) => ({
			offset: lerp(stop.offset, to[i].offset, t),
			color: mixColors(stop.color, to[i].color, t),
		}));
	}

	// A different number of stops: the one with more keeps its places, the other is read there.
	const places = (from.length > to.length ? from : to).map((stop) => stop.offset);

	return places.map((offset) => ({
		offset,
		color: mixColors(colorAlong(from, offset), colorAlong(to, offset), t),
	}));
};

const mixOptionalColors = (from: string | null, to: string | null, t: number) => {
	if (from === null || to === null) {
		// Fading in from nothing, or out to it.
		const known = from ?? to;

		return known === null
			? null
			: mixColors(from ?? `${known.slice(0, 7)}00`, to ?? `${known.slice(0, 7)}00`, t);
	}

	return mixColors(from, to, t);
};

const asGradient = (color: string, like: TGradient): TGradient => ({
	...like,
	stops: like.stops.map((stop) => ({ ...stop, color })),
});

export const mixPaints = (from: TPaint, to: TPaint, amount: number): TPaint => {
	const t = Math.min(Math.max(amount, 0), 1);

	if (from.kind === "solid" && to.kind === "solid") {
		return { kind: "solid", color: mixColors(from.color, to.color, t) };
	}

	if (from.kind === "solid" && hasStops(to)) {
		return mixPaints(asGradient(from.color, to), to, t);
	}

	if (hasStops(from) && to.kind === "solid") {
		return t >= 1 ? to : mixPaints(from, asGradient(to.color, from), t);
	}

	if (from.kind === "linear" && to.kind === "linear") {
		return {
			...to,
			stops: mixStops(from.stops, to.stops, t),
			gradientAngle: lerp(from.gradientAngle, to.gradientAngle, t),
			// Two lines placed by hand slide into each other; a placed one and a fitted one change over.
			gradientLine:
				from.gradientLine && to.gradientLine
					? [
							[
								lerp(from.gradientLine[0][0], to.gradientLine[0][0], t),
								lerp(from.gradientLine[0][1], to.gradientLine[0][1], t),
							],
							[
								lerp(from.gradientLine[1][0], to.gradientLine[1][0], t),
								lerp(from.gradientLine[1][1], to.gradientLine[1][1], t),
							],
						]
					: t < 1
						? from.gradientLine
						: to.gradientLine,
		};
	}

	if (from.kind === "radial" && to.kind === "radial") {
		return {
			...to,
			stops: mixStops(from.stops, to.stops, t),
			gradientCenter: [
				lerp(from.gradientCenter[0], to.gradientCenter[0], t),
				lerp(from.gradientCenter[1], to.gradientCenter[1], t),
			],
			gradientRadius: lerp(from.gradientRadius, to.gradientRadius, t),
		};
	}

	if (from.kind === "conic" && to.kind === "conic") {
		return {
			...to,
			stops: mixStops(from.stops, to.stops, t),
			gradientCenter: [
				lerp(from.gradientCenter[0], to.gradientCenter[0], t),
				lerp(from.gradientCenter[1], to.gradientCenter[1], t),
			],
			gradientAngle: lerp(from.gradientAngle, to.gradientAngle, t),
			gradientTurns: lerp(from.gradientTurns, to.gradientTurns, t),
			gradientRadius: lerp(from.gradientRadius, to.gradientRadius, t),
		};
	}

	if (from.kind === "edge" && to.kind === "edge") {
		return {
			...to,
			stops: mixStops(from.stops, to.stops, t),
			edgeReach: lerp(from.edgeReach, to.edgeReach, t),
		};
	}

	if (from.kind === "dots" && to.kind === "dots") {
		return {
			...to,
			color: mixColors(from.color, to.color, t),
			backgroundColor: mixOptionalColors(from.backgroundColor, to.backgroundColor, t),
			dotSpacing: lerp(from.dotSpacing, to.dotSpacing, t),
			dotSizeShare: lerp(from.dotSizeShare, to.dotSizeShare, t),
			dotSizeShareAtEnd: lerp(from.dotSizeShareAtEnd, to.dotSizeShareAtEnd, t),
			fadeAngle: lerp(from.fadeAngle, to.fadeAngle, t),
			gridAngle: lerp(from.gridAngle, to.gridAngle, t),
		};
	}

	if (from.kind === "hatch" && to.kind === "hatch") {
		return {
			...to,
			color: mixColors(from.color, to.color, t),
			backgroundColor: mixOptionalColors(from.backgroundColor, to.backgroundColor, t),
			lineSpacing: lerp(from.lineSpacing, to.lineSpacing, t),
			lineWidth: lerp(from.lineWidth, to.lineWidth, t),
			hatchAngle: lerp(from.hatchAngle, to.hatchAngle, t),
		};
	}

	if (from.kind === "grain" && to.kind === "grain") {
		return {
			...to,
			color: mixColors(from.color, to.color, t),
			backgroundColor: mixOptionalColors(from.backgroundColor, to.backgroundColor, t),
			grainSize: lerp(from.grainSize, to.grainSize, t),
			grainStrength: lerp(from.grainStrength, to.grainStrength, t),
		};
	}

	return t < 1 ? from : to;
};
