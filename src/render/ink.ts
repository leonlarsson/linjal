import { mixColors } from "#/lib/color";
import type { TMatrix, TVec } from "#/lib/math";

/** How a line looks while it's drawn. */
export interface IInkLook {
	/** Its colors from the middle out, and how far from the middle the second is reached, in px. */
	colors: [string, string];
	middle: TVec;
	reach: number;
	/** In px of the page, as the copies' places are. */
	width: number;
	/** Where each copy lies, the line itself first. */
	copies: TMatrix[];
}

/** How many times coarser the glow's canvas is: shown at the page's size, that alone softens it. */
const GLOW_COARSENESS = 4;
/**
 * A glow from its edge in: how much wider than its line each step is, and how bright. Where two
 * meet the brighter one stays, so pieces and copies that lie over one another don't add up.
 */
const GLOW_STEPS = [
	[10, 0.13],
	[8, 0.2],
	[6.2, 0.28],
	[4.6, 0.37],
	[3.2, 0.46],
];
/** Over how many spots a line grows to its width from where it's begun. */
const GROWS_OVER = 24;

const middleOf = (a: TVec, b: TVec): TVec => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/**
 * A line as it's drawn, at once: only the new piece of it goes on the canvas, once for each of
 * its copies, so it costs the same however long the line is. Its glow, where there's a canvas for
 * one, is the same pieces, wider and fainter step by step, on a coarse canvas that costs little. The
 * fine picture comes after and takes its place.
 */
export const inkOn = (line: HTMLCanvasElement, glow: HTMLCanvasElement | null = null) => {
	const fine = {
		canvas: line,
		ctx: line.getContext("2d"),
		ratioOf: () => Math.min(devicePixelRatio, 2),
	};
	const coarse = glow && {
		canvas: glow,
		ctx: glow.getContext("2d"),
		ratioOf: () => 1 / GLOW_COARSENESS,
	};
	const layers = coarse ? [fine, coarse] : [fine];
	let look: IInkLook | null = null;
	let spots: TVec[] = [];
	const clear = () => {
		for (const { canvas, ctx, ratioOf } of layers) {
			const width = Math.max(Math.round(line.clientWidth * ratioOf()), 1);
			const height = Math.max(Math.round(line.clientHeight * ratioOf()), 1);

			if (canvas.width !== width || canvas.height !== height) {
				canvas.width = width;
				canvas.height = height;
			}

			ctx?.setTransform(1, 0, 0, 1, 0, 0);
			ctx?.clearRect(0, 0, width, height);
		}
	};
	/** Each canvas ready to draw on in the page's px, and the same once more for each copy. */
	const onEach = (draw: (ctx: CanvasRenderingContext2D, glowWidth: number | null) => void) => {
		if (!look) {
			return;
		}

		const passes = [
			{ ...fine, glowWidth: null, light: 1 },
			...(coarse ? GLOW_STEPS.map(([glowWidth, light]) => ({ ...coarse, glowWidth, light })) : []),
		];
		const { colors, middle, reach, copies } = look;

		for (const { canvas, ctx, glowWidth, light } of passes) {
			if (!ctx) {
				continue;
			}

			ctx.globalCompositeOperation = glowWidth === null ? "source-over" : "lighten";
			// Round the middle, which every copy shares, so one does for them all.
			const paint = ctx.createRadialGradient(...middle, 0, ...middle, reach);
			colors.forEach((color, i) => {
				paint.addColorStop(i, mixColors("#000000", color, light));
			});
			ctx.strokeStyle = paint;
			ctx.fillStyle = paint;
			ctx.lineCap = "round";
			ctx.lineJoin = "round";
			const ratio = canvas.width / Math.max(line.clientWidth, 1);

			for (const [a, b, c, d, e, f] of copies) {
				ctx.setTransform(a * ratio, b * ratio, c * ratio, d * ratio, e * ratio, f * ratio);
				draw(ctx, glowWidth);
			}
		}
	};
	const begin = (next: IInkLook) => {
		look = next;
		spots = [];
	};
	const add = (more: TVec[]) => {
		const from = Math.max(spots.length, 1);
		spots.push(...more);

		if (!look || spots.length < 2) {
			return;
		}

		const { width } = look;
		// From the middle of the last piece on, through the spots, to the middle of the newest.
		const path = new Path2D();
		path.moveTo(...(from === 1 ? spots[0] : middleOf(spots[from - 2], spots[from - 1])));

		for (let i = from; i < spots.length; i++) {
			path.quadraticCurveTo(...spots[i - 1], ...middleOf(spots[i - 1], spots[i]));
		}

		const grown = 0.3 + 0.7 * Math.min(from / GROWS_OVER, 1);
		onEach((ctx, glowWidth) => {
			ctx.lineWidth = width * (glowWidth ?? grown);
			ctx.stroke(path);
		});
	};

	return {
		clear,
		begin,
		add,
		/** A whole line in one go. */
		whole: (next: IInkLook, all: TVec[]) => {
			begin(next);

			// Piece by piece, so it grows to its width as it did.
			for (let i = 0; i < all.length; i += GROWS_OVER / 4) {
				add(all.slice(i, i + GROWS_OVER / 4));
			}
		},
		/** Where a line would be begun, in each of its copies. */
		dots: (next: IInkLook, spot: TVec) => {
			look = next;
			const { width } = next;
			onEach((ctx, glowWidth) => {
				ctx.beginPath();
				ctx.arc(...spot, width * (glowWidth === null ? 1 : glowWidth / 2), 0, Math.PI * 2);
				ctx.fill();
			});
		},
	};
};

export type TInk = ReturnType<typeof inkOn>;
