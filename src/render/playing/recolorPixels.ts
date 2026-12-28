type TColor = [number, number, number];

const channelsOf = (hex: string): TColor => [
	Number.parseInt(hex.slice(1, 3), 16),
	Number.parseInt(hex.slice(3, 5), 16),
	Number.parseInt(hex.slice(5, 7), 16),
];

/** How finely colors are told apart: five bits of each channel. */
const BITS = 5;

/**
 * Gives a picture drawn in one set of colors those of another: each pixel is as far along the
 * second as it was along the first. What's drawn between two colors, or glows, comes out near
 * enough to be shown until the real picture is there. The colors are `#rrggbb`.
 */
export const recolorPixels = (pixels: Uint8ClampedArray, from: string[], to: string[]) => {
	const [before, after] = [from.map(channelsOf), to.map(channelsOf)];
	const steps = before.length - 1;
	const known = new Int32Array(1 << (BITS * 3)).fill(-1);
	const colorFor = (r: number, g: number, b: number) => {
		let [least, at] = [Number.POSITIVE_INFINITY, 0];

		for (let i = 0; i < steps; i++) {
			const [a, c] = [before[i], before[i + 1]];
			const [x, y, z] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
			const along =
				((r - a[0]) * x + (g - a[1]) * y + (b - a[2]) * z) / (x * x + y * y + z * z || 1);
			const t = Math.min(Math.max(along, 0), 1);
			const off = (a[0] + x * t - r) ** 2 + (a[1] + y * t - g) ** 2 + (a[2] + z * t - b) ** 2;

			if (off < least) {
				[least, at] = [off, (i + t) / steps];
			}
		}

		const place = at * (after.length - 1);
		const i = Math.min(Math.floor(place), after.length - 2);
		const [a, c] = [after[i], after[i + 1]];
		const channel = (k: 0 | 1 | 2) => Math.round(a[k] + (c[k] - a[k]) * (place - i));

		return (channel(0) << 16) | (channel(1) << 8) | channel(2);
	};
	const drop = 8 - BITS;

	for (let i = 0; i < pixels.length; i += 4) {
		const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
		const key = ((r >> drop) << (BITS * 2)) | ((g >> drop) << BITS) | (b >> drop);

		if (known[key] < 0) {
			known[key] = colorFor(r, g, b);
		}

		pixels[i] = known[key] >> 16;
		pixels[i + 1] = (known[key] >> 8) & 255;
		pixels[i + 2] = known[key] & 255;
	}
};
