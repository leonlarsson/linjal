import { clamp } from "../../paint/field";

import type { TDrawsPart } from "./partPen";

/** The plain forms: boxes, balls, tubes, bars, outlines and rings. */

const TURN = Math.PI * 2;

export const drawBox: TDrawsPart<"box"> = (part, { scale, base, dot, place, size, rows }) => {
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
};

export const drawBall: TDrawsPart<"ball"> = (part, { base, dot, place, size, ball }) => {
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
};

export const drawTube: TDrawsPart<"tube"> = (part, { base, dot, n, place, size, rows }) => {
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
};

export const drawBar: TDrawsPart<"bar"> = (part, { n, place, stick }) => {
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
};

export const drawOutline: TDrawsPart<"shape"> = (part, { base, dot, place }) => {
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
};

export const drawRing: TDrawsPart<"ring"> = (part, { base, dot, n, place, size, ball }) => {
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
};
