import { RAMP_LENGTH, rampPixels } from "#/doc/gradients/gradientRamp";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { pngAround, pngRowsOf } from "#/doc/look/grain";
import { gradientFromLink } from "#/editor/gradients/gradientLink";
import { seededRandom } from "#/lib/math";
import { SHARED_PICTURE } from "#/lib/shares";

import { type IShareStore, readShare } from "./shares";

/** How many pixels there are between two places it's worked out at: it's all soft. */
const STEP = 5;

/**
 * A gradient's colors running into each other, for a server, which has no graphics card.
 * It isn't the gradient itself, but nobody would take it for another's.
 */
export const paintedColors = (gradient: TGradient, { width, height } = SHARED_PICTURE) => {
	const ramp = rampPixels(gradient);
	const random = seededRandom(gradient.seed + 1);
	const waves = Array.from({ length: 5 }, () => ({
		x: (random() - 0.5) * 9,
		y: (random() - 0.5) * 12,
		from: random() * Math.PI * 2,
	}));
	const across = Math.ceil(width / STEP) + 1;
	const down = Math.ceil(height / STEP) + 1;
	const tones = new Float32Array(across * down);

	for (let row = 0; row < down; row++) {
		for (let column = 0; column < across; column++) {
			let [x, y] = [column / across, row / across];

			for (const wave of waves) {
				const bend = Math.sin(x * wave.x + y * wave.y + wave.from) * 0.2;
				[x, y] = [x + bend, y - bend * 0.8];
			}

			tones[row * across + column] = 0.5 - 0.5 * Math.cos((x * 0.7 + y * 1.6) * Math.PI * 1.9);
		}
	}

	const pixels = new Uint8ClampedArray(width * height * 4);

	for (let y = 0; y < height; y++) {
		const row = Math.floor(y / STEP);
		const v = y / STEP - row;

		for (let x = 0; x < width; x++) {
			const column = Math.floor(x / STEP);
			const u = x / STEP - column;
			const at = row * across + column;
			const above = tones[at] + (tones[at + 1] - tones[at]) * u;
			const below = tones[at + across] + (tones[at + across + 1] - tones[at + across]) * u;
			const from = Math.round((above + (below - above) * v) * (RAMP_LENGTH - 1)) * 4;
			const to = (y * width + x) * 4;
			pixels[to] = ramp[from];
			pixels[to + 1] = ramp[from + 1];
			pixels[to + 2] = ramp[from + 2];
			pixels[to + 3] = 255;
		}
	}

	return pixels;
};

/** The picture a shared gradient's link is previewed with, or 404 where there's none. */
export const sharedPictureAnswer = async (id: string, store?: IShareStore) => {
	const found = store && (await readShare(store, "gradient", id));
	const gradient = found && gradientFromLink(found.text);

	if (!gradient) {
		return new Response("No gradient here.", { status: 404 });
	}

	const { width, height } = SHARED_PICTURE;
	const rows = pngRowsOf(paintedColors(gradient), width, height);
	const squeezed = new Blob([rows]).stream().pipeThrough(new CompressionStream("deflate"));
	const zlib = new Uint8Array(await new Response(squeezed).arrayBuffer());

	return new Response(new Uint8Array(pngAround(zlib, width, height)), {
		headers: {
			"Content-Type": "image/png",
			// A shared one never changes.
			"Cache-Control": "public, max-age=86400",
			"X-Robots-Tag": "noindex",
		},
	});
};
