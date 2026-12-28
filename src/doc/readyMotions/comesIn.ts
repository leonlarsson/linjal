import { type IBounds, lerp, type TVec, unionBounds } from "#/lib/math";

import { symmetryMatrices } from "../display/posed";
import { localBoundsOf } from "../display/reach";
import {
	curveLength,
	curveOfEdge,
	isInsidePolygons,
	pointOnCurve,
	signedArea,
} from "../geometry/bezier";
import { indexShape, paintOfSurface, polygonsOfSurface, topologyOf } from "../geometry/topology";
import { mainColorOf } from "../look/paint";
import { makePoint, newShape, polylineShape } from "../makers";
import type { TEaseCurve } from "../schema/animation";
import type { TPaint } from "../schema/paint";
import type { TShape } from "../schema/shape";

import {
	bareCopyOf,
	floodedPaint,
	frontAcross,
	isAllPaint,
	isMesh,
	paintsOf,
	wipedPaint,
} from "./paints";
import type { IPart } from "./parts";
import { boxOnPage, type ITurn, sizeOnPage, type TStage } from "./stage";
import { EASE } from "./timing";
import type { IReadyMotion } from "./types";

/**
 * The motions that bring a drawing in, and take it out again before the loop ends. Going out is
 * never coming in backwards: it's quicker, it gathers itself first, and it goes on the way it
 * was going.
 */

/** How lively a part can be: a small thing hops and spins, a large one would make the page lurch. */
const nimbleness = (part: IPart) => lerp(1, 0.3, Math.min(part.bulk * 2.2, 1));

/** How far a part can lean: a large one that tilts looks like a mistake. */
const leaning = (part: IPart) => 1 - Math.min(part.bulk * 5, 1);

const foot = (part: IPart): TVec => [part.middle[0], part.box.maxY];

/** A line thin beside the drawing, for what has none of its own. */
const hairline = (stage: TStage) => Math.min(Math.max(stage.size * 0.011, 1.4), 7);

/** Each shape of a part, one a little after the other within the part's turn. */
const withinTurn = (part: IPart, { at, span }: ITurn, i: number, share = 0.65): ITurn => {
	const count = part.shapes.length;

	return count < 2
		? { at, span }
		: { at: at + (i / (count - 1)) * (1 - share) * span, span: span * share };
};

const drawIn = (stage: TStage, shape: TShape, turn: ITurn) => {
	const { at, span } = turn;
	const fills = paintsOf(shape).filter((slot) => slot.property !== "stroke.paint");
	const hasLine = shape.stroke.enabled && shape.stroke.width > 0;
	const { trimStart, trimEnd } = shape.stroke;
	const drawn = fills.length > 0 ? 0.68 : 1;
	stage.setting(shape.id, "stroke.trimEnd", [
		{ at, value: trimStart, ease: EASE.draw },
		{ at: at + span * drawn, value: trimEnd },
	]);

	if (!hasLine && fills.length > 0) {
		const width = hairline(stage) / sizeOnPage(shape);
		stage.change(shape, "stroke.enabled", true);
		stage.change(shape, "stroke.width", 0);
		stage.change(shape, "stroke.cap", "round");
		stage.change(shape, "stroke.join", "round");
		stage.change(shape, "stroke.paint", lineOf(fills[0].paint));
		stage.setting(shape.id, "stroke.width", [
			{ at, value: width, ease: "hold" },
			{ at: at + span * 0.66, value: width, ease: EASE.swing },
			{ at: at + span, value: 0 },
		]);
	}

	for (const { property, paint } of fills) {
		stage.setting(
			shape.id,
			property,
			floodedPaint(shape, paint, boxOnPage(shape), {
				at: at + span * 0.42,
				span: span * 0.56,
				goesOut: false,
				ease: EASE.swing,
			}),
		);
	}
};

const drawOut = (stage: TStage, shape: TShape, turn: ITurn) => {
	const { at, span } = turn;
	const fills = paintsOf(shape).filter((slot) => slot.property !== "stroke.paint");
	const hasLine = shape.stroke.enabled && shape.stroke.width > 0;
	const { trimStart, trimEnd } = shape.stroke;
	const from = fills.length > 0 ? 0.3 : 0;

	if (!hasLine && fills.length > 0) {
		const width = hairline(stage) / sizeOnPage(shape);
		stage.setting(shape.id, "stroke.width", [
			{ at, value: 0, ease: "easeOut" },
			{ at: at + span * 0.25, value: width },
		]);
	}

	for (const { property, paint } of fills) {
		stage.setting(
			shape.id,
			property,
			floodedPaint(shape, paint, boxOnPage(shape), {
				at,
				span: span * 0.55,
				goesOut: true,
				ease: EASE.swing,
			}),
		);
	}

	stage.setting(shape.id, "stroke.trimStart", [
		{ at: at + span * from, value: trimStart, ease: EASE.glide },
		{ at: at + span, value: trimEnd },
	]);
};

