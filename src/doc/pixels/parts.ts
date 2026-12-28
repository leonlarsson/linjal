import type { IBlockLook, IBlockRecipe, TSets } from "#/doc/pixels/recipe";
import type { TValues } from "#/doc/pixels/settings";
import { filledPart, holds, inVersion, valuesOf } from "#/doc/pixels/settings";

import { clamp, hashAt, noiseAt, seededRandom } from "./field";
import { type IPen, oneOf, placeOfMaterial, SHEET, SHEET_X, SHEET_Y, thrown } from "./pen";
import type { TMaterial } from "./ramps";
import type { IHeldBlock, TPart, TPlace, TThrown } from "./recipe";
import { colorOfText, heldOf, PLAIN, stirred, type TFilled } from "./settings";
import { textureOf } from "./textureList";
import { type ITexture, texelAt } from "./textures";

const TURN = Math.PI * 2;
/** How deep blocks stand inside blocks. */
const MOST_INSIDE = 4;
/** Clumps of leaves, drawn by hand: what makes a crown read as leaves and not as noise. */
const LEAVES: Record<1 | 2 | 3, readonly (readonly string[])[]> = {
	1: [["##", "#."], [".#", "##"], ["##"], ["#.", "##"]],
	2: [
		[".##.", "####", ".##."],
		[".#..", "###.", ".###"],
		["..##", "####", "##.."],
		[".##", "###", ".#."],
		["##.", "###", ".##"],
	],
	3: [
		[".###..", "######", ".#####", "..##.."],
		["..###", "#####", "####.", ".##.."],
		[".##.#.", "######", "#####.", ".###.."],
	],
};

type TDot = (
	right: number,
	up: number,
	shade: number,
	nx?: number,
	ny?: number,
	options?: { of?: TMaterial; glows?: boolean },
) => void;

