import { patternsFillingArtboard } from "#/doc/artboard";
import { buildDisplayList, type IDisplayList, type IDrawGroup } from "#/doc/displayList";
import { membersOf } from "#/doc/groups";
import { POINTS_PER_MM, type TPrintSettings } from "#/doc/paper";
import { pathToSvg } from "#/doc/path";
import { withPatternsAt } from "#/doc/patternMotion";
import { isRepeating } from "#/doc/patternRepeats";
import { variantOf, withPatternRemade } from "#/doc/patterns";
import { writePdf } from "#/doc/pdfWriter";
import { floorOf, type IPrintLayout, layOutPrint } from "#/doc/printLayout";
import type { TDoc } from "#/doc/schema";
import type { IBounds, TMatrix } from "#/lib/math";

import { drawDisplayList, glowPixelsOf } from "./drawCanvas";

/**
 * A document on paper: its drawing as it's printed, going on past the artboard where the paper is
 * cut, and the PDF of it. The dialog's preview is drawn from the same pages.
 */

/** How finely what has to be a picture is printed. */
const DOTS_PER_INCH = 300;

/** How soft a glow is where it's made, in its own px: any finer adds nothing anyone could see. */
const MOST_BLUR = 8;

/** The most pixels a part drawn as a picture has. */
const MOST_PIXELS = 24_000_000;

/** How long, in pixels, the pictures are that drawings are compared on. */
const LOOK_SIZE = 500;
const EDGE_LOOK_SIZE = 1600;

/** How much of 255 one of a color's three parts must differ to be seen as another color. */
const SEEN_APART = 12;

/** How many pixels to either side of an edge are looked at. */
const EDGE_DEPTH = 24;

/** A document's drawing at one moment, with as much round its artboard as a print shows. */
export interface IPrintable {
	list: IDisplayList;
	layout: IPrintLayout;
}

/** The drawing in a box of the page's px, small, on white as paper is. */
const lookAt = (list: IDisplayList, box: IBounds, scale: number) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(Math.round(width * scale), 1);
	canvas.height = Math.max(Math.round(height * scale), 1);
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx) {
		return null;
	}
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	drawDisplayList(ctx, list, [scale, 0, 0, scale, -box.minX * scale, -box.minY * scale], {
		clipsToArtboard: false,
	});
	return ctx.getImageData(0, 0, canvas.width, canvas.height);
};

/** Whether two pixels are of colors anyone would see apart. */
const areApart = (a: Uint8ClampedArray, i: number, b: Uint8ClampedArray, j: number) =>
	Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2])) >
	SEEN_APART;

/** Whether two documents look the same inside the artboard. */
const looksSame = (one: TDoc, other: TDoc, time: number) => {
	const box = { minX: 0, minY: 0, maxX: one.width, maxY: one.height };
	const scale = LOOK_SIZE / Math.max(one.width, one.height);
	const [a, b] = [one, other].map((doc) => lookAt(buildDisplayList(doc, time), box, scale)?.data);
	if (!a || !b) {
		return false;
	}
	let changed = 0;
	for (let i = 0; i < a.length; i += 4) {
		changed += areApart(a, i, b, i) ? 1 : 0;
	}
	return changed / (a.length / 4) < 0.002;
};

/**
 * Whether the drawing goes on past its artboard as if the artboard weren't there. One that ends
 * there changes right at the edge, along more of it than it does between any lines beside each
 * other a little further in: a sky with only the background past it, dots cut in half.
 */
