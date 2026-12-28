import { type z } from "zod";

import { clamp, round } from "#/lib/math";

import { pointOfProperty, settingPathOf, surfaceOfProperty } from "../animation/animatable";
import { EFFECTS } from "../animation/effects";
import { numbersIn } from "../checking/schemaWalk";
import { DOCUMENT_ID, DocSchema, type TDoc } from "../schema";
import { type TTrack } from "../schema/animation";
import { PaintSchema, StrokePaintSchema } from "../schema/paint";

import { LENGTHS } from "./lengths";

/** Where the parts that have lists of their own are in the document. */
export const PART_PATHS = { shape: "shapes.*", group: "groups.*", guide: "guides.*" };

const PAINT = "paint";

const PAINT_ROOTS = new Map<z.ZodType, string>([
	[PaintSchema, PAINT],
	[StrokePaintSchema, PAINT],
]);

const under = (parent: string, paths: string[]) => paths.map((path) => `${parent}.${path}`);

const DOC_NUMBERS = numbersIn(DocSchema, PAINT_ROOTS);

const RANGES = new Map([...DOC_NUMBERS.numbers, ...numbersIn(PaintSchema, PAINT_ROOTS).numbers]);

const LENGTH_PATHS = new Set([
	...under(PART_PATHS.shape, LENGTHS.shape),
	...under(PART_PATHS.group, LENGTHS.group),
	...under(PART_PATHS.guide, LENGTHS.guide),
	...under(PAINT, LENGTHS.paint),
	...LENGTHS.document,
]);

/** Every path on the way to a length or a paint, so whatever leads to neither is left untouched. */
const LEADS = new Set(
	[...LENGTH_PATHS, ...DOC_NUMBERS.rootsAt.keys()].flatMap((path) => {
		const segments = path.split(".");

		return segments.map((_, i) => segments.slice(0, i + 1).join("."));
	}),
);

const PX_EFFECTS = new Set<string>(
	EFFECTS.filter((info) => info.isAmountInPx).map((info) => info.kind),
);

const EFFECT_AMOUNT = /(^|\.)effects\.\*\.amount$/;

/** What `scaleDoc()` gives: the document, and the lengths that couldn't go as far as asked. */
export interface IScaledDoc {
	doc: TDoc;
	/** Paths of settings in use that stopped at the end of their range (`shapes.*.stroke.width`). */
	limited: Set<string>;
}

interface IPass {
	by: number;
	limited: Set<string>;
}

/** Kept to a ten-thousandth of a px, so scaling there and back doesn't fill the file with digits. */
const scaledLength = (value: number, path: string, isInUse: boolean, pass: IPass) => {
	const wanted = round(value * pass.by, 4);
	const { min, max } = RANGES.get(path) ?? {
		min: Number.NEGATIVE_INFINITY,
		max: Number.POSITIVE_INFINITY,
	};
	const fits = clamp(wanted, min, max);

	if (isInUse && fits !== wanted) {
		pass.limited.add(path);
	}

	return fits;
};

/** Whether a group of settings is switched off, so where its lengths end up shows nowhere. */
const isOff = (value: object) =>
	("enabled" in value && value.enabled === false) ||
	("pattern" in value && value.pattern === "none");

const scaled = <T>(value: T, given: string, isInUse: boolean, pass: IPass): T => {
	const path = DOC_NUMBERS.rootsAt.get(given) ?? given;

	if (typeof value === "number") {
		return LENGTH_PATHS.has(path) ? (scaledLength(value, path, isInUse, pass) as T) : value;
	}

	if (typeof value !== "object" || value === null || (path !== PAINT && !LEADS.has(path))) {
		return value;
	}

	if (Array.isArray(value)) {
		return value.map((item) => scaled(item, `${path}.*`, isInUse, pass)) as T;
	}

	const isShown = isInUse && !isOff(value);
	const next: Record<string, unknown> = {};

	for (const [key, one] of Object.entries(value)) {
		const at = `${path}.${key}`;
		next[key] =
			EFFECT_AMOUNT.test(at) && !PX_EFFECTS.has((value as { kind?: string }).kind ?? "")
				? one
				: scaled(one, at, isShown, pass);
	}

	return next as T;
};

const scaledTrack = (doc: TDoc, track: TTrack, pass: IPass): TTrack => {
	const { property, shapeId } = track;
	const asLengthOf = (path: string): TTrack => ({
		...track,
		keys: track.keys.map((key) => ({
			...key,
			value: Array.isArray(key.value)
				? (key.value.map((one) => scaled(one, path, true, pass)) as [number, number])
				: scaled(key.value, path, true, pass),
		})),
	});

	if (pointOfProperty(property) !== null) {
		return asLengthOf("shapes.*.points.*.x");
	}

	if (surfaceOfProperty(property) !== null) {
		return asLengthOf(PAINT);
	}

	if (shapeId === DOCUMENT_ID) {
		return asLengthOf(property);
	}

	const shape = doc.shapes.find((one) => one.id === shapeId);
	const owner = shape ?? doc.groups.find((one) => one.id === shapeId);
	const setting = owner && settingPathOf(owner, property);

	if (!owner || !setting) {
		return track;
	}

	if (EFFECT_AMOUNT.test(setting)) {
		const effect = owner.effects.find((one) => property === `effects.${one.id}.amount`);

		if (!effect || !PX_EFFECTS.has(effect.kind)) {
			return track;
		}
	}

	const path = `${shape ? PART_PATHS.shape : PART_PATHS.group}.${setting}`;

	return asLengthOf(LENGTH_PATHS.has(`${path}.*`) ? `${path}.*` : path);
};

/**
 * The document drawn `by` times as large, its artboard too.
 * A length that would leave its setting's range stops at the end of it, and is told in `limited`.
 */
export const scaleDoc = (doc: TDoc, by: number): IScaledDoc => {
	const pass: IPass = { by, limited: new Set() };

	if (by === 1 || !(by > 0) || !Number.isFinite(by)) {
		return { doc, limited: pass.limited };
	}

	const next: TDoc = {
		...doc,
		width: Math.max(Math.round(doc.width * by), 1),
		height: Math.max(Math.round(doc.height * by), 1),
		background: scaled(doc.background, "background", true, pass),
		shapes: scaled(doc.shapes, "shapes", true, pass),
		groups: scaled(doc.groups, "groups", true, pass),
		guides: scaled(doc.guides, "guides", true, pass),
		animation: {
			...doc.animation,
			tracks: doc.animation.tracks.map((track) => scaledTrack(doc, track, pass)),
		},
	};

	return { doc: next, limited: pass.limited };
};