/** Draws one part of a block, `dx` and `dy` further on, on the other side of the middle if mirrored. */
export const drawPart = (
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
	/** A pixel, by how far right of the middle and how high it is. */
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

	/** What lies on a part's leaves, and how much: the shade says how light it is there. */
	const tipsOf = (tips: { of: string; much: number } | undefined) => {
		const { of: ofTips, tone: pale } = colorOfText(tips?.of ?? "sky");

		return { much: Number(tips?.much ?? 0), shade: 5.4 + pale, options: { of: ofTips } };
	};

	switch (part.part) {
		case "box": {
			const [x, y] = place(part.at);
			const [w, h] = size(part.size);
			const left = Math.round(x - w / 2);
			const round = Math.min((part.round ?? 0) * scale, w / 2, h / 2);
			rows(
				y,
				y + h,
				(up) => {
					const fromTop = Math.round(y) + h - up;
					const fromFoot = up - Math.round(y);
					const near = Math.min(fromTop, fromFoot);
					const inset =
						near < round ? round - Math.sqrt(Math.max(0, round * round - (round - near) ** 2)) : 0;

					return [left + inset, left + w - inset];
				},
				(px, py, across, isEnd) => {
					const isTop = py === Math.round(y) + h - 1;
					const isFoot = py === Math.round(y);
					dot(
						px,
						py,
						base,
						part.isFlat || !isEnd || w < 3 ? 0 : across < 0 ? -0.7 : 0.7,
						part.isFlat || h < 3 ? 0 : isTop ? -0.8 : isFoot ? 0.6 : 0,
					);
				},
			);
			break;
		}
		case "ball": {
			const [x, y] = place(part.at);
			const [w, h] = size(part.size);
			const { keeps } = part;
			ball(Math.round(x * 2) / 2, Math.round(y * 2) / 2, w / 2, h / 2, (px, py, u, v) => {
				if (
					(keeps === "top" && v < 0) ||
					(keeps === "bottom" && v > 0) ||
					(keeps === "left" && u > 0) ||
					(keeps === "right" && u < 0)
				) {
					return;
				}

				dot(px, py, base, u * 0.95, -v * 0.95);
			});
			break;
		}
		case "tube": {
			const [x, y] = place(part.at);
			const [w, h] = size(part.size);
			const top = part.top === undefined ? w : n(part.top);
			const bulge = n(part.bulge);
			const lean = n(part.lean);
			rows(
				y,
				y + h,
				(up) => {
					const t = clamp((up - y) / h, 0, 1);
					const half = (w + (top - w) * t) / 2 + bulge * 4 * t * (1 - t);
					const middle = x + lean * t * t;

					return half < 0.4 ? [middle - 0.5, middle + 0.5] : [middle - half, middle + half];
				},
				(px, py, across) => {
					const isTop = py === Math.round(y + h) - 1;

					if (isTop && part.isOpen) {
						dot(px, py, base - 2.4, 0, 0);

						return;
					}

					dot(px, py, base, across * 0.95, isTop ? -0.5 : 0);
				},
			);
			break;
		}
		case "bar": {
			const from = place(part.from);
			const to = place(part.to);
			const thick = n(part.thick, 1);
			stick(
				from[0],
				from[1],
				to[0],
				to[1],
				thick,
				part.thin === undefined ? thick : n(part.thin),
				n(part.sag),
			);
			break;
		}
		case "shape": {
			const points = part.points.map(place);
			const ups = points.map(([, up]) => up);

			for (let y = Math.floor(Math.min(...ups)); y < Math.max(...ups); y++) {
				const crossed: number[] = [];
				points.forEach(([ax, ay], i) => {
					const [bx, by] = points[(i + 1) % points.length] ?? [ax, ay];
					const up = y + 0.5;

					if (ay > up !== by > up) {
						crossed.push(ax + ((up - ay) / (by - ay)) * (bx - ax));
					}
				});
				crossed.sort((a, b) => a - b);

				for (let k = 0; k + 1 < crossed.length; k += 2) {
					const to = Math.max(Math.round(crossed[k] ?? 0) + 1, Math.round(crossed[k + 1] ?? 0));

					for (let x = Math.round(crossed[k] ?? 0); x < to; x++) {
						dot(x, y, base);
					}
				}
			}

			break;
		}
		case "ring": {
			const [x, y] = place(part.at);
			const [w, h] = size(part.size);
			const thick = Math.max(1, n(part.thick, 1));
			const { from = 0, to = 360 } = part;
			ball(x, y, w / 2, h / 2, (px, py, u, v) => {
				const inner = Math.hypot(
					(u * w) / Math.max(1, w - thick * 2),
					(v * h) / Math.max(1, h - thick * 2),
				);
				const turn = ((Math.atan2(v, u) / TURN) * 360 + 360) % 360;

				if (inner < 1 || (to - from < 360 && (turn - from + 720) % 360 > to - from)) {
					return;
				}

				const isOuter = Math.hypot(u, v) > 1 - thick / Math.max(w, h);
				dot(px, py, base, u * (isOuter ? 0.8 : -0.5), -v * (isOuter ? 0.8 : -0.5));
			});
			break;
		}
		case "crown": {
			const [x, y] = place(part.at);
			const [w, h] = size(part.size);
			const leaf = part.leaf ?? 2;
			const lobes = [{ x, y, rx: w * 0.36, ry: h * 0.42 }];
			const count = Math.round(clamp(w / 5, 3, 9));

			for (let i = 0; i < count; i++) {
				const a = (i / count) * TURN + random() * 0.7;
				const r = 0.23 + random() * 0.07;
				lobes.push({
					x: x + Math.cos(a) * w * (0.5 - r),
					y: y + Math.sin(a) * h * (0.5 - r),
					rx: w * r,
					ry: h * r,
				});
			}

			const gap = leaf === 1 ? 1.7 : leaf === 2 ? 2.6 : 4;
			const spots: { x: number; y: number; nx: number; ny: number; shade: number }[] = [];

			for (const lobe of lobes) {
				const tries = Math.ceil((lobe.rx * lobe.ry * 5) / gap) + 4;

				for (let i = 0; i < tries; i++) {
					const a = random() * TURN;
					const r = Math.sqrt(random());
					const sx = lobe.x + Math.cos(a) * r * lobe.rx;
					const sy = lobe.y + Math.sin(a) * r * lobe.ry;

					if (spots.every((s) => (s.x - sx) ** 2 + ((s.y - sy) * 1.2) ** 2 > gap * gap)) {
						spots.push({
							x: sx,
							y: sy,
							nx: Math.cos(a) * r * 0.75 + ((sx - x) / w) * 0.8,
							ny: -(Math.sin(a) * r * 0.75 + ((sy - y) / h) * 0.9) - 0.1,
							shade: (random() - 0.5) * 0.9,
						});
					}
				}
			}

			const under = Math.max(1, gap * 0.85);

			for (const s of spots) {
				ball(s.x, s.y, under, under, (px, py) => dot(px, py, base - 2.4, s.nx, s.ny));
			}

			spots.sort((a, b) => b.ny - a.ny);
			const tips = tipsOf(part.tips);

			for (const s of spots) {
				if (tips.much > 0 && -s.ny > 1.15 - tips.much * 0.85) {
					clump(LEAVES[leaf], s.x, s.y, tips.shade + s.shade, s.nx, s.ny, tips.options);
				} else {
					clump(LEAVES[leaf], s.x, s.y, base - 0.4 + s.shade, s.nx, s.ny);
				}
			}

			if (part.fruit) {
				const { fruit } = part;
				const some = Math.round(thrown(fruit.count, random));

				for (let i = 0; i < some && spots.length > 0; i++) {
					const s = spots.splice(Math.floor(random() * spots.length), 1)[0];

					if (s) {
						const { of: ofFruit, tone: ripe } = colorOfText(fruit.of);
						const shade = (fruit.shade ?? 4) + ripe;
						dot(s.x, s.y, shade, s.nx, s.ny, { of: ofFruit });

						if (fruit.size === 2) {
							dot(s.x + 1, s.y, shade + 0.6, s.nx, s.ny, { of: ofFruit });
							dot(s.x, s.y - 1, shade - 1, s.nx, s.ny, { of: ofFruit });
							dot(s.x + 1, s.y - 1, shade - 0.4, s.nx, s.ny, { of: ofFruit });
						}
					}
				}
			}

			break;
		}
		case "fir": {
			const [x, y] = place(part.at);
			const [w, h] = size(part.size);
			const tiers = Math.max(2, Math.round(thrown(part.tiers, random, clamp(h / 7, 3, 9))));
			const salt = Math.floor(random() * 999);
			const tips = tipsOf(part.tips);

			for (let k = tiers - 1; k >= 0; k--) {
				const top = y + h - (k / tiers) * h * 0.9;
				const foot = y + h - ((k + 1) / tiers) * h - (k === tiers - 1 ? 0 : 2);
				const reach = ((k + 1.15) / (tiers + 0.2)) * (w / 2);
				rows(
					foot,
					top,
					(up) => {
						const half = 0.5 + reach * ((top - up) / (top - foot)) ** 0.85;

						return [x - half, x + half];
					},
					(px, py, across) => {
						const t = (top - py) / (top - foot);
						const place = px - Math.round(x);

						if (
							py < foot + 1.5 &&
							(place + k + (hashAt(place, k, salt) > 0.45 ? 1 : 0)) % 3 === 0
						) {
							return;
						}

						const streak = hashAt(place + 40 * k, py >> 1, salt);

						if (
							tips.much > 0 &&
							t < 0.86 &&
							Math.abs(across) + streak * 0.35 > 1.15 - tips.much * 0.6
						) {
							dot(px, py, tips.shade - t, across * 0.6, -0.4, tips.options);

							return;
						}

						dot(
							px,
							py,
							base -
								0.8 +
								(streak > 0.7 ? 0.9 : streak < 0.25 ? -0.8 : 0) -
								(t > 0.78 ? 0.9 : 0) +
								(t < 0.2 ? 0.4 : 0),
							across * 0.95,
							-0.35 + t * 0.4,
						);
					},
				);
			}

			break;
		}
		case "twigs": {
			const [x, y] = place(part.at);
			const height = n(part.height);
			const { spread = 0.5, forks = 5 } = part;
			const ends: [number, number][] = [];
			const grow = (
				ax: number,
				ay: number,
				angle: number,
				length: number,
				thick: number,
				left: number,
			) => {
				const bx = ax + Math.sin(angle) * length;
				const by = ay + Math.cos(angle) * length;
				stick(ax, ay, bx, by, thick, Math.max(1, thick * 0.72), 0);

				if (left <= 0 || length < 1.6) {
					ends.push([bx, by]);

					return;
				}

				const lean = spread * (0.75 + random() * 0.5);
				const shift = (random() - 0.5) * spread * 0.6;
				grow(
					bx,
					by,
					angle * 0.85 + lean + shift,
					length * (0.66 + random() * 0.16),
					thick * 0.68,
					left - 1,
				);
				grow(
					bx,
					by,
					angle * 0.85 - lean + shift,
					length * (0.66 + random() * 0.16),
					thick * 0.68,
					left - 1,
				);
			};
			grow(x, y, (random() - 0.5) * 0.16, height * 0.33, n(part.thick, 3), forks - 1);

			if (part.leaves) {
				const { leaves } = part;
				const { of: ofLeaves, tone: pale } = colorOfText(leaves.of);

				for (const [ex, ey] of ends) {
					const r = Math.max(0.8, n(leaves.size) / 2);
					ball(
						ex,
						ey,
						r,
						r,
						(px, py, u, v) =>
							hashAt(px, py, 91) > 0.12 &&
							dot(
								px,
								py,
								3.6 + pale + (hashAt(px, py, 92) - 0.5) * 1.5,
								u * 0.7 + ((ex - x) / height) * 0.6,
								-v * 0.7,
								{ of: ofLeaves },
							),
					);
				}
			}

			break;
		}
		case "fronds": {
			const [x, y] = place(part.at);
			const count = Math.round(thrown(part.count, random));
			const { spread = 0.9, droop = 0.6 } = part;
			const order = Array.from({ length: count }, (_, i) => i).sort(
				(a, b) => Math.abs(b - (count - 1) / 2) - Math.abs(a - (count - 1) / 2),
			);

			for (const i of order) {
				const lean =
					count < 2
						? (random() - 0.5) * spread
						: ((i / (count - 1)) * 2 - 1) * spread + (random() - 0.5) * 0.3 * spread;
				const length = n(part.length);
				const thick = n(part.thick, 1);
				const tone = (random() - 0.5) * 1.2 - (1 - Math.abs(lean)) * 0.2;
				let px = x;
				let py = y;
				let angle = lean * 0.9;
				const steps = Math.max(2, Math.round(length));

				for (let k = 0; k <= steps; k++) {
					const t = k / steps;
					angle += ((Math.sign(lean) * droop * (0.4 + Math.abs(lean))) / steps) * (0.5 + t * 2.2);
					px += Math.sin(angle);
					py = Math.max(y, py + Math.cos(angle));
					const shade = base - 1 + t * 1.7 + tone;
					const half = (thick * (1 - t)) / 2;

					for (let q = -half; q <= half; q += 0.6) {
						dot(
							px + Math.cos(angle) * q,
							py - Math.sin(angle) * q,
							shade,
							Math.sin(angle) * 0.35,
							-0.45 + t * 0.3,
						);
					}

					if (part.isFeathered && k > 1) {
						const blade = Math.sin(Math.PI * clamp(t * 0.9 + 0.12, 0, 1)) * length * 0.24;

						for (let q = 1; q <= blade; q++) {
							if ((k + (q >> 2)) % 2 === 0) {
								dot(
									px + Math.cos(angle) * q * 0.55,
									py - q * 0.8,
									shade - 0.5 - q * 0.16,
									0.35,
									0.05,
								);
								dot(
									px - Math.cos(angle) * q * 0.55,
									py - q * 0.55,
									shade - 0.7 - q * 0.16,
									-0.35,
									0.05,
								);
							}
						}
					}
				}
			}

			break;
		}
		case "rock": {
			const [x, y] = place(part.at);
			const [w, h] = size(part.size);
			const salt = Math.floor(random() * 9999);
			const faces = Array.from({ length: Math.round(clamp(w / 3, 4, 16)) }, () => ({
				x: (random() - 0.5) * w,
				y: random() * h,
				j: (random() - 0.5) * 0.8,
			}));
			const tops = new Map<number, number>();

			for (let py = 0; py < h; py++) {
				for (let px = -Math.ceil(w / 2); px <= w / 2; px++) {
					const u = px / (w / 2);
					const v = (py + 0.5) / h;

					if (
						Math.abs(u) ** 2.4 + (v / (0.86 + 0.24 * noiseAt(px * 0.35 + salt, 0, 93))) ** 2.2 >
						1
					) {
						continue;
					}

					let best = faces[0] ?? { x: 0, y: 0, j: 0 };
					let near = Number.POSITIVE_INFINITY;
					let next = Number.POSITIVE_INFINITY;

					for (const face of faces) {
						const d = Math.hypot(face.x - px, (face.y - py) * 1.3);

						if (d < near) {
							next = near;
							near = d;
							best = face;
						} else if (d < next) {
							next = d;
						}
					}

					const nx = (best.x / (w / 2)) * 0.95 + best.j * 0.35;
					const ny = 0.35 - (best.y / h) * 1.1;
					dot(x + px, y + py, base - 0.5 + best.j * 0.7 - (next - near < 0.6 ? 1 : 0), nx, ny);
					tops.set(px, py);
				}
			}

			if (part.moss) {
				const { of: ofMoss, tone: pale } = colorOfText(part.moss);

				for (const [px, top] of tops) {
					if (noiseAt(px * 0.3 + salt, 7, 94) > 0.36) {
						for (let k = 0; k < 1 + hashAt(px, salt, 95) * 3; k++) {
							dot(x + px, y + top - k, 3.9 + pale - k * 0.7, 0, -0.6, { of: ofMoss });
						}
					}
				}
			}

			break;
		}
		case "puff": {
			const [x, y] = place(part.at);
			const [w, h] = size(part.size);
			const count = Math.round(clamp(w / h, 1, 4) * 1.6 + 2);
			const lobes: { x: number; y: number; r: number }[] = [];
			const lean = (random() - 0.5) * 0.3;

			for (let i = 0; i < count - 1; i++) {
				const t = (i / Math.max(1, count - 2) - 0.5) * 0.5 + lean;
				const r = h * (0.28 + 0.09 * random());
				lobes.push({
					x: x + t * w,
					y: y + h - r - Math.abs(t - lean) * h * 0.85 - random() * h * 0.06,
					r,
				});
			}

			for (let i = 0; i < count; i++) {
				const t = (i + 0.5) / count;
				const r = h * (0.2 + 0.18 * Math.sin(Math.PI * t) + random() * 0.06);
				lobes.push({ x: x - w / 2 + r + t * (w - 2 * r), y: y + r * 0.55, r });
			}

			for (const lobe of lobes) {
				ball(lobe.x, lobe.y, lobe.r, lobe.r, (px, py, u, v) => {
					if (py >= y) {
						dot(
							px,
							py,
							base + 0.4 - (py < y + 2 ? 1 : 0) + (v > 0.55 ? 0.5 : 0),
							u * 0.7,
							-clamp(v, -0.7, 1) * 0.85,
						);
					}
				});
			}

			break;
		}
		case "flame": {
			const [x, y] = place(part.at);
			const [w, h] = size(part.size);
			const salt = Math.floor(random() * 99);
			// Two readings of the same field, a loop apart, so the flame ends where it began.
			const field = (u: number, v: number, speed: number, layer: number) =>
				noiseAt(u, v - pen.time * speed, salt + layer) * (1 - pen.time) +
				noiseAt(u, v - (pen.time - 1) * speed, salt + layer) * pen.time;

			for (let py = 0; py < h * 1.25; py++) {
				for (let px = -Math.ceil(w * 0.7); px <= w * 0.7; px++) {
					const v = py / h;
					const u = px / (w / 2);
					const wild =
						field(px * (2.4 / w) + 3, py * (2.6 / h), 3, 0) * 0.6 +
						field(px * (5 / w), py * (5 / h), 6, 1) * 0.4;
					const heat =
						0.75 +
						wild * 1.1 -
						v * 1.15 -
						Math.abs(u) ** 1.7 * (0.55 + v * 1.7) -
						(py === 0 ? 0.25 : 0);

					if (heat < 0.12) {
						continue;
					}

					if (heat < 0.34 && !part.of) {
						dot(x + px, y + py, 4.2 + heat * 3, 0, 0, { of: "brick", glows: true });
					} else {
						dot(x + px, y + py, clamp(2.6 + heat * 4.6, 2, 7), 0, 0, {
							of: part.of ? of : "light",
							glows: true,
						});
					}
				}
			}

			break;
		}
		case "pixels": {
			const [x, y] = place(part.at);
			const width = Math.max(...part.rows.map((row) => row.length));
			const left = Math.round(x - width / 2);
			const colors = new Map(
				Object.entries(part.key ?? {}).map(([mark, [text, shade, glows]]) => {
					const { of, tone } = colorOfText(text);

					return [mark, { of, shade: shade + tone, glows: glows ?? part.glows }] as const;
				}),
			);
			part.rows.forEach((row, j) => {
				for (let i = 0; i < row.length; i++) {
					const mark = row[part.isFlipped ? width - 1 - i : i] ?? " ";
					const up = Math.round(y) + part.rows.length - 1 - j;
					const known = colors.get(mark);

					if (known) {
						dot(left + i, up, known.shade, 0, 0, known);
					} else if (mark >= "0" && mark <= "7") {
						dot(left + i, up, Number(mark) + base - 4, 0, 0);
					}
				}
			});
			break;
		}
		case "slot":
		case "block": {
			const held =
				part.part === "slot"
					? heldOf(pen.values[part.setting])
					: { ...part, block: oneOf(part.block, random), scale: 1, isFlipped: false };
			const inner = held && pen.recipeOf(held.block);

			if (held && inner && pen.depth < MOST_INSIDE) {
				const { seed, version, sets } = held as IHeldBlock;
				const [x, y] = place(part.at);
				drawParts(
					inner,
					{
						...pen,
						// One with a throw of its own looks as it does standing by itself.
						random: seed === undefined ? random : seededRandom(stirred(seed)),
						salt: seed ?? pen.salt,
						scale: scale * thrown(part.scale, random, 1) * (held.scale ?? 1),
						x: pen.x + Math.round(x) * side,
						y: pen.y + Math.round(y),
						isFlipped: (side < 0 !== (part.isFlipped === true)) !== (held.isFlipped === true),
						depth: pen.depth + 1,
					},
					{ version, sets, isLit: part.part === "slot" },
				);
			}

			break;
		}
	}
};

