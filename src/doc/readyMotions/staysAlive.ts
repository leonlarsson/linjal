import { lightnessOf, mixColors, shade } from "#/lib/color";
import { radToDeg, type TVec } from "#/lib/math";

import { mainColorOf } from "../paint";
import type { TShape } from "../schema";
import { paintOfSurface, topologyOf } from "../topology";

import { frontOver, glintedPaint, glintOver, isAllPaint, paintsOf } from "./paints";
import type { IBody, IPart } from "./parts";
import type { TStage } from "./stage";
import { EASE } from "./timing";
import type { IReadyMotion } from "./types";

/**
 * The motions that keep a drawing alive without it ever leaving. What sways and floats is made of
 * effects, which run beside whatever keyframes there are and close with the loop by themselves;
 * what happens once (a glint, a hop) is keyframes, while everything else is at rest.
 */

const hasLine = (shape: TShape) => shape.stroke.enabled && shape.stroke.width > 0;

/** How many whole times round fit the loop, at about the length asked for. */
const cyclesOf = (stage: TStage) =>
	Math.min(Math.max(Math.round(stage.duration / stage.length), 1), 64);

/** A length of time for something that happens once, inside the stretch that's at rest. */
const momentOf = (stage: TStage) => {
	const [from, to] = stage.calm;
	const span = Math.min(stage.length, (to - from) * 0.96);
	const latest = to - span;
	const wanted = from + stage.start + (to - from - span) * (stage.start > 0 ? 0 : 0.35);
	return { at: Math.min(Math.max(wanted, from), latest), span };
};

/**
 * Turning or growing around a point that isn't a part's own is that and moving to and fro beside
 * it, which are two effects at the same pace.
 */
const swayAround = (
	stage: TStage,
	part: IPart,
	around: TVec,
	{ degrees, cycleCount, phase }: { degrees: number; cycleCount: number; phase: number },
) => {
	stage.effect(part, { kind: "sway", amount: degrees, cycleCount, phase });
	const [dx, dy] = [part.pivot[0] - around[0], part.pivot[1] - around[1]];
	const far = Math.hypot(dx, dy) * ((degrees * Math.PI) / 180);
	if (far > 0.05) {
		stage.effect(part, {
			kind: "float",
			amount: far,
			angle: radToDeg(Math.atan2(dx, -dy)),
			cycleCount,
			phase,
		});
	}
};

const growAround = (
	stage: TStage,
	part: IPart,
	around: TVec,
	{ share, cycleCount, phase }: { share: number; cycleCount: number; phase: number },
) => {
	stage.effect(part, { kind: "breathe", amount: share, cycleCount, phase });
	const [dx, dy] = [part.pivot[0] - around[0], part.pivot[1] - around[1]];
	const far = Math.hypot(dx, dy) * share;
	if (far > 0.05) {
		stage.effect(part, {
			kind: "float",
			amount: far,
			angle: radToDeg(Math.atan2(dy, dx)),
			cycleCount,
			phase,
		});
	}
};

/** How many times a shape comes to look the same in one turn round its middle: 0 for one that never does or always does. */
const turnsAlike = (shape: TShape): number => {
	const [ox, oy] = shape.origin;
	const spots = shape.points.map((point): TVec => [point.x - ox, point.y - oy]);
	const reach = Math.max(...spots.map(([x, y]) => Math.hypot(x, y)));
	if (spots.length < 6 || !(reach > 0)) {
		return 0;
	}
	for (const count of [60, 48, 36, 32, 30, 24, 20, 18, 16, 15, 14, 12, 11, 10, 9, 8, 7, 6, 5]) {
		const [cos, sin] = [Math.cos((2 * Math.PI) / count), Math.sin((2 * Math.PI) / count)];
		if (
			spots.length % count === 0 &&
			spots.every(([x, y]) => {
				const [tx, ty] = [x * cos - y * sin, x * sin + y * cos];
				return spots.some(([a, b]) => Math.hypot(a - tx, b - ty) < reach * 0.012);
			})
		) {
			return count;
		}
	}
	return 0;
};

