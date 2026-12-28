import { arcOf } from "#/doc/patterns/shared/pen";
import { clamp, lerp, seededRandom, TAU, type TVec } from "#/lib/math";

import { amountOf, type IFigure, isLit, on } from "./figure";

export const nested: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, density, weight, bend, hole, swell, lean } = room;
	const random = seededRandom(seed);
	const amount = amountOf(5, 32, density);
	const sides = room.lobeCount > 2 ? room.lobeCount : [3, 4, 5, 6, 6, 8][Math.floor(random() * 6)];
	const [from, wayOff, turnWay] = [random() * TAU, random() * TAU, random() < 0.5 ? -1 : 1];
	const least = lerp(0.04, 0.9, hole);
	const off = wayOff + time * TAU;
	const upright = sides % 2 === 0 ? Math.PI / sides : -Math.PI / 2;
	const outlineOf = (share: number) => {
		const far = lerp(1, least, share ** lerp(1, 0.55, swell));
		const middle = on(at, off, (1 - far) * lean * reach * Math.cos(Math.PI / sides) * 0.96);
		const turn = upright + turnWay * share * bend * (TAU / sides) * 1.5 + from * 0;

		return Array.from({ length: sides }, (_, i) =>
			on(middle, turn + (i / sides) * TAU, far * reach),
		);
	};
	const thick = clamp(0.5 * weight, 0.04, 0.96);

	for (let i = 0; i < amount; i++) {
		pen.area(
			[outlineOf(i / amount)],
			isLit(i, amount, room.accentShare) ? inks.accent : inks.ink,
			"Band",
		);
		pen.area([outlineOf((i + thick) / amount)], inks.ground, "Gap");
	}

	return [
		{ label: "BANDS", value: String(amount) },
		{ label: "SIDES", value: String(sides) },
	];
};

export const blocks: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, thin, density, weight, bend, hole, swell } = room;
	const random = seededRandom(seed);
	const side = amountOf(4, 15, density);
	const [cx, cy] = at;
	const wide = reach / side;
	const tall = wide * lerp(0.42, 0.6, random());
	const highest = reach * lerp(0.16, 1.2, bend);
	const waves = Array.from({ length: 3 }, () => ({
		x: (random() - 0.5) * 2.4,
		y: (random() - 0.5) * 2.4,
		from: random() * TAU,
		laps: random() < 0.5 ? -1 : 1,
	}));
	const apart = lerp(0, 0.34, random()) * (random() < 0.5 ? 0 : 1);
	const heightOf = (i: number, j: number) => {
		const [u, v] = [(i + 0.5) / side - 0.5, (j + 0.5) / side - 0.5];
		const wave = waves.reduce(
			(sum, { x, y, from, laps }) =>
				sum + Math.sin((u * x + v * y) * TAU + from + laps * time * TAU),
			0,
		);
		const stray = seededRandom(seed * 91 + i * 37 + j * 1009)();
		const height = lerp(0.5 + wave / 6, stray, 0.25 + swell * 0.5);
		const isEmpty = Math.max(Math.abs(u), Math.abs(v)) * 2 < hole * 0.85;

		return isEmpty ? 0 : Math.max(height, 0.05) * highest;
	};
	const base = cy + highest * 0.42;
	const spot = (i: number, j: number, up: number): TVec => [
		cx + (i - j) * wide,
		base + (i + j - side) * tall - up,
	];
	const width = thin * weight * 0.9;
	const lit = Math.max(Math.round(side * side * room.accentShare), 1);
	let [units, most] = [0, 0];

	// Those one step further off than the next never hide each other, so they're drawn in one go.
	for (let row = 0; row <= 2 * (side - 1); row++) {
		const [backs, tops, chosen, hatches, edges]: [
			TVec[][],
			TVec[][],
			TVec[][],
			TVec[][],
			TVec[][],
		] = [[], [], [], [], []];

		for (let i = Math.max(0, row - side + 1); i <= Math.min(row, side - 1); i++) {
			const j = row - i;
			const up = heightOf(i, j);

			if (up <= 0) {
				continue;
			}

			units++;
			most = Math.max(most, up);
			const [a, b] = [apart / 2, 1 - apart / 2];
			const [back, right, front, left] = [
				spot(i + a, j + a, up),
				spot(i + b, j + a, up),
				spot(i + b, j + b, up),
				spot(i + a, j + b, up),
			];
			const down = ([x, y]: TVec): TVec => [x, y + up];
			backs.push([back, right, down(right), down(front), down(left), left]);
			const number = seededRandom(seed * 13 + i * 211 + j * 17)() * side * side;
			(room.accentShare > 0 && number < lit ? chosen : tops).push([back, right, front, left]);
			edges.push([left, down(left), down(front), front], [down(front), down(right), right]);
			const lines = Math.floor(up / Math.max(wide * 0.17, width * 2.4));

			for (let k = 1; k <= lines; k++) {
				const y = (k / (lines + 1)) * up;
				hatches.push([
					[front[0], front[1] + y],
					[right[0], right[1] + y],
				]);
			}
		}

		pen.area(backs, inks.ground, "Blocks");
		pen.area(tops, inks.ink, "Tops");
		pen.area(chosen, inks.accent, "Tops in the accent");

		for (const spots of hatches) {
			pen.line(spots, { color: inks.ink, width: width * 0.8 });
		}

		for (const spots of edges) {
			pen.line(spots, { color: inks.ink, width });
		}
	}

	return [
		{ label: "BLOCKS", value: String(units) },
		{ label: "TALLEST", value: (most / wide).toFixed(1), isLive: true },
	];
};