/** A stroke takes colours and the plain gradients: any other paint gives it its main colour. */
const lineOf = (paint: TPaint): TPaint =>
	paint.kind === "solid" || paint.kind === "linear" || paint.kind === "radial"
		? paint
		: { kind: "solid", color: mainColorOf(paint) };

/** The colour each line of a mesh has a surface of beside it. */
const colorsBeside = (shape: TShape) => {
	const colors = new Map<string, string>();

	for (const { key, boundary } of topologyOf(shape).surfaces) {
		const paint = paintOfSurface(shape, key);

		for (const { edgeId } of paint ? boundary : []) {
			colors.set(edgeId, mainColorOf(paint as TPaint));
		}
	}

	return colors;
};

/**
 * A mesh has more colours than can each be flooded in. A copy of its lines draws itself, each line
 * in the colour beside it, and the mesh comes up as one behind them.
 */
const drawMesh = (stage: TStage, shape: TShape, comes: ITurn, goes: ITurn | null) => {
	const hasLine = shape.stroke.enabled && shape.stroke.width > 0;
	const width = hasLine ? shape.stroke.width : (hairline(stage) * 0.6) / sizeOnPage(shape);
	const colors = hasLine ? null : colorsBeside(shape);
	const bare = bareCopyOf(shape);
	const lines = stage.addShape(
		stage.namedAfter(
			{
				...bare,
				name: `${shape.name} lines`,
				edges: bare.edges.map((edge) => ({
					...edge,
					color: colors ? (colors.get(edge.id) ?? null) : edge.color,
				})),
				stroke: {
					...bare.stroke,
					enabled: true,
					width,
					...(colors ? { cap: "round" as const, join: "round" as const } : {}),
				},
			},
			`${stage.nextId()}l`,
		),
		shape,
	);
	const { opacity, stroke } = shape;
	const [from, to] = [stroke.trimStart, stroke.trimEnd];
	stage.setting(lines.id, "stroke.trimEnd", [
		{ at: comes.at, value: from, ease: EASE.draw },
		{ at: comes.at + comes.span * 0.72, value: to },
	]);
	stage.setting(shape.id, "opacity", [
		{ at: comes.at + comes.span * 0.36, value: 0, ease: EASE.swing },
		{ at: comes.at + comes.span * 0.9, value: opacity },
		...(goes
			? [
					{ at: goes.at, value: opacity, ease: EASE.swing },
					{ at: goes.at + goes.span * 0.5, value: 0 },
				]
			: []),
	]);
	stage.setting(lines.id, "opacity", [
		{ at: comes.at + comes.span * 0.76, value: opacity, ease: EASE.swing },
		{ at: comes.at + comes.span, value: 0 },
		...(goes
			? [
					{ at: goes.at, value: 0, ease: "easeOut" as const },
					{ at: goes.at + goes.span * 0.25, value: opacity },
				]
			: []),
	]);

	if (goes) {
		stage.setting(lines.id, "stroke.trimStart", [
			{ at: goes.at + goes.span * 0.28, value: from, ease: EASE.glide },
			{ at: goes.at + goes.span, value: to },
		]);
	}
};

const cornersOf = ({ minX, minY, maxX, maxY }: IBounds): TVec[] => [
	[minX, minY],
	[maxX, minY],
	[maxX, maxY],
	[minX, maxY],
];

/** Parts of about one height side by side, as a line of letters: they share the line they stand on. */
const rowsOf = (parts: IPart[]): { parts: IPart[]; box: IBounds }[] => {
	const rows: { parts: IPart[]; box: IBounds }[] = [];

	for (const part of [...parts].sort((a, b) => b.height - a.height)) {
		const row = rows.find((row) => {
			const { box } = row;
			const height = box.maxY - box.minY;
			const shared = Math.min(box.maxY, part.box.maxY) - Math.max(box.minY, part.box.minY);

			return (
				shared > 0.6 * part.height &&
				height < 3 * part.height &&
				row.parts.every(
					(other) =>
						Math.min(other.box.maxX, part.box.maxX) - Math.max(other.box.minX, part.box.minX) <
						0.3 * Math.min(other.width, part.width),
				)
			);
		});

		if (row) {
			row.parts.push(part);
			row.box = unionBounds(row.box, part.box);
		} else {
			rows.push({ parts: [part], box: part.box });
		}
	}

	return rows;
};

