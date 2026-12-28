import { topologyOf } from "#/doc/geometry/topology/findSurfaces";
import { paintOfSurface } from "#/doc/geometry/topology/surfaceFills";
import { mainColorOf } from "#/doc/look/paint/paintToCss";
import { type TPaint } from "#/doc/schema/paint";
import { type TShape } from "#/doc/schema/shape";

import { bareCopyOf, floodedPaint, isMesh, paintsOf } from "../paints";
import { type IPart } from "../parts";
import { boxOnPage, type ITurn, sizeOnPage, type TStage } from "../stage";
import { EASE } from "../timing";
import { type IReadyMotion } from "../types";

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

const lineOf = (paint: TPaint): TPaint =>
	paint.kind === "solid" || paint.kind === "linear" || paint.kind === "radial"
		? paint
		: { kind: "solid", color: mainColorOf(paint) };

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

/** A mesh has more colours than can each be flooded in. */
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

export const DRAW: IReadyMotion = {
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
};