export const dots: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, density, weight, bend, hole, swell, lean } = room;
	const random = seededRandom(seed);
	const side = amountOf(11, 61, density) | 1;
	const step = (reach * 2 * 0.92) / side;
	const lobes = room.lobeCount || [2, 4, 4, 6, 8][Math.floor(random() * 5)];
	const [round, across, from] = [1.2 + random() * 2, random() * 1.1, random() * TAU];
	const isWhole = random() < 0.5;
	const middle = on([0, 0], from, lean ** 2 * 0.7);
	const ruleAt = (x: number, y: number) => {
		const [dx, dy] = [x - middle[0], y - middle[1]];
		const far = Math.hypot(dx, dy);
		const angle = Math.atan2(y, x);

		return (
			Math.cos(
				far * round * TAU * 0.5 -
					time * TAU +
					bend * 2 * Math.min(far * 1.3, 1) * Math.cos(lobes * angle),
			) +
			across * 0.5 * Math.cos((x * x - y * y) * 5 + time * TAU)
		);
	};
	const [plain, lit]: { at: TVec; share: number }[][] = [[], []];
	let amount = 0;

	for (let row = 0; row < side; row++) {
		for (let column = 0; column < side; column++) {
			const [x, y] = [((column + 0.5) / side) * 2 - 1, ((row + 0.5) / side) * 2 - 1];
			const far = Math.hypot(x, y);

			if ((!isWhole && far > 1) || far < hole * 0.5) {
				continue;
			}

			amount++;
			const value = clamp(0.5 + ruleAt(x, y) * (0.3 + swell * 0.3), 0.06, 1);
			const spot = {
				at: [at[0] + x * reach * 0.92, at[1] + y * reach * 0.92] as TVec,
				share: value,
			};
			(room.accentShare > 0 && value > 1 - room.accentShare * 0.9 ? lit : plain).push(spot);
		}
	}

	const look = { most: step * clamp(0.96 * weight ** 0.5, 0.2, 2.4), steps: 14 };
	pen.dots(plain, { ...look, color: inks.ink });
	pen.dots(lit, { ...look, color: inks.accent });

	return [
		{ label: "DOTS", value: String(amount) },
		{ label: "GRID", value: `${side}×${side}` },
	];
};