export const COMING_IN: IReadyMotion[] = [
	{
		id: "draw",
		name: "Draw",
		family: "in",
		hint: "Lines draw themselves, then the color floods in.",
		length: 2.2,
		turnShare: 0.5,
		waitsShare: 0.45,
		order: null,
		cutsWords: true,
		make: (stage) => {
			for (const part of stage.parts) {
				part.shapes.forEach((shape, i) => {
					const comes = withinTurn(part, stage.comesIn(part), i);
					const goes = stage.goesOut ? withinTurn(part, stage.goesOutAt(part), i) : null;

					if (isMesh(shape)) {
						drawMesh(stage, shape, comes, goes);

						return;
					}

					drawIn(stage, shape, comes);

					if (goes) {
						drawOut(stage, shape, goes);
					}
				});
			}
		},
	},
	{
		id: "pop",
		name: "Pop",
		family: "in",
		hint: "Each part springs up from nothing, a little too far, and settles.",
		length: 1.3,
		turnShare: 0.42,
		order: null,
		cutsWords: true,
		make: (stage) => {
			for (const part of stage.parts) {
				const lively = nimbleness(part) * stage.amount;
				const { at, span } = stage.comesIn(part);
				const lean =
					(stage.chance(part, "lean") < 0.5 ? -1 : 1) * 14 * leaning(part) * stage.amount;
				stage.pose(part, [
					{ at, scale: 0, rotation: lean, ease: [0.2, 0.6, 0.35, 1] },
					{
						at: at + span * 0.44,
						scale: 1 + 0.15 * lively,
						rotation: -lean * 0.22,
						ease: EASE.swing,
					},
					{
						at: at + span * 0.7,
						scale: 1 - 0.045 * lively,
						rotation: lean * 0.07,
						ease: EASE.swing,
					},
					{ at: at + span, scale: 1, rotation: 0 },
				]);

				if (stage.goesOut) {
					const out = stage.goesOutAt(part);
					stage.pose(part, [
						{ at: out.at, scale: 1, rotation: 0, ease: EASE.swing },
						{
							at: out.at + out.span * 0.38,
							scale: 1 + 0.1 * lively,
							rotation: -lean * 0.2,
							ease: EASE.leave,
						},
						{ at: out.at + out.span, scale: 0, rotation: lean },
					]);
				}
			}
		},
	},
	{
		id: "rise",
		name: "Rise",
		family: "in",
		hint: "Comes up from behind the line it stands on, and leaves over the top.",
		length: 1.3,
		turnShare: 0.6,
		order: null,
		cutsWords: true,
		make: (stage) => {
			// What goes along a line is nowhere near a window's edge when it comes: it grows on its line.
			for (const part of stage.parts.filter(stage.rides)) {
				const { at, span } = stage.comesIn(part);
				stage.pose(part, [
					{ at, scale: 0, ease: EASE.arrive },
					{ at: at + span, scale: 1 },
				]);

				if (stage.goesOut) {
					const out = stage.goesOutAt(part);
					stage.pose(part, [
						{ at: out.at, scale: 1, ease: EASE.leave },
						{ at: out.at + out.span, scale: 0 },
					]);
				}
			}

			for (const { parts, box } of rowsOf(stage.parts.filter((part) => !stage.rides(part)))) {
				const height = box.maxY - box.minY;
				// What also floats or waves needs room at the window's edge, or it's cut there.
				const pad =
					Math.max(height * 0.02, stage.size * 0.008) + (stage.isJoined ? stage.size * 0.03 : 0);
				// The window is open to the sky while things come up into it, and to the ground while
				// they leave over its top: only the edge that hides something is ever near.
				const open = height * 2 + stage.size * 0.4;
				const masks = stage.hideOutside(
					parts,
					cornersOf({
						minX: box.minX - stage.size,
						maxX: box.maxX + stage.size,
						minY: box.minY - pad - open,
						maxY: box.maxY + pad,
					}),
					"Rise",
				);
				const inPlace = stage.start + stage.inLength;
				const rests = stage.goesOut ? stage.outStart - inPlace : Number.POSITIVE_INFINITY;
				const slide = 0.3;

				for (const { id } of masks) {
					stage.setting(id, "transform.y", [
						{ at: inPlace, value: 0, ease: EASE.swing },
						...(rests > slide * 2
							? [{ at: inPlace + slide, value: open / 2, ease: "linear" as const }]
							: []),
						...(stage.goesOut && rests > slide * 2
							? [{ at: stage.outStart - slide, value: open / 2, ease: EASE.swing }]
							: []),
						...(stage.goesOut ? [{ at: stage.outStart, value: open }] : []),
					]);
				}

				for (const part of parts) {
					const lean = 9 * leaning(part) * stage.amount;
					// A long thing that leans has an end that sticks up: it starts that much lower.
					const reach =
						height +
						pad * 3 +
						(Math.sin((lean * Math.PI) / 180) * (part.box.maxX - part.box.minX)) / 2;
					const { at, span } = stage.comesIn(part);
					stage.pose(
						part,
						[
							{ at, y: reach, rotation: lean, ease: EASE.arrive },
							{ at: at + span, y: 0, rotation: 0 },
						],
						part.middle,
					);

					if (stage.goesOut) {
						const out = stage.goesOutAt(part);
						stage.pose(
							part,
							[
								{ at: out.at, y: 0, rotation: 0, ease: EASE.leave },
								{ at: out.at + out.span, y: -reach, rotation: -lean * 0.5 },
							],
							part.middle,
						);
					}
				}
			}
		},
	},
	{
		id: "drop",
		name: "Drop",
		family: "in",
		hint: "Falls in from above, lands with its weight and bounces once.",
		length: 1.5,
		turnShare: 0.52,
		order: null,
		cutsWords: true,
		make: (stage) => {
			for (const part of stage.parts) {
				const lively = nimbleness(part) * stage.amount;
				const above = -(part.box.maxY + 4);
				const { at, span } = stage.comesIn(part);
				const hop = Math.min(part.height * 0.22, stage.size * 0.09) * lively;
				const squash = 0.2 * lively;
				const standing = foot(part);
				stage.pose(
					part,
					[
						{ at, y: above, scaleX: 1 - 0.06 * lively, scaleY: 1 + 0.12 * lively, ease: EASE.fall },
						{
							at: at + span * 0.44,
							y: 0,
							scaleX: 1 - 0.06 * lively,
							scaleY: 1 + 0.12 * lively,
							ease: EASE.climb,
						},
						{
							at: at + span * 0.53,
							y: 0,
							scaleX: 1 + squash * 0.8,
							scaleY: 1 - squash,
							ease: EASE.swing,
						},
						{
							at: at + span * 0.7,
							y: -hop,
							scaleX: 1 - squash * 0.14,
							scaleY: 1 + squash * 0.2,
							ease: EASE.swing,
						},
						{
							at: at + span * 0.86,
							y: 0,
							scaleX: 1 + squash * 0.22,
							scaleY: 1 - squash * 0.28,
							ease: EASE.swing,
						},
						{ at: at + span, y: 0, scaleX: 1, scaleY: 1 },
					],
					standing,
				);

				if (stage.goesOut) {
					const out = stage.goesOutAt(part);
					stage.pose(
						part,
						[
							{ at: out.at, y: 0, scaleX: 1, scaleY: 1, ease: EASE.swing },
							{
								at: out.at + out.span * 0.24,
								y: 0,
								scaleX: 1 + squash * 0.5,
								scaleY: 1 - squash * 0.6,
								ease: EASE.climb,
							},
							{
								at: out.at + out.span * 0.52,
								y: -hop * 1.5,
								scaleX: 1 - squash * 0.2,
								scaleY: 1 + squash * 0.3,
								ease: EASE.fall,
							},
							{
								at: out.at + out.span,
								// Stretched from its foot, it stands that much taller: all of it goes.
								y: stage.doc.height - part.box.minY + part.height * squash * 0.6 + 4,
								scaleX: 1 - squash * 0.3,
								scaleY: 1 + squash * 0.6,
							},
						],
						standing,
					);
				}
			}
		},
	},
	{
		id: "grow",
		name: "Grow",
		family: "in",
		hint: "Shoots up from the ground it stands on and sways to rest.",
		length: 1.5,
		turnShare: 0.5,
		order: null,
		cutsWords: true,
		make: (stage) => {
			for (const part of stage.parts) {
				const lively = nimbleness(part) * stage.amount;
				const { at, span } = stage.comesIn(part);
				const standing = foot(part);
				stage.pose(
					part,
					[
						{ at, scaleX: 0.5, scaleY: 0, ease: [0.25, 0.4, 0.3, 1] },
						{
							at: at + span * 0.4,
							scaleX: 1 - 0.13 * lively,
							scaleY: 1 + 0.2 * lively,
							ease: EASE.swing,
						},
						{
							at: at + span * 0.62,
							scaleX: 1 + 0.07 * lively,
							scaleY: 1 - 0.08 * lively,
							ease: EASE.swing,
						},
						{
							at: at + span * 0.81,
							scaleX: 1 - 0.02 * lively,
							scaleY: 1 + 0.028 * lively,
							ease: EASE.swing,
						},
						{ at: at + span, scaleX: 1, scaleY: 1 },
					],
					standing,
				);

				if (stage.goesOut) {
					const out = stage.goesOutAt(part);
					stage.pose(
						part,
						[
							{ at: out.at, scaleX: 1, scaleY: 1, ease: EASE.swing },
							{
								at: out.at + out.span * 0.36,
								scaleX: 1 - 0.05 * lively,
								scaleY: 1 + 0.1 * lively,
								ease: EASE.leave,
							},
							{ at: out.at + out.span, scaleX: 0.6, scaleY: 0 },
						],
						standing,
					);
				}
			}
		},
	},
	{
		id: "assemble",
		name: "Assemble",
		family: "in",
		hint: "Scattered pieces fly together on curved paths, each turning into its place.",
		length: 1.7,
		turnShare: 0.62,
		order: "random",
		cutsWords: true,
		whyOff: (stage) =>
			stage.parts.length < 2 ? "Needs more than one part to put together." : null,
		make: (stage) => {
			for (const part of stage.parts) {
				const [dx, dy] = [part.middle[0] - stage.middle[0], part.middle[1] - stage.middle[1]];
				// What the rest lies on is there to fly to: it opens where it is.
				const flies = 1 - Math.min(part.bulk * 3, 1);
				const own = Math.atan2(dy, dx) + (stage.chance(part, "way") - 0.5) * 2.4;
				const far =
					stage.size *
					(0.55 + 0.5 * stage.chance(part, "far")) *
					lerp(0.6, 1, stage.amount / 2 + 0.5) *
					flies;
				const [x, y] = [Math.cos(own) * far, Math.sin(own) * far * 0.9];
				const turn =
					(stage.chance(part, "turn") < 0.5 ? -1 : 1) *
					(50 + 120 * stage.chance(part, "spin")) *
					leaning(part) *
					stage.amount;
				const size = lerp(0.72, lerp(0.35, 0.8, stage.chance(part, "size")), flies);
				const { at, span } = stage.comesIn(part);
				// Across and down each go at a pace of their own, which bends the way it takes.
				stage.pose(part, [
					{ at, x, ease: [0.12, 0.9, 0.28, 1] },
					{ at: at + span, x: 0 },
				]);
				stage.pose(part, [
					{ at, y, ease: [0.5, 0.1, 0.18, 1] },
					{ at: at + span, y: 0 },
				]);
				stage.pose(part, [
					{ at, scale: size, rotation: turn, ease: EASE.settle },
					{ at: at + span, scale: 1, rotation: 0 },
				]);
				stage.pose(part, [
					{ at, opacity: 0, ease: "easeOut" },
					{ at: at + span * 0.26, opacity: 1 },
				]);

				if (stage.goesOut) {
					const out = stage.goesOutAt(part);
					const { at: from, span: long } = out;
					stage.pose(part, [
						{ at: from, x: 0, ease: EASE.swing },
						{ at: from + long * 0.3, x: -x * 0.05, ease: [0.6, 0, 0.9, 0.5] },
						{ at: from + long, x: x * 1.15 },
					]);
					stage.pose(part, [
						{ at: from, y: 0, ease: EASE.swing },
						{ at: from + long * 0.3, y: -y * 0.05, ease: [0.8, 0, 0.9, 0.4] },
						{ at: from + long, y: y * 1.15 },
					]);
					stage.pose(part, [
						{ at: from + long * 0.3, scale: 1, rotation: 0, ease: EASE.leave },
						{ at: from + long, scale: size, rotation: -turn },
					]);
					stage.pose(part, [
						{ at: from + long * 0.72, opacity: 1, ease: "linear" },
						{ at: from + long, opacity: 0 },
					]);
				}
			}
		},
	},
	{
		id: "unfold",
		name: "Unfold",
		family: "in",
		hint: "Opens out from the middle, everything finding its place at once.",
		length: 1.5,
		turnShare: 0.72,
		order: "fromMiddle",
		cutsWords: true,
		whyOff: (stage) => (stage.parts.length < 2 ? "Needs more than one part to open out." : null),
		make: (stage) => {
			for (const part of stage.parts) {
				const x = stage.middle[0] - part.middle[0];
				const y = stage.middle[1] - part.middle[1];
				// What lies round the middle comes round to its place as it opens.
				const curl = stage.inRow ? 0 : -55 * stage.amount;
				const isMiddle = Math.hypot(x, y) < stage.size * 0.04;
				const { at, span } = stage.comesIn(part);
				stage.pose(
					part,
					[
						{
							at,
							scale: 0,
							rotation: isMiddle ? 0 : curl,
							ease: [0.18, 0.9, 0.25, 1.02 + 0.03 * stage.amount],
						},
						{ at: at + span, scale: 1, rotation: 0 },
					],
					stage.middle,
				);

				if (stage.goesOut) {
					const out = stage.goesOutAt(part);
					stage.pose(
						part,
						[
							{ at: out.at, scale: 1, rotation: 0, ease: EASE.swing },
							{
								at: out.at + out.span * 0.3,
								scale: 1.035,
								rotation: isMiddle ? 0 : -curl * 0.04,
								ease: EASE.leave,
							},
							{ at: out.at + out.span, scale: 0, rotation: isMiddle ? 0 : curl },
						],
						stage.middle,
					);
				}
			}
		},
	},
	{
		id: "wipe",
		name: "Wipe",
		family: "in",
		hint: "Uncovered by a soft edge that passes over all of it, and covered again behind it.",
		length: 1.3,
		turnShare: 1,
		order: null,
		cutsWords: false,
		make: (stage) => {
			const angles: Partial<Record<TStage["order"], number>> = {
				rightToLeft: 180,
				topToBottom: 90,
				bottomToTop: -90,
			};
			const angle = angles[stage.order] ?? 18;
			const shapes = stage.parts.flatMap((part) => part.shapes);
			const passes = [
				{ at: stage.start, span: stage.inLength, ease: EASE.passOn, goesOut: false },
				...(stage.goesOut
					? [{ at: stage.outStart, span: stage.outLength, ease: EASE.passOff, goesOut: true }]
					: []),
			];
			const isPlain = shapes.every(
				(shape) =>
					isAllPaint(shape) && paintsOf(shape).every(({ paint }) => paint.kind === "solid"),
			);

			if (isPlain) {
				const front = frontAcross(
					shapes,
					angle,
					Math.max(stage.width, stage.height) * 0.32 * lerp(0.3, 1, Math.min(stage.amount, 1.5)),
				);

				for (const shape of shapes) {
					for (const { property, paint } of paintsOf(shape)) {
						for (const pass of passes) {
							stage.setting(shape.id, property, wipedPaint(shape, paint, front, pass));
						}
					}
				}

				return;
			}

			// A soft edge can't cross a gradient, so everything's seen through a window with a clean
			// one, which slides over the drawing and on.
			const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
			const across = Math.hypot(stage.width, stage.height) / 2 + 2;
			// Only as long as the drawing is that way, so it's there from the first moment.
			const reach = (Math.abs(cos) * stage.width + Math.abs(sin) * stage.height) / 2 + 2;
			const at = (along: number, aside: number): TVec => [
				stage.middle[0] + cos * along - sin * aside,
				stage.middle[1] + sin * along + cos * aside,
			];
			const masks = stage.hideOutside(
				stage.parts,
				[at(-reach, -across), at(reach, -across), at(reach, across), at(-reach, across)],
				"Wipe",
			);

			for (const mask of masks) {
				for (const [path, way] of [
					["transform.x", cos],
					["transform.y", sin],
				] as const) {
					stage.setting(
						mask.id,
						path,
						passes
							.map(({ at: from, ease }, i) => ({
								at: from,
								value: i === 0 ? -way * reach * 2 : 0,
								ease,
							}))
							.flatMap((key, i) => [
								key,
								{
									at: passes[i].at + passes[i].span,
									value: passes[i].goesOut ? way * reach * 2 : 0,
								},
							]),
					);
				}
			}
		},
	},
	{
		id: "settle",
		name: "Settle",
		family: "in",
		hint: "Each part fades in as it drifts up the last little way. Quiet, and goes with anything.",
		length: 1.6,
		turnShare: 0.6,
		order: null,
		cutsWords: true,
		make: (stage) => {
			const far = stage.size * 0.07 * stage.amount;

			for (const part of stage.parts) {
				const { at, span } = stage.comesIn(part);
				stage.pose(part, [
					{ at, y: far, ease: EASE.settle },
					{ at: at + span, y: 0 },
				]);
				stage.pose(part, [
					{ at, opacity: 0, ease: "easeOut" },
					{ at: at + span * 0.55, opacity: 1 },
				]);

				if (stage.goesOut) {
					const out = stage.goesOutAt(part);
					stage.pose(part, [
						{ at: out.at, y: 0, ease: [0.5, 0, 0.75, 0] },
						{ at: out.at + out.span, y: -far * 0.8 },
					]);
					stage.pose(part, [
						{ at: out.at + out.span * 0.25, opacity: 1, ease: "easeIn" },
						{ at: out.at + out.span, opacity: 0 },
					]);
				}
			}
		},
	},
	{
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
	},
	{
		id: "type",
		name: "Type",
		family: "in",
		hint: "Typed out letter by letter behind a blinking cursor, then deleted.",
		length: 1.6,
		turnShare: 0,
		waitsShare: 0,
		order: "leftToRight",
		cutsWords: true,
		whyOff: (stage) => (stage.inRow ? null : "Needs letters or parts that stand in a row."),
		make: (stage) => {
			// What lies on another part (a mark's waves) is typed with it.
			const typed = stage.parts.filter((part) => part.on === null);
			const order = [...typed].sort((a, b) => a.turn - b.turn);
			const hostOf = (part: IPart): IPart => (part.on ? hostOf(part.on) : part);
			const { box } = stage;
			const height = box.maxY - box.minY;
			const wide = Math.max(height * 0.07, 2);
			const gap = wide * 0.9;
			const atStart = order[0].box.minX;
			const isBackwards = stage.order === "rightToLeft";
			const after = (part: IPart) =>
				isBackwards ? part.box.minX - gap - wide : part.box.maxX + gap;
			// Fingers don't keep time: each key comes a little early or late.
			const beat = (i: number, count: number, who: IPart) =>
				Math.min((i + 0.5 + (stage.chance(who, "beat") - 0.5) * 0.55) / count, 0.98);
			const lead = stage.inLength * 0.16;
			const comes = order.map(
				(part, i) => stage.start + lead + beat(i, order.length, part) * (stage.inLength - lead),
			);
			const goes = order.map(
				(_, i) =>
					stage.outStart + stage.outLength * (0.1 + 0.75 * ((order.length - i) / order.length)),
			);

			for (const part of stage.parts) {
				const i = order.indexOf(hostOf(part));
				stage.pose(part, [
					{ at: stage.start, opacity: 0, ease: "hold" },
					{ at: comes[i], opacity: 1, ease: "hold" },
					...(stage.goesOut ? [{ at: goes[i], opacity: 0, ease: "hold" as const }] : []),
				]);
			}

			const last = stage.parts[stage.parts.length - 1];
			const cursor = stage.addShape(
				polylineShape(
					cornersOf({
						minX: 0,
						maxX: wide,
						minY: box.minY - height * 0.06,
						maxY: box.maxY + height * 0.06,
					}),
					true,
					{
						name: "Cursor",
						fill: { kind: "solid", color: colorOfPart(order[order.length - 1]) },
						stroke: { ...newShape().stroke, enabled: false },
					},
				),
				last.shapes[last.shapes.length - 1],
			);
			const home = isBackwards ? order[0].box.maxX - wide : atStart;
			stage.setting(cursor.id, "transform.x", [
				{ at: stage.start, value: home, ease: "hold" },
				...order.map((part, i) => ({ at: comes[i], value: after(part), ease: "hold" as const })),
				...(stage.goesOut
					? order
							.map((_, i) => ({
								at: goes[i],
								value: i === 0 ? home : after(order[i - 1]),
								ease: "hold" as const,
							}))
							.reverse()
					: []),
			]);
			const typedBy = Math.max(...comes);
			const blink = 0.5;
			const until = stage.goesOut ? stage.outStart : typedBy + blink * 4;
			const blinks: number[] = [];

			for (let at = typedBy + blink; at < until - 0.1; at += blink) {
				blinks.push(at);
			}

			stage.setting(cursor.id, "opacity", [
				{ at: stage.start, value: 1, ease: "hold" },
				...blinks.map((at, i) => ({ at, value: i % 2 === 0 ? 0 : 1, ease: "hold" as const })),
				...(stage.goesOut
					? [
							{ at: until, value: 1, ease: "hold" as const },
							{ at: stage.outStart + stage.outLength, value: 0 },
						]
					: [{ at: until, value: 0 }]),
			]);
		},
	},
	{
		id: "gather",
		name: "Gather",
		family: "in",
		hint: "Loose dots swirl together into the drawing, and it scatters into dots again.",
		length: 2.2,
		turnShare: 0.75,
		order: null,
		cutsWords: false,
		make: (stage) => {
			const shapes = stage.parts.flatMap((part) => part.shapes.map((shape) => ({ part, shape })));
			const spots = shapes.map(({ shape }) => spotsOn(shape));
			// A mirrored or turned shape has its dots as many times over as it's drawn.
			const all =
				spots.reduce(
					(sum, one, i) => sum + one.area * symmetryMatrices(shapes[i].shape).length,
					0,
				) || 1;
			/** How far apart the dots lie on the page: as close as that many of them can. */
			const apart = Math.sqrt(all / MOST_DOTS);
			shapes.forEach(({ part, shape }, i) => {
				const scale = sizeOnPage(shape);
				const own = Math.min(apart, Math.sqrt(spots[i].area / 5)) / scale;
				// Thin lines are close to nothing by area, and would take a dot for every pixel.
				const most = Math.max((MOST_DOTS * 1.5 * spots[i].area) / all, 1200 / shapes.length, 4);
				const points = own > 0 ? spots[i].lie(own, most) : [];
				const size = Math.min(Math.max(spots[i].width ?? own * 0.74, 0.5), 200);
				const { at, span } = stage.comesIn(part);
				const out = stage.goesOutAt(part);
				const [slot] = paintsOf(shape);

				if (points.length === 0 || !slot) {
					return;
				}

				const swirl = `${stage.nextId()}s`;
				const far = (stage.size * 0.34 * stage.amount) / scale;
				const dots = stage.addShape(
					stage.namedAfter(
						newShape({
							name: `${shape.name} dots`,
							points: points.map((spot) => makePoint(spot, true)),
							groupId: shape.groupId,
							transform: shape.transform,
							origin: shape.origin,
							symmetry: shape.symmetry,
							follow: bareCopyOf(shape).follow,
							fill: null,
							opacity: 0,
							stroke: { ...newShape().stroke, enabled: false },
							dots: { ...newShape().dots, enabled: true, size, color: mainColorOf(slot.paint) },
							effects: [
								{
									id: swirl,
									kind: "wiggle",
									enabled: true,
									amount: 0,
									cycleCount: 1,
									phase: 0,
									angle: 90,
									waveLength: 120,
								},
							],
						}),
						swirl,
					),
					shape,
				);
				const shown = shape.opacity;
				stage.setting(dots.id, "opacity", [
					{ at, value: 0, ease: "easeOut" },
					{ at: at + span * 0.2, value: shown, ease: "linear" },
					{ at: at + span * 0.72, value: shown, ease: EASE.swing },
					{ at: at + span, value: 0 },
					...(stage.goesOut
						? [
								{ at: out.at, value: 0, ease: "easeOut" as const },
								{ at: out.at + out.span * 0.2, value: shown, ease: "linear" as const },
								{ at: out.at + out.span * 0.55, value: shown, ease: "easeInOut" as const },
								{ at: out.at + out.span, value: 0 },
							]
						: []),
				]);
				stage.setting(dots.id, `effects.${swirl}.amount`, [
					{ at, value: far, ease: [0.2, 0.7, 0.2, 1] },
					{ at: at + span * 0.68, value: 0, ease: "linear" },
					...(stage.goesOut
						? [
								{ at: out.at + out.span * 0.15, value: 0, ease: [0.6, 0, 0.8, 0.5] as TEaseCurve },
								{ at: out.at + out.span, value: far * 0.8 },
							]
						: []),
				]);
				stage.setting(shape.id, "opacity", [
					{ at: at + span * 0.52, value: 0, ease: EASE.swing },
					{ at: at + span * 0.86, value: shown },
					...(stage.goesOut
						? [
								{ at: out.at, value: shown, ease: EASE.swing },
								{ at: out.at + out.span * 0.3, value: 0 },
							]
						: []),
				]);
			});
		},
	},
];

