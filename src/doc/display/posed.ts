import {
	around,
	degToRad,
	IDENTITY,
	invert,
	multiply,
	rotation,
	scaling,
	TAU,
	type TMatrix,
	translation,
} from "#/lib/math";

import type { TPath } from "../geometry/path";
import { type ITopology } from "../geometry/topology/findSurfaces";
import { type IShapeIndex } from "../geometry/topology/shapeIndex";
import type { IFacetLightSpot } from "../look/facets";
import type { TDoc } from "../schema";
import type { TBlend } from "../schema/look";
import type { TShape, TTransform } from "../schema/shape";

import type { IDrawLayer } from "./drawList";

/** A shape at one moment, with what's needed to draw it and to find things in it. */
export interface IPosedShape {
	base: TShape;
	shape: TShape;
	matrix: TMatrix;
	inverse: TMatrix;
	copies: TMatrix[];
	topology: ITopology;
	index: IShapeIndex;
	/** The shapes that mask it: it shows only inside the areas each of them encloses. */
	masks: IPosedShape[];
	layers: IDrawLayer[];
	pixelFrameId?: string;
	facetLights?: IFacetLightSpot[];
}

export interface IScene {
	doc: TDoc;
	time: number;
	shapes: IPosedShape[];
	byId: Map<string, IPosedShape>;
	trails: IPosedTrail[];
}

/** A rider's trail at one moment: an outline to fill in bands, each with its own colour. */
export interface IPosedTrail {
	riderId: string;
	underShapeId: string;
	bands: { path: TPath; color: string }[];
	opacity: number;
	glowRadius: number;
	blend: TBlend;
}

/** From a shape's own space to the document's: resized and turned around its origin, then moved. */
export const matrixOfShape = (shape: Pick<TShape, "transform" | "origin">): TMatrix => {
	const { x, y, rotation: degrees, scaleX, scaleY } = shape.transform;

	if (x === 0 && y === 0 && degrees === 0 && scaleX === 1 && scaleY === 1) {
		return IDENTITY;
	}

	return multiply(
		translation(x, y),
		around(shape.origin, multiply(rotation(degToRad(degrees)), scaling(scaleX, scaleY))),
	);
};

/** The copies a shape's symmetry draws, in its own space, itself (the identity) first. */
export const symmetryMatrices = (shape: Pick<TShape, "symmetry" | "origin">): TMatrix[] => {
	const { kind, copyCount, isMirrored } = shape.symmetry;
	const flipX = around(shape.origin, scaling(-1, 1));
	const flipY = around(shape.origin, scaling(1, -1));

	switch (kind) {
		case "none":
			return [IDENTITY];
		case "mirrorX":
			return [IDENTITY, flipX];
		case "mirrorY":
			return [IDENTITY, flipY];
		case "mirrorBoth":
			return [IDENTITY, flipX, flipY, multiply(flipX, flipY)];
		case "radial": {
			const copies: TMatrix[] = [];

			for (let i = 0; i < copyCount; i++) {
				const turn = around(shape.origin, rotation((i * TAU) / copyCount));
				copies.push(isMirrored && i % 2 === 1 ? multiply(turn, flipY) : turn);
			}

			return copies;
		}
	}
};

/** Moves posed shapes by a matrix on the page, after everything else that places them. */
export const movePosed = (those: IPosedShape[], by: TMatrix) => {
	for (const posed of those) {
		posed.matrix = multiply(by, posed.matrix);
		posed.inverse = invert(posed.matrix);
		posed.copies = posed.copies.map((copy) => multiply(by, copy));
	}
};

export const isAtRest = (transform: TTransform) =>
	transform.x === 0 &&
	transform.y === 0 &&
	transform.rotation === 0 &&
	transform.scaleX === 1 &&
	transform.scaleY === 1;