export const pleats: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, thin, density, weight, bend, swell, hole } = room;
	const random = seededRandom(seed);
	const folds = amountOf(5, 30, density);
	const lobes = room.lobeCount || 1 + Math.floor(random() * 2);
	const [top, foot] = [random() * TAU, random() * TAU];
	const lift = lerp(0.1, 0.34, random());
	const curve = (share: number, from: number, laps: number) =>
		Math.sin(share * lobes * Math.PI + from + laps * time * TAU);
	const xAt = (share: number) => {
		const eased = lerp(share, share ** 1.9, swell);

		return at[0] + (eased * 2 - 1) * reach;
	};
	const depth = ((reach * 2) / folds) * 0.32;
	const topAt = (i: number, isFront: boolean) =>
		at[1] -
		reach * (0.62 + lift * bend * 1.6 * curve(i / (folds * 2), top, 1)) +
		(isFront ? depth : -depth);
	const footAt = (i: number, isFront: boolean) =>
		at[1] +
		reach * (0.62 + lift * bend * 1.6 * curve(i / (folds * 2), foot, -1)) +
		(isFront ? depth : -depth);
	const width = thin * weight;
	const plates: { corners: TVec[]; isLight: boolean; i: number }[] = [];

	for (let i = 0; i < folds * 2; i++) {
		const isFront = i % 2 === 0;
		plates.push({
			corners: [
				[xAt(i / (folds * 2)), topAt(i, isFront)],
				[xAt((i + 1) / (folds * 2)), topAt(i + 1, !isFront)],
				[xAt((i + 1) / (folds * 2)), footAt(i + 1, !isFront)],
				[xAt(i / (folds * 2)), footAt(i, isFront)],
			],
			isLight: isFront,
			i,
		});
	}

	const light = plates.filter(({ isLight }) => isLight);
	const chosen = (i: number) => isLit(i / 2, folds, room.accentShare);
	pen.area(
		light.filter(({ i }) => !chosen(i)).map(({ corners }) => corners),
		inks.ink,
		"Folds",
	);
	pen.area(
		light.filter(({ i }) => chosen(i)).map(({ corners }) => corners),
		inks.accent,
		"Folds in the accent",
	);
	const lines = amountOf(8, 60, 1 - hole * 0.8);

	for (const { corners } of plates.filter(({ isLight }) => !isLight)) {
		const [a, b, c, d] = corners;

		for (let k = 0; k <= lines; k++) {
			const share = k / lines;
			pen.line(
				[
					[a[0], lerp(a[1], d[1], share)],
					[b[0], lerp(b[1], c[1], share)],
				],
				{ color: inks.ink, width: width * 0.8 },
			);
		}
	}

	return [
		{ label: "FOLDS", value: String(folds) },
		{ label: "LINES", value: String((lines + 1) * folds) },
	];
};