/** More glowing shapes than this would make every frame wait: each is a blur of its own. */
const MOST_GLOWING = 40;

/** How many dots a drawing gathers from, all together. */
const MOST_DOTS = 900;

const glowReach = (stage: TStage) => Math.min(Math.max(stage.size * 0.035, 4), 40);

const colorOfPart = (part: IPart) => {
	const slot = part.shapes.flatMap(paintsOf)[0];

	return slot ? mainColorOf(slot.paint) : "#ffffff";
};

/** Where dots lie on what a shape shows, so far apart: in even rows over its filled surfaces, or along its lines. */
const spotsOn = (
	shape: TShape,
): { area: number; width?: number; lie: (apart: number, most: number) => TVec[] } => {
	const index = indexShape(shape);
	const filled = topologyOf(shape).surfaces.filter((surface) => paintOfSurface(shape, surface.key));
	const areas = filled.map((surface) => polygonsOfSurface(surface, index));
	const scale = sizeOnPage(shape) ** 2;

	if (areas.length > 0) {
		const { minX, minY, maxX, maxY } = localBoundsOf(shape);
		const area = areas.reduce(
			(sum, [outer, ...holes]) =>
				sum +
				Math.abs(signedArea(outer)) -
				holes.reduce((all, hole) => all + Math.abs(signedArea(hole)), 0),
			0,
		);

		return {
			area: Math.max(area, 0) * scale,
			lie: (apart) => {
				const spots: TVec[] = [];
				const [across, down] = [apart * 1.075, apart * 0.93];

				for (let row = 0; minY + (row + 0.5) * down < maxY; row++) {
					for (let x = minX + across * (row % 2 === 0 ? 0.25 : 0.75); x < maxX; x += across) {
						const spot: TVec = [x, minY + (row + 0.5) * down];

						if (areas.some((polygons) => isInsidePolygons(polygons, spot))) {
							spots.push(spot);
						}
					}
				}

				return spots;
			},
		};
	}

	const curves = shape.edges.flatMap((edge) => {
		const [a, b] = [index.pointById.get(edge.a), index.pointById.get(edge.b)];

		return a && b ? [curveOfEdge(edge, [a.x, a.y], [b.x, b.y])] : [];
	});
	const total = curves.reduce((sum, curve) => sum + curveLength(curve), 0);

	return {
		area: total * shape.stroke.width * scale,
		width: shape.stroke.width,
		lie: (_, most) => {
			const step = Math.max(shape.stroke.width * 1.15, total / most);

			return curves.flatMap((curve) => {
				const count = Math.max(Math.round(curveLength(curve) / step), 1);

				return Array.from({ length: count }, (_, i) => pointOnCurve(curve, (i + 0.5) / count));
			});
		},
	};
};
