import type { TShape } from "./schema/shape";

/** Whether texts and stamps can go along a shape: anything drawn with lines that isn't a text. */
export const isLineShape = (shape: TShape) => !shape.text && shape.edges.length > 0;