/** Parts that stand in a ring, all as far from one middle: words set round a badge. */
const ringOf = (stage: TStage) => {
	const { middle } = stage;
	const away = stage.parts
		.filter((part) => part.bulk < 0.05)
		.map((part) => ({
			part,
			far: Math.hypot(part.middle[0] - middle[0], part.middle[1] - middle[1]),
			angle: Math.atan2(part.middle[1] - middle[1], part.middle[0] - middle[0]),
		}))
		.filter(({ far }) => far > stage.size * 0.15);
	if (away.length < 6) {
		return [];
	}
	const fars = away.map(({ far }) => far).sort((a, b) => a - b);
	const usual = fars[Math.floor(fars.length / 2)];
	const ring = away.filter(({ far }) => Math.abs(far - usual) < usual * 0.09);
	const angles = ring.map(({ angle }) => angle).sort((a, b) => a - b);
	const widest = Math.max(
		...angles.map((angle, i) =>
			i === 0 ? angle + 2 * Math.PI - angles[angles.length - 1] : angle - angles[i - 1],
		),
	);
	return ring.length >= 6 && widest < Math.PI * 0.75 ? ring.map(({ part }) => part) : [];
};

/** The round things in a drawing that show it when they turn. */
const roundThingsOf = (stage: TStage) => ({
	ring: ringOf(stage),
	wheels: stage.parts.flatMap((part) => {
		const shape = part.shapes[0];
		const count = part.isGroup || shape.symmetry.kind !== "none" ? 0 : turnsAlike(shape);
		return count > 0 ? [{ part, count }] : [];
	}),
});

/** A shape's outline to lay light over it with: nothing of its own shows, and it's no text or linked copy. */
const bareCopyOf = (shape: TShape): TShape => ({
	...shape,
	fill: null,
	surfaces: {},
	facets: { ...shape.facets, enabled: false },
	dots: { ...shape.dots, enabled: false },
	stamps: { ...shape.stamps, enabled: false },
	glow: { ...shape.glow, enabled: false },
	text: null,
	linkId: null,
});

