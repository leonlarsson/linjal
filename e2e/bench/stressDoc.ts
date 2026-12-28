import { newDoc, polygonShape } from "#/doc/makers";
import { BackgroundSchema, type TDoc } from "#/doc/schema";
import { GlowSchema } from "#/doc/schema/look";
import type { TShape } from "#/doc/schema/shape";
import { seededRandom } from "#/lib/math";

/**
 * A document for the bench (`BENCH_DOCS`, see PERFORMANCE.md): 3,000 small polygons with an
 * outline each, one in ten glowing and one in seventeen blended with Screen, across a
 * 2400 × 1600 artboard. More than anyone draws by hand, so what's slow shows. Make it with
 *
 *   pnpm doc:build e2e/bench/stressDoc.ts /tmp/stress.json
 */

const WIDTH = 2400;
const HEIGHT = 1600;
const COLUMNS = 60;
const ROWS = 50;

/** A bright colour of this hue (saturation 80%, lightness 55%). */
const hsl = (hue: number) => {
	const lightness = 0.55;
	const reach = 0.8 * Math.min(lightness, 1 - lightness);
	const f = (n: number) => {
		const k = (n + hue / 30) % 12;
		const value = lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1));

		return Math.round(value * 255)
			.toString(16)
			.padStart(2, "0");
	};

	return `#${f(0)}${f(8)}${f(4)}`;
};

export const build = (): TDoc => {
	const random = seededRandom(7);
	const shapes: TShape[] = [];

	for (let row = 0; row < ROWS; row++) {
		for (let column = 0; column < COLUMNS; column++) {
			const count = shapes.length + 1;
			const color = hsl((column * 6 + row * 3) % 360);
			const radius = 8 + random() * 8;
			shapes.push(
				polygonShape(
					20 + column * 40 + (random() - 0.5) * 12,
					20 + row * 32 + (random() - 0.5) * 12,
					radius,
					radius,
					{
						cornerCount: [5, 6, 8][Math.floor(random() * 3)],
						innerRadiusShare: null,
						hasSpokes: false,
						turn: random() * Math.PI,
					},
					{
						name: `Cell ${count}`,
						fill: { kind: "solid", color },
						stroke: { enabled: true, paint: { kind: "solid", color: "#ffffff" }, width: 1.2 },
						glow:
							count % 10 === 0
								? GlowSchema.parse({ enabled: true, color, radius: 18, strength: 1.5 })
								: undefined,
						blend: count % 17 === 0 ? "screen" : undefined,
						opacity: count % 17 === 0 ? 0.8 : undefined,
					} as never,
				),
			);
		}
	}

	return newDoc({
		name: "Stress 3000",
		width: WIDTH,
		height: HEIGHT,
		background: BackgroundSchema.parse({ color: "#0b0d1a" }),
		shapes,
	});
};