export const stack: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, thin, density, weight, bend, hole, swell, lean } = room;
	const random = seededRandom(seed);
	const plates = amountOf(5, 30, density);
	const lobes = room.lobeCount || 1 + Math.floor(random() * 3);
	const [from, second, tilt] = [random() * TAU, random() * TAU, lerp(0.2, 0.36, random())];
	const width = thin * weight;
	const step = (reach * 1.72) / plates;
	const radiusAt = (i: number) => {
		const share = i / Math.max(plates - 1, 1);
		const wave =
			Math.sin(share * lobes * TAU + from + time * TAU) * 0.6 +
			Math.sin(share * (lobes + 1.5) * TAU + second - time * TAU) * 0.4;

		return reach * clamp(0.6 + bend * 0.62 * wave, 0.08, 0.98);
	};

	for (let i = 0; i < plates; i++) {
		const radius = radiusAt(i);
		const share = i / Math.max(plates - 1, 1);
		const x = at[0] + Math.sin(share * TAU + time * TAU + second) * lean * reach * 0.22;
		const foot = at[1] + reach * 0.86 - i * step;
		const thick = step * lerp(0.3, 0.92, swell);
		const flat = radius * tilt;
		const half = (middle: number, isFront: boolean) =>
			arcOf([x, middle], [radius, flat], 0, isFront ? Math.PI : -Math.PI, 36);
		const top = foot - thick;
		pen.area([[...half(foot, true), ...half(top, false).reverse()]], inks.ground, "Plate");
		const isChosen = isLit(i, plates, room.accentShare);
		pen.area(
			[[...half(foot, true), ...half(top, true).reverse()]],
			isChosen ? inks.accent : inks.ink,
			"Edge",
		);
		pen.line(arcOf([x, top], [radius, flat]), {
			color: isChosen ? inks.accent : inks.ink,
			width,
			isClosed: true,
		});

		if (hole > 0.02) {
			pen.line(arcOf([x, top], [radius * hole, flat * hole]), {
				color: inks.ink,
				width: width * 0.8,
				isClosed: true,
			});
		}
	}

	return [
		{ label: "PLATES", value: String(plates) },
		{ label: "WAISTS", value: String(lobes) },
	];
};

export const slats: IFigure["draw"] = (room) => {
	const { pen, at, reach, time, seed, inks, thin, density, weight, bend, hole, swell } = room;
	const random = seededRandom(seed);
	const amount = amountOf(18, 110, density);
	// Half turns: with an odd number of them it has one side only.
	const turns = room.lobeCount || [1, 1, 2, 2, 3, 3, 4][Math.floor(random() * 7)];
	const [over, across] = [lerp(0.55, 1.15, random()), random() * TAU];
	const wide = lerp(0.44, 0.1, hole);
	const [cosO, sinO] = [Math.cos(over), Math.sin(over)];
	const place = (angle: number, out: number): { at: TVec; z: number } => {
		const twist = (angle * turns) / 2 + across + time * Math.PI * 2;
		const far = 1 - wide * 0.72 + Math.cos(twist) * out * wide;
		const up = Math.sin(twist) * out * wide + bend * 0.3 * Math.sin(angle * 2 + across);
		const [x, y, z] = [Math.cos(angle) * far, Math.sin(angle) * far, up];
		const [y1, z1] = [y * cosO - z * sinO, y * sinO + z * cosO];
		const near = 1 / (1 - z1 * 0.22);

		return { at: [at[0] + x * reach * near * 0.94, at[1] + y1 * reach * near * 0.94], z: z1 };
	};
	const each = TAU / amount;
	const thick = each * clamp(lerp(0.35, 0.92, swell) * weight ** 0.5, 0.06, 0.98);
	const all = Array.from({ length: amount }, (_, i) => {
		const angle = i * each;
		const corners = [
			place(angle - thick / 2, -1),
			place(angle + thick / 2, -1),
			place(angle + thick / 2, 1),
			place(angle - thick / 2, 1),
		];
		const spots = corners.map((one) => one.at);
		const turn = spots.reduce((sum, [x, y], k) => {
			const [nx, ny] = spots[(k + 1) % 4];

			return sum + x * ny - nx * y;
		}, 0);

		return { i, spots, z: corners.reduce((sum, one) => sum + one.z, 0) / 4, isFront: turn > 0 };
	}).sort((a, b) => a.z - b.z);

	for (const { i, spots, isFront } of all) {
		const color = isLit(i, amount, room.accentShare) ? inks.accent : inks.ink;
		pen.area([spots], isFront ? color : inks.ground, "Slat");
		pen.line(spots, { color, width: thin * weight * 0.8, isClosed: true });
	}

	return [
		{ label: "SLATS", value: String(amount) },
		{ label: "HALF TURNS", value: String(turns) },
	];
};