export const STAYING_ALIVE: IReadyMotion[] = [
	{
		id: "shine",
		name: "Shine",
		family: "alive",
		hint: "A glint of light passes over all of it once, at a slant.",
		length: 1.4,
		turnShare: 1,
		order: null,
		cutsWords: false,
		make: (stage) => {
			const { at, span } = momentOf(stage);
			const front = frontOver(stage.box, 24, Math.max(stage.width, stage.height) * 0.36);
			for (const part of stage.parts) {
				for (const shape of part.shapes) {
					if (!isAllPaint(shape)) {
						const surfaces = topologyOf(shape).surfaces.filter(
							({ key }) => !paintOfSurface(shape, key),
						);
						if (surfaces.length < topologyOf(shape).surfaces.length) {
							const glint = stage.addShape(
								{
									...bareCopyOf(shape),
									name: `${shape.name} light`,
									fill: { kind: "solid", color: "#ffffff00" },
									// Holes stay holes.
									surfaces: Object.fromEntries(surfaces.map(({ key }) => [key, null])),
									stroke: { ...shape.stroke, enabled: false },
								},
								shape,
							);
							stage.setting(
								glint.id,
								"fill",
								glintOver(shape, front, { at, span, strength: stage.amount }),
							);
							stage.goAlong(glint, shape);
						}
						continue;
					}
					for (const { property, paint } of paintsOf(shape)) {
						stage.setting(
							shape.id,
							property,
							glintedPaint(shape, paint, front, { at, span, strength: stage.amount }, lightnessOf),
						);
					}
				}
			}
		},
	},
	{
		id: "float",
		name: "Float",
		family: "alive",
		hint: "Parts hang in the air, each drifting at a pace of its own.",
		length: 4,
		turnShare: 1,
		order: null,
		cutsWords: true,
		make: (stage) => {
			const cycles = cyclesOf(stage);
			const ground = stage.bodies.filter((body) => body.isGround);
			const drift = (body: IBody, reach: number, who: { id: string }, turn: number) => {
				const phase = turn * 0.55 + stage.chance(who, "phase") * 0.3;
				for (const part of body.parts) {
					// Up and down once a cycle; across at another pace, so it never takes the same way twice.
					stage.effect(part, {
						kind: "float",
						amount: reach,
						angle: 90,
						cycleCount: cycles,
						phase,
					});
					stage.effect(part, {
						kind: "float",
						amount: reach * 0.42,
						angle: 0,
						cycleCount: cycles + (stage.chance(who, "pace") < 0.5 ? 1 : 0),
						phase: phase + 0.25 + stage.chance(who, "across") * 0.3,
					});
				}
			};
			const far = stage.size * 0.026 * stage.amount;
			if (ground.length > 0) {
				// It all hangs in the air together, and what lies on it drifts a little by itself.
				for (const body of stage.bodies) {
					drift(body, far * 0.8, { id: "ground" }, 0);
				}
			}
			for (const body of stage.bodies.filter((one) => !one.isGround)) {
				const own = Math.min(far, Math.sqrt(body.width * body.height) * 0.09 * stage.amount);
				drift(body, ground.length > 0 ? own * 0.6 : own, body, body.turn);
				for (const part of body.parts) {
					swayAround(stage, part, body.middle, {
						degrees: 2.2 * stage.amount * (1 - Math.min(body.bulk * 2, 0.8)),
						cycleCount: cycles,
						phase: body.turn * 0.55 + stage.chance(body, "phase") * 0.3 + 0.3,
					});
				}
			}
		},
	},
	{
		id: "wave",
		name: "Wave",
		family: "alive",
		hint: "A swell runs through the parts, lifting and tipping each as it passes.",
		length: 2.4,
		turnShare: 1,
		order: "leftToRight",
		cutsWords: true,
		whyOff: (stage) =>
			stage.bodies.filter((body) => !body.isGround).length < 2
				? "Needs more than one part to run through."
				: null,
		make: (stage) => {
			const cycleCount = cyclesOf(stage);
			for (const body of stage.bodies.filter((one) => !one.isGround)) {
				const lift =
					Math.min(stage.size * 0.05, Math.sqrt(body.width * body.height) * 0.16) * stage.amount;
				const phase = -body.turn * 0.85;
				for (const part of body.parts) {
					stage.effect(part, { kind: "float", amount: lift, angle: 90, cycleCount, phase });
					// Steepest halfway up: it tips with the slope of the wave under it.
					swayAround(stage, part, body.middle, {
						degrees: 4 * stage.amount * (1 - Math.min(body.bulk * 2.5, 0.9)),
						cycleCount,
						phase: phase - 0.25,
					});
				}
			}
		},
	},
	{
		id: "hop",
		name: "Hop",
		family: "alive",
		hint: "One part after another crouches, jumps and lands, and all is still again.",
		length: 1.8,
		turnShare: 0.42,
		order: "leftToRight",
		cutsWords: true,
		make: (stage) => {
			const { at: from, span: length } = momentOf(stage);
			const jumping = stage.bodies.filter((body) => !body.isGround);
			const share = jumping.length < 2 ? 1 : 0.4 + 0.6 / jumping.length ** 0.7;
			const span = share * length;
			for (const body of jumping) {
				const lively = stage.amount * (body.bulk > 0.35 ? 0.4 : 1);
				const at = from + body.turn * (length - span);
				const up = Math.min(body.height * 0.42, stage.size * 0.17) * lively;
				for (const part of body.parts) {
					stage.pose(
						part,
						[
							{ at, y: 0, scaleX: 1, scaleY: 1, ease: EASE.swing },
							{
								at: at + span * 0.2,
								y: 0,
								scaleX: 1 + 0.1 * lively,
								scaleY: 1 - 0.15 * lively,
								ease: EASE.climb,
							},
							{
								at: at + span * 0.45,
								y: -up,
								scaleX: 1 - 0.05 * lively,
								scaleY: 1 + 0.07 * lively,
								ease: EASE.fall,
							},
							{
								at: at + span * 0.66,
								y: 0,
								scaleX: 1 - 0.03 * lively,
								scaleY: 1 + 0.05 * lively,
								ease: EASE.climb,
							},
							{
								at: at + span * 0.76,
								y: 0,
								scaleX: 1 + 0.08 * lively,
								scaleY: 1 - 0.11 * lively,
								ease: EASE.swing,
							},
							{
								at: at + span * 0.9,
								y: 0,
								scaleX: 1 - 0.015 * lively,
								scaleY: 1 + 0.02 * lively,
								ease: EASE.swing,
							},
							{ at: at + span, y: 0, scaleX: 1, scaleY: 1 },
						],
						[body.middle[0], body.box.maxY],
					);
				}
			}
		},
	},
	{
		id: "breathe",
		name: "Breathe",
		family: "alive",
		hint: "Swells and settles from the middle, the outer parts a moment behind.",
		length: 4,
		turnShare: 1,
		order: "fromMiddle",
		cutsWords: false,
		make: (stage) => {
			const cycleCount = cyclesOf(stage);
			const reach = Math.hypot(stage.width, stage.height) / 2;
			for (const part of stage.parts) {
				const away = Math.hypot(part.middle[0] - stage.middle[0], part.middle[1] - stage.middle[1]);
				growAround(stage, part, stage.middle, {
					share: 0.032 * stage.amount,
					cycleCount,
					phase: -0.14 * (away / reach),
				});
			}
		},
	},
	{
		id: "beat",
		name: "Beat",
		family: "alive",
		hint: "Two quick thumps from the middle, then rest, as a heart does.",
		length: 1.2,
		turnShare: 1,
		order: "fromMiddle",
		cutsWords: false,
		make: (stage) => {
			const [from, to] = stage.calm;
			const count = Math.max(Math.floor((to - from) / stage.length + 0.001), 1);
			const span = (to - from) / count;
			const beat = Math.min(span, 1.2);
			for (const part of stage.parts) {
				const away = Math.hypot(part.middle[0] - stage.middle[0], part.middle[1] - stage.middle[1]);
				const late = 0.05 * beat * Math.min(away / (stage.size * 0.5), 1);
				const grow = 0.085 * stage.amount;
				for (let i = 0; i < count; i++) {
					const at = from + i * span + late;
					stage.pose(
						part,
						[
							{ at, scale: 1, ease: [0.3, 0, 0.3, 1] },
							{ at: at + beat * 0.11, scale: 1 + grow, ease: EASE.swing },
							{ at: at + beat * 0.27, scale: 1 - grow * 0.16, ease: [0.3, 0, 0.3, 1] },
							{ at: at + beat * 0.38, scale: 1 + grow * 0.6, ease: EASE.swing },
							{ at: at + beat * 0.86, scale: 1 },
						],
						stage.middle,
					);
				}
			}
		},
	},
	{
		id: "sway",
		name: "Sway",
		family: "alive",
		hint: "Each part leans from its foot as wind moves through, from one side to the other.",
		length: 3,
		turnShare: 1,
		order: "leftToRight",
		cutsWords: true,
		make: (stage) => {
			const cycleCount = cyclesOf(stage);
			for (const body of stage.bodies.filter((one) => !one.isGround)) {
				const degrees = 5 * stage.amount * (1 - Math.min(body.bulk * 1.8, 0.75));
				for (const part of body.parts) {
					swayAround(stage, part, [body.middle[0], body.box.maxY], {
						degrees,
						cycleCount,
						phase: -0.45 * body.turn,
					});
				}
			}
		},
	},
	{
		id: "turn",
		name: "Turn",
		family: "alive",
		hint: "What's round turns slowly: words set in a ring one way, a sun or a gear the other.",
		length: 12,
		turnShare: 1,
		order: null,
		cutsWords: false,
		whyOff: (stage) => {
			const { ring, wheels } = roundThingsOf(stage);
			return ring.length + wheels.length === 0
				? "Nothing in it is round in a way that shows when it turns."
				: null;
		},
		make: (stage) => {
			const { ring, wheels } = roundThingsOf(stage);
			const share = stage.duration / stage.length;
			for (const part of ring) {
				for (const shape of part.shapes) {
					stage.setting(shape.id, "origin", [{ at: 0, value: stage.middle }]);
				}
				stage.effect(part, { kind: "spin", amount: Math.max(Math.round(share * stage.amount), 1) });
			}
			for (const { part, count } of wheels) {
				// It looks the same a few degrees on, so it needn't go all the way round in one loop.
				const steps = Math.max(Math.round(share * stage.amount * count), 1);
				stage.pose(part, [
					{ at: 0, rotation: 0, ease: "linear" },
					{ at: stage.duration, rotation: (-360 * steps) / count },
				]);
			}
		},
	},
	{
		id: "current",
		name: "Current",
		family: "alive",
		hint: "Light runs along every line, one after another.",
		length: 2.4,
		turnShare: 1,
		order: null,
		cutsWords: false,
		whyOff: (stage) =>
			stage.parts.some((part) => part.shapes.some(hasLine))
				? null
				: "Needs a line to run along: nothing in it has a stroke.",
		make: (stage) => {
			const cycleCount = cyclesOf(stage);
			for (const part of stage.parts) {
				for (const shape of part.shapes.filter(hasLine)) {
					const color = mainColorOf(shape.stroke.paint);
					const light = lightnessOf(color);
					const spark: TShape = {
						...bareCopyOf(shape),
						name: `${shape.name} light`,
						effects: [
							{
								id: `${shape.id}-current`,
								kind: "travel",
								enabled: true,
								amount: 0.22,
								cycleCount,
								phase: 1 - part.turn * 0.8,
								angle: 90,
								waveLength: 120,
							},
						],
						stroke: {
							...shape.stroke,
							enabled: true,
							cap: "round",
							width: shape.stroke.width,
							paint: {
								kind: "solid",
								color:
									light > 0.8
										? shade(color, -0.3 * stage.amount)
										: mixColors(color, "#ffffff", Math.min(0.7 * stage.amount, 0.95)),
							},
							widthProfile: [
								[0, 0],
								[1, 1],
							],
						},
					};
					stage.goAlong(stage.addShape(spark, shape), shape);
				}
			}
		},
	},
];
