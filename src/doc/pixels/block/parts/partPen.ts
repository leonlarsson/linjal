import type { TMaterial } from "../../paint/ramps";
import { textureOf } from "../../paint/textureList";
import { type ITexture, texelAt } from "../../paint/textures";
import { type IPen, oneOf, placeOfMaterial, SHEET, SHEET_X, SHEET_Y, thrown } from "../pen";
import type { TPart, TPlace, TThrown } from "../recipe";
import { colorOfText, PLAIN, type TFilled } from "../settings";

export type TDot = (
	right: number,
	up: number,
	shade: number,
	nx?: number,
	ny?: number,
	options?: { of?: TMaterial; glows?: boolean },
) => void;

/**
 * What draws one part of a block: its color and texture, and the simple forms the parts are made of.
 * `dx` and `dy` further on, on the other side of the middle if it's the mirrored one.
 */
export const partPenOf = (
	part: TFilled<TPart>,
	pen: IPen,
	dx: number,
	dy: number,
	isOther: boolean,
) => {
	const { random, scale, sheet } = pen;
	const isOwnColor = part.of === undefined || part.of === PLAIN;
	const { of, tone } = colorOfText(isOwnColor ? "stone" : oneOf(part.of ?? "", random));
	const base = thrown(part.shade, random, 4) + tone;
	const [facesRight, facesDown] = part.faces ?? [0, 0];
	const named =
		typeof part.texture === "string" ? textureOf(oneOf(part.texture, random)) : undefined;
	const texture: ITexture | undefined =
		named ??
		(typeof part.texture === "object"
			? {
					id: "",
					name: "",
					of,
					...part.texture,
					jointOf: part.texture.jointOf && colorOfText(part.texture.jointOf).of,
				}
			: undefined);
	const textureIsOf = !isOwnColor ? of : (texture?.of ?? of);
	const side = (isOther ? -1 : 1) * (pen.isFlipped ? -1 : 1);

	const set = (
		X: number,
		Y: number,
		material: TMaterial,
		shade: number,
		nx: number,
		ny: number,
		glows: boolean,
	) => {
		if (X < 0 || Y < 0 || X >= SHEET || Y >= SHEET) {
			return;
		}

		const i = Y * SHEET + X;
		sheet.of[i] = placeOfMaterial(material);
		sheet.shade[i] = shade;
		sheet.nx[i] = nx;
		sheet.ny[i] = ny;
		sheet.glows[i] = glows ? 1 : 0;
		const { box } = sheet;
		box.left = Math.min(box.left, X);
		box.right = Math.max(box.right, X);
		box.top = Math.min(box.top, Y);
		box.bottom = Math.max(box.bottom, Y);
	};
	const dot: TDot = (right, up, shade, nx, ny, options) => {
		const x = Math.round(right);
		const y = Math.round(up);
		const X = SHEET_X + pen.x + x * side - (side < 0 ? 1 : 0);
		const Y = SHEET_Y - pen.y - y - 1;
		const texel =
			texture && !options?.of ? texelAt(texture, x + 512, 512 - y, textureIsOf) : undefined;
		const glows = options?.glows ?? part.glows ?? false;
		set(
			X,
			Y,
			options?.of ?? texel?.of ?? of,
			shade + (texel?.shade ?? 0),
			((nx ?? 0) + facesRight + (texel?.nx ?? 0) * 0.7) * side,
			(ny ?? 0) + facesDown + (texel?.ny ?? 0) * 0.7,
			glows || texel?.glows === true,
		);
	};
	const n = (value: TThrown | undefined, otherwise = 0) => thrown(value, random, otherwise) * scale;
	const place = (at: TPlace | undefined): [number, number] => [
		n(at?.[0]) + dx * scale,
		n(at?.[1]) + dy * scale,
	];
	const size = (value: readonly [TThrown, TThrown]): [number, number] => [
		Math.max(1, Math.round(n(value[0]))),
		Math.max(1, Math.round(n(value[1]))),
	];

	/** Every pixel of a shape between its left and right end on each row, and where across it each is, -1 to 1. */
	const rows = (
		fromUp: number,
		toUp: number,
		endsAt: (up: number) => readonly [number, number] | null,
		paint: (x: number, y: number, across: number, isEnd: boolean) => void,
	) => {
		for (let y = Math.round(fromUp); y < Math.round(toUp); y++) {
			const ends = endsAt(y + 0.5);

			if (!ends) {
				continue;
			}

			const from = Math.round(ends[0]);
			const to = Math.max(from + 1, Math.round(ends[1]));

			for (let x = from; x < to; x++) {
				paint(
					x,
					y,
					to - from < 2 ? 0 : ((x + 0.5 - from) / (to - from)) * 2 - 1,
					x === from || x === to - 1,
				);
			}
		}
	};
	const ball = (
		cx: number,
		cy: number,
		rx: number,
		ry: number,
		paint: (x: number, y: number, u: number, v: number) => void,
	) => {
		for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
			for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
				const u = (x + 0.5 - cx) / Math.max(0.5, rx);
				const v = (y + 0.5 - cy) / Math.max(0.5, ry);

				if (u * u + v * v <= 1) {
					paint(x, y, u, v);
				}
			}
		}
	};
	const clump = (
		shapes: readonly (readonly string[])[],
		x: number,
		y: number,
		shade: number,
		nx: number,
		ny: number,
		options?: Parameters<TDot>[5],
	) => {
		const shape = shapes[Math.floor(random() * shapes.length)] ?? [];
		shape.forEach((row, j) => {
			for (let i = 0; i < row.length; i++) {
				if (row[i] === "#") {
					dot(
						x + i - row.length / 2,
						y - j + shape.length / 2,
						shade - (j === shape.length - 1 && shape.length > 1 ? 1 : 0),
						nx,
						ny,
						options,
					);
				}
			}
		});
	};
	const stick = (
		ax: number,
		ay: number,
		bx: number,
		by: number,
		thick: number,
		thin: number,
		sag: number,
	) => {
		const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 1.6) + 1;
		const length = Math.max(1, Math.hypot(bx - ax, by - ay));
		const acrossX = -(by - ay) / length;
		const acrossY = (bx - ax) / length;

		for (let i = 0; i <= steps; i++) {
			const t = i / steps;
			const x = ax + (bx - ax) * t;
			const y = ay + (by - ay) * t - sag * 4 * t * (1 - t);
			const half = (thick + (thin - thick) * t) / 2;

			if (half <= 0.75) {
				dot(x - 0.5, y - 0.5, base, 0, -0.15);
				continue;
			}

			for (let k = -half; k <= half; k += 0.5) {
				const lean = k / half;
				dot(
					x + acrossX * k - 0.5,
					y + acrossY * k - 0.5,
					base,
					acrossX * lean * 0.9,
					-acrossY * lean * 0.9,
				);
			}
		}
	};

	return { pen, random, scale, side, of, base, dot, n, place, size, rows, ball, clump, stick };
};

export type TPartPen = ReturnType<typeof partPenOf>;

/** Draws a part of one kind. */
export type TDrawsPart<K extends TPart["part"]> = (
	part: TFilled<Extract<TPart, { part: K }>>,
	pen: TPartPen,
) => void;
