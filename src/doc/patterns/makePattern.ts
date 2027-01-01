import type { IPatternMade } from "#/doc/patterns/shared/patternMade";

import { withFinishSheet } from "../finishes/finishSheet";
import { newId } from "../ids";
import { makeGroup } from "../makers";
import type { TGroup } from "../schema";
import type { TShape } from "../schema/shape";

import { ascii as asciiDrawn } from "./ascii/ascii";
import { blackHole } from "./blackHole/blackHole";
import { botanicalIn } from "./botanical/botanical";
import { carved } from "./carved/carved";
import { circuitBoard } from "./circuitBoard/circuitBoard";
import { isometricCityIn } from "./city/city";
import { turnedColors } from "./colors";
import { coral } from "./coral/coral";
import { ditherIn } from "./dither/dither";
import { engravingIn } from "./engraving/engraving";
import { figures as figuresDrawn } from "./figures/figures";
import { flux } from "./flux/flux";
import { folded } from "./folded/folded";
import { clipOf, clippedToBox, frameShapes } from "./frame";
import { glassLights as glassLightsDrawn } from "./glassLights/glassLights";
import { grownIn } from "./growth/grown";
import { guillocheIn } from "./guilloche/guilloche";
import { heatmapIn } from "./heatMap/heat";
import { markShapeOf, patternKindOf, variantOf } from "./kinds/kinds";
import type { TBox, TPatternKind } from "./kinds/kindTypes";
import { layersIn, ringsIn, washIn } from "./layers/layers";
import { lightBars as lightBarsIn } from "./lightBars/lightBars";
import { takesOutlines } from "./lines";
import { map } from "./map/map";
import { marbling } from "./marbling/marbling";
import { blobsIn, bubblesIn, dotsIn } from "./marks/marks";
import { metro } from "./metro/metroPattern";
import { midCentury } from "./midCentury/midCentury";
import { nuIndustrialIn } from "./nuIndustrial/nuIndustrial";
import { oneLineIn } from "./oneLine/oneLine";
import { opArtIn } from "./opArt/opArt";
import type { TPattern } from "./patternSchema";
import { petals } from "./petals/petals";
import { pixelLandIn } from "./pixelLand/pixelLand";
import { readouts as readoutsDrawn } from "./readouts/readouts";
import { ridgelinesIn } from "./ridgelines/ridgelines";
import { sashikoIn } from "./sashiko/sashiko";
import { scanlines as scanlinesIn } from "./scanlines/scanlines";
import { shardsAcross } from "./shared/across/shardsAcross";
import { archesIn } from "./shared/arches";
import { confettiIn } from "./shared/confetti";
import { contoursIn } from "./shared/contours";
import { cropOf, croppedShapes } from "./shared/crop";
import { flowIn } from "./shared/flow";
import { placedLine } from "./shared/linePaint";
import { lineStrokeOf, meshShape } from "./shared/mesh";
import { plaidIn } from "./shared/plaid";
import { withWholeDashes } from "./shared/repeats/stripeRepeats";
import { meshAcross } from "./shared/repeats/tilingRepeats";
import { isRepeating } from "./shared/repeats/whyNoRepeat";
import { scalesIn } from "./shared/scales";
import { truchetIn, withOwnEnds } from "./shared/truchet";
import { type IWrap, wrapOf } from "./shared/wrap";
import { boxInsideMargin } from "./sizes";
import { spectrogramIn } from "./spectrogram/spectrogram";
import { splitColor as splitColorIn } from "./splitColor/splitColor";
import {
	hexagonsIn,
	raysIn,
	shardsIn,
	splintersIn,
	squaresIn,
	stripesIn,
	trianglesIn,
} from "./tilings/basicTilings";
import {
	bricksIn,
	cellsIn,
	chevronsIn,
	cubesIn,
	herringboneIn,
	type IMesh,
	penroseIn,
	quiltIn,
} from "./tilings/tilings";
import { turing as turingDrawn } from "./turing/turing";
import { weaveIn } from "./weave/weave";
import { wireframe } from "./wireframe/wireframe";

