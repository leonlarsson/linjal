import type { TPath } from "../geometry/path";
import type { TBackground } from "../schema";

/** The background's pattern as lines or dots across the whole artboard. */
export const patternPath = (background: TBackground, width: number, height: number): TPath => {
	const size = Math.max(background.patternSize, 2);
	const path: TPath = [];

	switch (background.pattern) {
		case "none":
			break;
		case "grid":
			for (let x = 0; x <= width; x += size) {
				path.push(["M", x, 0], ["L", x, height]);
			}

			for (let y = 0; y <= height; y += size) {
				path.push(["M", 0, y], ["L", width, y]);
			}

			break;
		case "dots":
			for (let x = size / 2; x <= width; x += size) {
				for (let y = size / 2; y <= height; y += size) {
					path.push(["O", x, y, Math.max(background.patternLineWidth, 0.3)]);
				}
			}

			break;
		case "hexagons": {
			// Pointy-top hexagons, `size` across their flats.
			// Each draws three of its six sides and its neighbours draw the rest.
			const radius = size / Math.sqrt(3);
			const rowHeight = radius * 1.5;

			for (let row = -1; row * rowHeight <= height + radius; row++) {
				const shift = row % 2 === 0 ? 0 : size / 2;

				for (let x = -size + shift; x <= width + size; x += size) {
					const y = row * rowHeight;
					path.push(
						["M", x - size / 2, y + radius / 2],
						["L", x - size / 2, y - radius / 2],
						["L", x, y - radius],
						["L", x + size / 2, y - radius / 2],
					);
				}
			}

			break;
		}
		case "triangles": {
			const rowHeight = (size * Math.sqrt(3)) / 2;

			for (let y = 0; y <= height; y += rowHeight) {
				path.push(["M", 0, y], ["L", width, y]);
			}

			const slant = height / Math.sqrt(3);

			for (let x = -slant - size; x <= width + slant + size; x += size) {
				path.push(["M", x, 0], ["L", x + slant, height]);
				path.push(["M", x, 0], ["L", x - slant, height]);
			}

			break;
		}
	}

	return path;
};
