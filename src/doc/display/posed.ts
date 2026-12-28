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

import { type TPath } from "../geometry/path";
import { type IShapeIndex, type ITopology } from "../geometry/topology";
import { type IFacetLightSpot } from "../look/facets";
import { type TDoc } from "../schema";
import { type TBlend } from "../schema/look";
import { type TShape, type TTransform } from "../schema/shape";

import { type IDrawLayer } from "./drawList";

/** A shape at one moment, with what's needed to draw it and to find things in it. */
export interface IPosedShape {
	/** The shape as stored. */
	base: TShape;
	/** The shape at this moment: keyframes and effects applied. */
	shape: TShape;
	/** From the shape's own space to the document's, and back. */
	matrix: TMatrix;
	inverse: TMatrix;
	/** The same for each copy its symmetry draws, the shape itself first. */
	copies: TMatrix[];
	topology: ITopology;
	/** The posed points and edges by id. */
	index: IShapeIndex;
	/** The shapes that mask it: it shows only inside the areas each of them encloses. */
	masks: IPosedShape[];
	/** The groups it's in that fade or blend as one, the outermost first. */
	layers: IDrawLayer[];
	/** Which of its pixel picture's frames shows. */
	pixelFrameId?: string;
	/** Where the lights of its facets are, when they're other shapes: in its own space, with how far each reaches there. */
	facetLights?: IFacetLightSpot[];
}

export interface IScene {
	doc: TDoc;
	time: number;
	shapes: IPosedShape[];
	byId: Map<string, IPosedShape>;
	/** What the riders with a trail draw behind themselves at this moment. */
	trails: IPosedTrail[];
}

/** A rider's trail at one moment: an outline to fill in bands, each with its own colour. */
export interface IPosedTrail {
	/** The shape or group that leaves it. */
	riderId: string;
	/** It's drawn just under this shape: the rider, or the lowest shape of a group that rides. */
	underShapeId: string;
	/** Outlines on the page. */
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
				// A kaleidoscope: every other copy is the mirror image of its neighbour.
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