const goesOnPast = (doc: TDoc, time: number, reach: number) => {
	// The artboard's own pattern always goes on, and its lines may well lie along the edge.
	const bare: TDoc = { ...doc, background: { ...doc.background, pattern: "none" } };
	const list = buildDisplayList(bare, time, reach);
	const { width, height } = doc;
	const scale = Math.min(EDGE_LOOK_SIZE / Math.max(width, height), 1);
	// The edge lies between two whole pixels of the look, so a clean end there is a clean step.
	const depth = EDGE_DEPTH / scale;
	const edges: { box: IBounds; isRow: boolean; isFar: boolean }[] = [
		{ box: { minX: 0, minY: -depth, maxX: width, maxY: depth }, isRow: true, isFar: false },
		{
			box: { minX: 0, minY: height - depth, maxX: width, maxY: height + depth },
			isRow: true,
			isFar: true,
		},
		{ box: { minX: -depth, minY: 0, maxX: depth, maxY: height }, isRow: false, isFar: false },
		{
			box: { minX: width - depth, minY: 0, maxX: width + depth, maxY: height },
			isRow: false,
			isFar: true,
		},
	];
	return edges.every(({ box, isRow, isFar }) => {
		const look = lookAt(list, box, scale);
		if (!look) {
			return false;
		}
		const { data } = look;
		const length = isRow ? look.width : look.height;
		/** The share of the edge along which the drawing `from` and `to` px inside it differ. */
		const changeBetween = (from: number, to: number) => {
			const [a, b] = [from, to].map((inside) =>
				isFar ? EDGE_DEPTH - 1 - inside : EDGE_DEPTH + inside,
			);
			let count = 0;
			for (let along = 0; along < length; along++) {
				const [i, j] = [a, b].map(
					(line) => (isRow ? line * look.width + along : along * look.width + line) * 4,
				);
				count += areApart(data, i, data, j) ? 1 : 0;
			}
			return count / length;
		};
		// Two px apart, so a line drawn along the edge, half of it past it, counts as ending too.
		const usual = Array.from({ length: EDGE_DEPTH - 3 }, (_, at) =>
			changeBetween(at + 1, at + 3),
		).sort((one, other) => one - other);
		const middle = usual[Math.floor(usual.length / 2)];
		return changeBetween(0, -2) <= middle * 1.5 + 0.01;
	});
};

/**
 * The document with the patterns that fill its artboard made as much larger as is printed round
 * it, where that leaves them as they were inside: one that repeats goes on for as long as it's
 * asked to, while most others would be laid out anew. As it is at `time`, not moving. `isWhole`
 * says that there's nothing else in it, so all of it goes on.
 */
const withPatternsPast = (whole: TDoc, time: number, reach: number) => {
	const still = withPatternsAt(whole, time);
	const { remadeIds } = patternsFillingArtboard(still);
	const box = {
		minX: -reach,
		minY: -reach,
		maxX: whole.width + reach,
		maxY: whole.height + reach,
	};
	const largerIds = new Set<string>();
	const made = remadeIds.reduce((doc, id) => {
		const pattern = doc.groups.find((group) => group.id === id)?.pattern;
		if (!pattern) {
			return doc;
		}
		const remade = isRepeating({ ...pattern, variant: variantOf(pattern) })
			? withPatternRemade(doc, id, pattern, box)
			: withPatternRemade(doc, id, {
					...pattern,
					box,
					margin: pattern.margin > 0 ? pattern.margin + reach : 0,
				});
		const larger = drawnFromShapes(doc, remade, id);
		if (!looksSame(doc, larger, time)) {
			return doc;
		}
		largerIds.add(id);
		return larger;
	}, still);
	const inLarger = new Set([...largerIds].flatMap((id) => membersOf(made, id)).map(({ id }) => id));
	return { doc: made, isWhole: made.shapes.every(({ id }) => inLarger.has(id)) };
};

/** Whether a document is one pattern that repeats and nothing else, so it can go on over any paper. */
export const isRepeatingDoc = (doc: TDoc) => {
	const { remadeIds } = patternsFillingArtboard(doc);
	const [id] = remadeIds;
	const pattern = doc.groups.find((group) => group.id === id)?.pattern;
	return (
		remadeIds.length === 1 &&
		!!pattern &&
		isRepeating({ ...pattern, variant: variantOf(pattern) }) &&
		membersOf(doc, id).length === doc.shapes.length
	);
};

/** The settings as they hold for a document: one that doesn't repeat is fitted to its paper. */
export const printSettingsFor = (doc: TDoc, settings: TPrintSettings): TPrintSettings =>
	settings.placement === "repeat" && !isRepeatingDoc(doc)
		? { ...settings, placement: "fit" }
		: settings;