const MESHES: Partial<Record<TPatternKind, (options: TPattern, wrap?: IWrap) => IMesh>> = {
	triangles: trianglesIn,
	shards: (options, wrap) => ({
		cells: wrap ? shardsAcross(options, wrap).own : shardsIn(options),
	}),
	splinters: (options, wrap) => ({ cells: splintersIn(options, wrap) }),
	cells: cellsIn,
	squares: squaresIn,
	hexagons: hexagonsIn,
	cubes: cubesIn,
	bricks: bricksIn,
	herringbone: herringboneIn,
	chevrons: chevronsIn,
	quilt: quiltIn,
	penrose: penroseIn,
	stripes: stripesIn,
	rays: raysIn,
};

const OTHERS: Partial<Record<TPatternKind, (options: TPattern, wrap?: IWrap) => IPatternMade>> = {
	bubbles: bubblesIn,
	rings: ringsIn,
	dots: dotsIn,
	blobs: blobsIn,
	wash: washIn,
	plaid: plaidIn,
	contours: contoursIn,
	arches: archesIn,
	scales: scalesIn,
	confetti: confettiIn,
	truchet: truchetIn,
	flow: flowIn,
	heatmap: heatmapIn,
	dither: ditherIn,
	nuIndustrial: nuIndustrialIn,
	sashiko: sashikoIn,
	ridgelines: ridgelinesIn,
	isometricCity: isometricCityIn,
	weave: weaveIn,
	oneLine: oneLineIn,
	opArt: opArtIn,
	pixelLand: pixelLandIn,
	guilloche: guillocheIn,
	botanical: botanicalIn,
	engraving: engravingIn,
	spectrogram: spectrogramIn,
	scanlines: scanlinesIn,
	growth: grownIn,
	splitColor: splitColorIn,
	lightBars: lightBarsIn,
	glassLights: glassLightsDrawn,
	ascii: asciiDrawn,
	wireframe,
	readouts: readoutsDrawn,
	figures: figuresDrawn,
	turing: turingDrawn,
	circuitBoard,
	coral,
	flux,
	carved,
	blackHole,
	folded,
	midCentury,
	marbling,
	map,
	metro,
	petals,
};

/**
 * What a pattern is before its finishes: its shapes, and the groups they're in.
 * One that repeats is made for its tile, the box.
 * `shown` asks for more of the sheet its tiles make, from the same settings.
 */
