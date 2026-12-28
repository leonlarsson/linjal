import { ellipseShape, rectShape } from "#/doc/makers";
import { turnOf } from "#/doc/patterns/pixelLand/pixelTime";
import { AT_REST, type TShape } from "#/doc/schema/shape";
import { withAlpha } from "#/lib/color";
import { lerp } from "#/lib/math";

import { middleOf } from "../shared/outlines";

import { type TOptions } from "./soundLevels";
import { ringOf } from "./soundMarks";

/** A plain area with no line round it. */
export const areaOf = (shape: TShape, rest: Partial<TShape>): TShape => ({
	...shape,
	stroke: { ...shape.stroke, enabled: false },
	...rest,
});

const FADES = [0.96, 0.86, 0.6, 0.25, 0];

const COMES_IN = 0.08;

/**
 * A sweep: a line, and ahead of it what it lit the last time round, fading.
 * It comes in from beside the picture and goes out at the other side.
 * Round a middle, where there's no beside, it appears.
 */
export const sweepShapes = (
	options: TOptions,
	{ at, fade, strength }: TOptions["spectrogram"]["sweeps"][number],
	groupId: string,
): TShape[] => {
	const { box, colors, spectrogram } = options;
	const part = turnOf(at);

	if (part === 0) {
		return [];
	}

	const [ground, light] = [colors[0], colors.at(-1) ?? colors[0]];
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const thick = Math.max(Math.min(width, height) * 0.0022, 1);
	const stopsOf = (alphas: number[], color: string, share: number) =>
		alphas.map((alpha, i) => ({
			offset: (i / (alphas.length - 1)) * share,
			color: withAlpha(color, alpha),
		}));
	const line = {
		name: "Sweep",
		fill: { kind: "solid", color: withAlpha(light, strength) },
	} as const;
	const acrossOf = (stops: { offset: number; color: string }[]) =>
		({ kind: "linear", gradientAngle: 0, span: "surface", stops }) as const;

	if (spectrogram.layout === "round") {
		const { middle, outer, inner } = ringOf(options);
		const opacity = Math.min(part / COMES_IN, (1 - part) / COMES_IN, 1);
		const transform = { ...AT_REST, rotation: part * 360 };
		const rest = { groupId, origin: middle, opacity, transform };
		const out = outer + thick * 2;
		const turned = [
			...stopsOf(FADES, ground, Math.max(fade, 0.001)),
			{ offset: 1, color: withAlpha(ground, 0) },
		];

		return [
			areaOf(ellipseShape(middle[0], middle[1], out, out), {
				...rest,
				name: "Faded",
				fill: {
					kind: "conic",
					gradientCenter: [0.5, 0.5],
					gradientAngle: -90,
					gradientTurns: 0,
					gradientRadius: 0.6,
					span: "surface",
					stops: turned,
				},
			}),
			areaOf(rectShape(middle[0] - thick / 2, middle[1] - out, thick, out - inner), {
				...rest,
				...line,
			}),
		];
	}

	const long = fade * width;
	const shine = width * 0.03;
	const transform = { ...AT_REST, x: lerp(-long - thick, width + shine, part) };
	const rest = { groupId, origin: middleOf(box), transform };
	const faded = areaOf(rectShape(box.minX, box.minY, Math.max(long, thick), height), {
		...rest,
		name: "Faded",
		fill: acrossOf(stopsOf(FADES, ground, 1)),
	});
	const glow = areaOf(rectShape(box.minX - shine, box.minY, shine, height), {
		...rest,
		name: "Sweep glow",
		fill: acrossOf(
			stopsOf(
				[0, 0.06, 0.22].map((alpha) => alpha * strength),
				light,
				1,
			),
		),
	});

	return [
		...(long > 0 ? [faded] : []),
		glow,
		areaOf(rectShape(box.minX, box.minY, thick, height), { ...rest, ...line }),
	];
};