/** A document's pattern laid over an artboard of another size, and `reach` px past it. */
const withTilesAcross = (
	whole: TDoc,
	time: number,
	{ width, height }: { width: number; height: number },
	reach: number,
): TDoc => {
	const still = withPatternsAt(whole, time);
	const [id] = patternsFillingArtboard(still).remadeIds;
	const pattern = still.groups.find((group) => group.id === id)?.pattern;
	if (!pattern) {
		return whole;
	}
	const box = { minX: -reach, minY: -reach, maxX: width + reach, maxY: height + reach };
	const remade = withPatternRemade(still, id, pattern, box);
	return { ...drawnFromShapes(still, remade, id), width, height };
};

/**
 * A document with a pattern's group made anew, drawn from its shapes from here on: made again from
 * its settings, it would be its old size.
 */
const drawnFromShapes = (
	doc: TDoc,
	remade: Pick<TDoc, "shapes" | "groups">,
	groupId: string,
): TDoc => ({
	...doc,
	shapes: remade.shapes,
	groups: remade.groups.map((group) =>
		group.id === groupId ? { ...group, pattern: null } : group,
	),
	animation: {
		...doc.animation,
		tracks: doc.animation.tracks.filter(
			(track) => track.shapeId !== groupId || !track.property.startsWith("pattern."),
		),
	},
});

/** What a document's bleed came to, kept while only the paper changes. */
const preparedOf = new WeakMap<TDoc, Map<string, { doc: TDoc; goesOn: boolean }>>();

const withDrawingPast = (doc: TDoc, time: number, reach: number) => {
	const key = `${time}|${reach.toFixed(2)}`;
	const known = preparedOf.get(doc) ?? new Map<string, { doc: TDoc; goesOn: boolean }>();
	preparedOf.set(doc, known);
	const kept = known.get(key);
	if (kept) {
		return kept;
	}
	const { doc: larger, isWhole } = withPatternsPast(doc, time, reach);
	const made = { doc: larger, goesOn: isWhole || goesOnPast(larger, time, reach) };
	if (known.size > 8) {
		known.clear();
	}
	known.set(key, made);
	return made;
};

/** One moment of a document laid on its paper. */
export const printableOf = (doc: TDoc, time: number, wanted: TPrintSettings): IPrintable => {
	const settings = printSettingsFor(doc, wanted);
	const layout = layOutPrint(doc, settings, true);
	if (layout.tiles) {
		const size = {
			width: doc.width * layout.tiles[0],
			height: doc.height * layout.tiles[1],
		};
		const across = withTilesAcross(doc, time, size, layout.reach);
		return { list: buildDisplayList(across, time, layout.reach), layout };
	}
	if (layout.reach === 0) {
		return { list: buildDisplayList(doc, time), layout };
	}
	const { doc: larger, goesOn } = withDrawingPast(doc, time, layout.reach);
	return goesOn
		? { list: buildDisplayList(larger, time, layout.reach), layout }
		: { list: buildDisplayList(doc, time), layout: layOutPrint(doc, settings, false) };
};

/**
 * The picture a poster's sheets each show a part of, drawn once: a heavy drawing on forty sheets
 * would else be drawn forty times. Its left top corner is where the first sheet's part starts.
 */
const pictureOfSheets = ({ list, layout }: IPrintable, scale: number) => {
	const [{ artworks }] = layout.pages;
	const [{ matrix, clip }] = artworks;
	const { width, height } = layout.poster?.finished ?? layout.picture;
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(Math.ceil(width * POINTS_PER_MM * scale), 1);
	canvas.height = Math.max(Math.ceil(height * POINTS_PER_MM * scale), 1);
	const ctx = canvas.getContext("2d");
	const [size, , , , x, y] = matrix.map((part) => part * scale);
	if (ctx) {
		const view: TMatrix = [size, 0, 0, size, x - clip.minX * scale, y - clip.minY * scale];
		drawDisplayList(ctx, list, view, { clipsToArtboard: false });
	}
	return { canvas, fromX: matrix[4] - clip.minX, fromY: matrix[5] - clip.minY };
};

