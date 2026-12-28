import type { TShape } from "./schema/shape";

/** The names shapes are given as they're drawn: a second one of a kind gets a number. */
const DRAWN_NAMES = new Set([
	"Rectangle",
	"Ellipse",
	"Polygon",
	"Star",
	"Grid",
	"Line",
	"Outline",
	"Dots",
	"Sketch",
]);

/**
 * Tells freshly drawn shapes apart: one that would share its maker's name with a shape
 * already there becomes "Rectangle 2", "Rectangle 3"… Names anyone typed are left alone.
 */
export const numberDrawnNames = (shapes: TShape[], isNew: (shape: TShape) => boolean) => {
	const fresh = shapes.filter((shape) => isNew(shape) && DRAWN_NAMES.has(shape.name));

	if (fresh.length === 0) {
		return;
	}

	const taken = new Set(
		shapes.filter((shape) => !fresh.includes(shape)).map((shape) => shape.name),
	);

	for (const shape of fresh) {
		const base = shape.name;

		if (taken.has(base)) {
			let count = 2;

			while (taken.has(`${base} ${count}`)) {
				count++;
			}

			shape.name = `${base} ${count}`;
		}

		taken.add(shape.name);
	}
};

/** One name for several things: the name alone for one, "Name 1", "Name 2"… for more. */
export const numberedNames = (name: string, count: number) =>
	count === 1 ? [name] : Array.from({ length: count }, (_, i) => `${name} ${i + 1}`);
