import { clamp, TAU } from "#/lib/math";
import { cross3 } from "#/lib/vector3";

import { cut, evenedOver, type IForm, STEP, type TPlace3 } from "./engravedForm";
import { cutTo, HAIR, isCrowdedOut, startCut } from "./engravingLines";
import { wholeAt, widthAt } from "./hatchFields";

/** A ball, its lines the circles that level cuts through it leave. */
export const ballForm = (
	[x, y, z]: TPlace3,
	radius: number,
	{ turn, tilt }: { turn: number; tilt: number },
): IForm => {
	const shadedBy = evenedOver([-1.7, 1.7], [-1.7, 1.7], (darkAt, a, b, opens, corner) => {
		const off = Math.hypot(a, b);
		const out = off > 0 ? Math.sin(off) / off : 1;
		const n: TPlace3 = [a * out, b * out, Math.cos(off)];
		const [px, py, pz] = [x + n[0] * radius, y + n[1] * radius, z + n[2] * radius];

		return darkAt(px, py, pz, n[0], n[1], n[2], 0, opens, corner);
	});

	return {
		balls: Float64Array.of(x, y, z, radius),
		turn,
		reach: { minX: x - radius, minY: y - radius, maxX: x + radius, maxY: y + radius },
		mouth: null,
		shades: Float64Array.of(x, y, z, radius),
		edges: () => {
			const count = Math.max(Math.ceil((TAU * radius) / STEP), 24);
			const facings = Array.from(
				{ length: count + 1 },
				(_, i): TPlace3 => [Math.cos((TAU * i) / count), Math.sin((TAU * i) / count), 0],
			);

			return [
				{
					facings,
					places: facings.map(([nx, ny]): TPlace3 => [x + nx * radius, y + ny * radius, z]),
				},
			];
		},
		cut: (hatch, angle, darkAt, onCut) => {
			const axis: TPlace3 = [
				-Math.sin(angle) * Math.cos(tilt),
				Math.cos(angle) * Math.cos(tilt),
				Math.sin(tilt),
			];
			const side: TPlace3 = [Math.cos(angle), Math.sin(angle), 0];
			const front = cross3(side, axis);
			const facing = front[2] < -HAIR ? -1 : 1;
			const darkBy = shadedBy(darkAt);
			const half = Math.max(Math.ceil((Math.PI * radius) / 2 / hatch.spacing), 3);
			const apart = Math.PI / 2 / half;

			for (let line = -half + 1; line < half; line++) {
				const up = line * apart;
				const sin = Math.sin(up);
				const cos = Math.cos(up);
				const steps = Math.max(Math.ceil((TAU * radius * cos) / STEP), 12);
				startCut(cut, line);

				// Started at the back, so the line isn't broken where it's seen.
				for (let i = 0; i <= steps; i++) {
					const turn = (TAU * i) / steps;
					const c = -Math.cos(turn);
					const s = Math.sin(turn);
					const ox = side[0] * s + front[0] * c * facing;
					const oy = side[1] * s + front[1] * c * facing;
					const oz = side[2] * s + front[2] * c * facing;
					const nx = axis[0] * sin + ox * cos;
					const ny = axis[1] * sin + oy * cos;
					const nz = axis[2] * sin + oz * cos;
					const px = x + nx * radius;
					const py = y + ny * radius;
					const pz = z + nz * radius;
					const along = turn * radius * cos;

					if (nz < -0.05) {
						cutTo(cut, px, py, 0, pz, along);
						continue;
					}

					const alongX = side[0] * c * -1 - front[0] * s * -facing;
					const alongY = side[1] * c * -1 - front[1] * s * -facing;
					const overX = axis[0] * cos - ox * sin;
					const overY = axis[1] * cos - oy * sin;
					const long = Math.hypot(alongX, alongY) || 1e-6;
					const between = (Math.abs(alongX * overY - alongY * overX) / long) * apart * radius;

					if (isCrowdedOut(hatch.spacing, line, between)) {
						cutTo(cut, px, py, 0, pz, along);
						continue;
					}

					const level = Math.hypot(nx, ny);
					const off = level > 1e-6 ? Math.acos(clamp(nz, -1, 1)) / level : 1;
					const dark = darkBy(nx * off, ny * off);
					const width = widthAt(hatch, line, between, dark);
					cutTo(cut, px, py, width, pz, along, wholeAt(hatch, dark));
				}

				onCut(cut);
			}
		},
	};
};