/** Every page as it's printed, laid out as `floorOf()` says, `scale` pixels to a point. */
export const drawPrintPages = (
	ctx: CanvasRenderingContext2D,
	printable: IPrintable,
	scale: number,
) => {
	const { list, layout } = printable;
	const { places } = floorOf(layout);
	const picture = layout.poster ? pictureOfSheets(printable, scale) : null;
	ctx.save();
	layout.pages.forEach(({ width, height, artworks, marks }, i) => {
		// On whole pixels, so every sheet has the same crisp edges.
		const [left, top] = [places[i].x, places[i].y].map((at) => Math.round(at * scale));
		ctx.setTransform(scale, 0, 0, scale, left, top);
		ctx.fillStyle = "#ffffff";
		ctx.fillRect(0, 0, width, height);
		for (const { matrix, clip } of artworks) {
			ctx.save();
			ctx.beginPath();
			ctx.rect(clip.minX, clip.minY, clip.maxX - clip.minX, clip.maxY - clip.minY);
			ctx.clip();
			const view = matrix.map((part) => part * scale) as TMatrix;
			view[4] += left;
			view[5] += top;
			if (picture) {
				ctx.setTransform(1, 0, 0, 1, 0, 0);
				ctx.drawImage(
					picture.canvas,
					Math.round(view[4] - picture.fromX * scale),
					Math.round(view[5] - picture.fromY * scale),
				);
			} else {
				drawDisplayList(ctx, list, view, { clipsToArtboard: false });
			}
			ctx.restore();
		}
		ctx.setTransform(scale, 0, 0, scale, left, top);
		for (const { path, lineWidth, isWhite } of marks) {
			const drawn = new Path2D(pathToSvg(path));
			ctx.fillStyle = isWhite ? "#ffffff" : "#000000";
			ctx.strokeStyle = ctx.fillStyle;
			if (lineWidth === null) {
				ctx.fill(drawn);
			} else {
				// Never thinner than a preview's own pixels can show.
				ctx.lineWidth = Math.max(lineWidth, 0.75 / scale);
				ctx.stroke(drawn);
			}
		}
	});
	ctx.restore();
};

/**
 * Shapes drawn as one and blurred, as the pixels of a picture of `box`, at `scale` to one of the
 * document's px.
 */
const blurredPixelsOf = (groups: IDrawGroup[], blur: number, box: IBounds, scale: number) => {
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(Math.round(width * scale), 1);
	canvas.height = Math.max(Math.round(height * scale), 1);
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx) {
		return null;
	}
	// By itself on nothing: how it's mixed in is the file's to say.
	const layer = { id: "blurred", opacity: 1, blend: "normal" as const, blur };
	const list: IDisplayList = {
		width,
		height,
		backdrop: [],
		groups: groups.map((group) => ({ ...group, layers: [layer, ...(group.layers ?? [])] })),
	};
	const [across, down] = [canvas.width / width, canvas.height / height];
	drawDisplayList(ctx, list, [across, 0, 0, down, -box.minX * across, -box.minY * down], {
		clipsToArtboard: false,
	});
	return { box, pixels: ctx.getImageData(0, 0, canvas.width, canvas.height) };
};

export interface IPdfExportOptions {
	time: number;
	settings: TPrintSettings;
	breathe: () => Promise<void>;
	onProgress?: (share: number) => void;
}

/** A document as a PDF, one moment of it on its paper. */
export const exportPdf = async (
	doc: TDoc,
	{ time, settings, breathe, onProgress }: IPdfExportOptions,
): Promise<Blob> => {
	const { list, layout } = printableOf(doc, time, settings);
	const { scale, reach, pages } = layout;
	const room = {
		minX: -reach,
		minY: -reach,
		maxX: list.width + reach,
		maxY: list.height + reach,
	};
	const pixelsPerUnit = (scale * DOTS_PER_INCH) / 72;
	const most = Math.sqrt(MOST_PIXELS / ((room.maxX - room.minX) * (room.maxY - room.minY)));
	const scaleFor = (radius: number) => Math.min(pixelsPerUnit, most, (MOST_BLUR * 2) / radius);
	const { parts } = await writePdf(list, {
		title: doc.name,
		pages,
		bleed: reach,
		madeAt: new Date(),
		drawGlow: (group) => glowPixelsOf(group, room, scaleFor(group.glow?.radius ?? 1)),
		drawBlurred: (groups, blur) => blurredPixelsOf(groups, blur, room, scaleFor(blur)),
		pixelsPerUnit,
		breathe,
		onProgress,
	});
	return new Blob(parts as Uint8Array<ArrayBuffer>[], { type: "application/pdf" });
};