const unfinishedPattern = (options: TPattern, shown?: TBox): IPatternMade => {
	const repeats = isRepeating(options);
	// A tile that repeats has no edge to leave a margin at or draw a border round.
	const { box, margin } = boxInsideMargin(options.box, repeats ? 0 : options.margin);

	if (!(box.maxX - box.minX > 1) || !(box.maxY - box.minY > 1) || options.colors.length === 0) {
		return { shapes: [], groups: [] };
	}

	// Made for the box inside the margin, with its kind's own variant and marks.
	// The group keeps the settings as they were given.
	const within = {
		...options,
		box,
		variant: variantOf(options),
		markShape: markShapeOf(options),
		colors: turnedColors(options),
	};
	const kind = patternKindOf(options.kind);
	const wrap = repeats ? wrapOf(box, options.repeatLayout, shown) : undefined;
	const clip = clipOf(options, margin, box, wrap);
	const cells = MESHES[kind.id];

	if (cells) {
		const group = makeGroup(kind.name, { pattern: options });
		const frame = wrap ? [] : frameShapes(options, margin, box);
		const inGroup = (shape: TShape) => ({ ...shape, groupId: group.id });
		const mesh = wrap ? meshAcross(within, wrap, cells) : cells(within);
		const own = clippedToBox(clip, group, [meshShape(kind.name, mesh, within, wrap)]);

		return {
			shapes: [...own.shapes, ...frame.map(inGroup)],
			groups: [group, ...own.groups],
		};
	}

	const made = (OTHERS[kind.id] ?? layersIn)(within, wrap);
	// Filled shapes outlined, when asked: everything but what they lie on.
	// Centred, the outline is the shape's own stroke.
	// To a side, it's a line of its own, placed by `placedLine()`.
	const placedGroups: TGroup[] = [];
	const isOutlined = (shape: TShape) => shape.name !== "Backdrop" && shape.fill !== null;
	const outlineOf = (shape: TShape) =>
		withWholeDashes(lineStrokeOf(within), made.lineLengths?.get(shape.id));
	const shapes =
		options.hasLines && takesOutlines(within)
			? made.shapes.flatMap((shape) => {
					if (!isOutlined(shape)) {
						return [shape];
					}

					const isInDashes = !!wrap && !!made.startsDashesAtCorners && within.lineStyle !== "solid";

					if (within.linePosition === "center" && !isInDashes) {
						return [{ ...shape, stroke: outlineOf(shape) }];
					}

					const line: TShape = {
						...shape,
						...(isInDashes && withOwnEnds(shape)),
						id: `${shape.id}-line`,
						name: `${shape.name} outline`,
						fill: null,
						surfaces: {},
						stroke: outlineOf(shape),
						glow: { ...shape.glow, enabled: false },
					};
					const placed = placedLine(shape, line, within.linePosition);
					placedGroups.push(...placed.groups);

					return [...placed.under, shape, ...placed.over];
				})
			: made.shapes;
	const groups = [
		// The settings are the outermost group's; a group inside it is only part of what's drawn.
		...made.groups.map((group) =>
			group.parentId === null ? { ...group, name: kind.name, pattern: options } : group,
		),
		...placedGroups,
	];
	const groupId = shapes.find((shape) => shape.groupId)?.groupId ?? null;
	const frame = wrap ? [] : frameShapes(options, margin, box);
	const inGroup = (shape: TShape) => ({ ...shape, groupId });
	const top = groups.find((group) => group.id === groupId);
	const own = top ? clippedToBox(clip, top, shapes) : { shapes, groups: [] };
	const [inner] = own.groups;
	const inside = (group: TGroup) =>
		inner && top && group.parentId === top.id ? { ...group, parentId: inner.id } : group;

	return {
		shapes: [...own.shapes, ...frame.map(inGroup)],
		groups: [...groups.map(inside), ...own.groups],
	};
};

let lastWhole: { key: string; made: IPatternMade } | null = null;

/**
 * A pattern cropped in its picture: made whole.
 * The whole one is kept, so while only where it's cropped changes nothing has to be made again.
 */
const croppedPattern = (options: TPattern, crop: TPattern["crop"]): IPatternMade => {
	// The frame is made below, and doesn't make another pattern of it.
	const whole = { ...options, marginPaint: null, borders: [], finishes: [] };
	const key = JSON.stringify({ ...whole, crop: null });

	if (lastWhole?.key !== key) {
		lastWhole = { key, made: unfinishedPattern(whole) };
	}

	const { shapes, groups } = lastWhole.made;

	if (shapes.length === 0) {
		return { shapes: [], groups: [] };
	}

	const { box, margin } = boxInsideMargin(options.box, options.margin);
	const ids = new Map(groups.map(({ id }) => [id, newId()]));
	const own = (id: string | null) => (id === null ? null : (ids.get(id) ?? id));
	const [edge, ...rest] = shapes;
	const [top] = groups;

	return {
		shapes: [
			{ ...edge, id: newId(), groupId: own(edge.groupId) },
			...croppedShapes(rest, crop, box).map((shape) => ({
				...shape,
				id: newId(),
				groupId: own(shape.groupId),
			})),
			...frameShapes(options, margin, box).map((shape) => ({ ...shape, groupId: own(top.id) })),
		],
		groups: groups.map((group) => ({
			...group,
			id: own(group.id) as string,
			parentId: own(group.parentId),
			pattern: group.pattern && options,
		})),
	};
};

/** The shapes of a pattern, the lowest first with its finishes over them, and the group they're in. */
export const makePattern = (options: TPattern, shown?: TBox): IPatternMade => {
	const crop = cropOf(options);

	return withFinishSheet(
		crop ? croppedPattern(options, crop) : unfinishedPattern(options, shown),
		options,
	);
};
