import { type ITurn, sizeOnPage, type TStage } from "../stage";
import { type IReadyMotion } from "../types";

export const FLICKER: IReadyMotion = {
	id: "flicker",
	name: "Flicker on",
	family: "in",
	hint: "Each part stutters alight like a neon tube, flares, and burns steady.",
	length: 1.7,
	turnShare: 0.55,
	order: "random",
	cutsWords: true,
	make: (stage) => {
		const glows = stage.parts.reduce((sum, part) => sum + part.shapes.length, 0) <= MOST_GLOWING;

		for (const part of stage.parts) {
			const { at, span } = stage.comesIn(part);
			const out = stage.goesOutAt(part);
			/** How bright it is and since when, as shares of its turn: a tube never fades, it jumps. */
			const starts = [
				[0, 0],
				[0.004, 0.75],
				[0.1, 0.08],
				[0.24 + 0.08 * stage.chance(part, "a"), 0.45],
				[0.36, 0.05],
				[0.5 + 0.08 * stage.chance(part, "b"), 0.95],
				[0.62, 0.35],
				[0.68, 1],
			];
			const stops = [
				[0, 1],
				[0.14, 0.4],
				[0.24, 1],
				[0.52 + 0.1 * stage.chance(part, "c"), 0.25],
				[0.68, 0.7],
				[0.8, 0],
			];
			const lit = (all: number[][], turn: ITurn) =>
				all.map(([share, value]) => ({
					at: turn.at + share * turn.span,
					value,
					ease: "hold" as const,
				}));
			stage.pose(
				part,
				lit(starts, { at, span }).map((key) => ({
					at: key.at,
					opacity: key.value,
					ease: key.ease,
				})),
			);

			if (stage.goesOut) {
				stage.pose(
					part,
					lit(stops, out).map((key) => ({ at: key.at, opacity: key.value, ease: key.ease })),
				);
			}

			if (!glows) {
				continue;
			}

			for (const shape of part.shapes) {
				if (shape.glow.enabled) {
					continue;
				}

				stage.change(shape, "glow.enabled", true);
				stage.change(shape, "glow.strength", 0);
				stage.change(shape, "glow.radius", glowReach(stage) / sizeOnPage(shape));
				stage.setting(shape.id, "glow.strength", [
					{ at, value: 1.1 * stage.amount, ease: "hold" },
					{ at: at + span * 0.68, value: 1.6 * stage.amount, ease: "easeOut" },
					{ at: at + span, value: 0, ease: "hold" },
					...(stage.goesOut
						? [
								{ at: out.at, value: 0.6 * stage.amount, ease: "hold" as const },
								{ at: out.at + out.span * 0.24, value: 1.2 * stage.amount },
							]
						: []),
				]);
			}
		}
	},
};

/** More glowing shapes than this would make every frame wait: each is a blur of its own. */
const MOST_GLOWING = 40;

const glowReach = (stage: TStage) => Math.min(Math.max(stage.size * 0.035, 4), 40);