const lightLamps = (
	{ lamp }: IBlockLook,
	{ sheet, x, y, scale, isFlipped }: Omit<IPen, "values">,
	values: TValues,
	random: () => number,
) => {
	for (const { at, reach, when } of [lamp ?? []].flat()) {
		if (holds(when, values)) {
			const [right, up] = at;
			sheet.lamps.push({
				x: SHEET_X + x + Math.round(thrown(right, random) * scale) * (isFlipped ? -1 : 1),
				y: SHEET_Y - y - Math.round(thrown(up, random) * scale),
				reach: thrown(reach, random),
			});
		}
	}
};

/** Draws a recipe's parts with a pen, in a version and with what was set about it. */
export const drawParts = (
	recipe: IBlockRecipe,
	from: Omit<IPen, "values">,
	{ version, sets = {}, isLit }: { version?: string; sets?: TSets; isLit?: boolean } = {},
) => {
	const shown = inVersion(recipe, version);
	const values = valuesOf(shown, sets, from.random, from.salt);
	const pen: IPen = { ...from, values };

	for (const [i, { part: written, isOff, own }] of shown.parts.entries()) {
		const isCounted = typeof written.repeat?.times === "string";
		const part = filledPart(written, values);
		// A part that's left out throws all the same, so the ones after it stay as they were.
		const alone = own ?? (written.throwsAlone ? (written.id ?? `part ${i}`) : undefined);
		const random =
			alone || isCounted ? seededRandom(stirred(from.salt, alone ?? `part ${i}`)) : pen.random;
		const isThere = !isOff && holds(part.when, values);

		if (part.chance !== undefined && random() >= part.chance) {
			continue;
		}

		const times = Math.max(isCounted ? 0 : 1, Math.round(thrown(part.repeat?.times, random, 1)));

		for (let k = 0; k < times; k++) {
			const by = part.repeat?.by;
			const dx = by ? thrown(by[0], random) * k : 0;
			const dy = by ? thrown(by[1], random) * k : 0;
			// The other side of the middle is the same throw, turned round.
			const seed = Math.floor(random() * 2 ** 31);

			if (!isThere) {
				continue;
			}

			drawPart(part, { ...pen, random: seededRandom(seed), salt: seed }, dx, dy, false);

			if (part.isMirrored) {
				drawPart(part, { ...pen, random: seededRandom(seed), salt: seed }, dx, dy, true);
			}
		}
	}

	if (isLit) {
		lightLamps(shown.recipe, from, values, from.random);
	}
};
