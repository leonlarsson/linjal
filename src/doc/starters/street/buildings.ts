import type { TStreet } from "#/doc/starters/street/streetScene";
import { type TVec } from "#/lib/math";

import { facing, gradient, metreAt, onWall, oval, parts, patch, spot, stroke } from "../streetKit";

export const drawBuildings = ({ random, between, pick, put }: TStreet) => {
	interface IBuilding {
		name: string;
		side: -1 | 1;
		x: number;
		near: number;
		far: number;
		roof: number;
		wall: string;
		tint: string;
	}

	const buildings: IBuilding[] = [
		{
			name: "Left 1",
			side: -1,
			x: -3.3,
			near: -0.4,
			far: 1.0,
			roof: 14,
			wall: "#090a16",
			tint: "#2a1226",
		},
		{
			name: "Left 2",
			side: -1,
			x: -3.1,
			near: 1.0,
			far: 2.4,
			roof: 7.6,
			wall: "#0d0f22",
			tint: "#2c1838",
		},
		{
			name: "Left 3",
			side: -1,
			x: -3.3,
			near: 2.4,
			far: 4.2,
			roof: 10.4,
			wall: "#090b1a",
			tint: "#1b2244",
		},
		{
			name: "Left 4",
			side: -1,
			x: -3.15,
			near: 4.2,
			far: 7,
			roof: 6.9,
			wall: "#101330",
			tint: "#3a1c4a",
		},
		{
			name: "Left 5",
			side: -1,
			x: -3.3,
			near: 7,
			far: 11,
			roof: 9.2,
			wall: "#0c0e24",
			tint: "#33204e",
		},
		{
			name: "Left 6",
			side: -1,
			x: -3.2,
			near: 11,
			far: 22,
			roof: 7.2,
			wall: "#15183a",
			tint: "#45245a",
		},
		{
			name: "Right 2",
			side: 1,
			x: 2.9,
			near: 2.6,
			far: 4.4,
			roof: 8.2,
			wall: "#0e1026",
			tint: "#2a1a44",
		},
		{
			name: "Right 3",
			side: 1,
			x: 2.7,
			near: 4.4,
			far: 7.5,
			roof: 11,
			wall: "#0a0c1d",
			tint: "#31204c",
		},
		{
			name: "Right 4",
			side: 1,
			x: 2.9,
			near: 7.5,
			far: 12,
			roof: 7.4,
			wall: "#121534",
			tint: "#3c2252",
		},
		{
			name: "Right 5",
			side: 1,
			x: 2.75,
			near: 12,
			far: 22,
			roof: 9.4,
			wall: "#161a3c",
			tint: "#48265c",
		},
	];

	const litColors = ["#ffd9a0", "#ffd9a0", "#ffe9c4", "#9fd8ff", "#ff9ad5", "#c4b5ff"];

	const build = (building: IBuilding, firstFloor = 3.3) => {
		const { name, side, x, near, far, roof, wall, tint } = building;
		const depth = far;
		// The end that faces us, where it stands proud of its neighbour or taller than it.
		put(
			depth + 0.02,
			patch(`${name} end`, facing(x, x + side * 14, 0, roof, near), gradient(wall, tint)),
		);
		put(depth + 0.01, patch(`${name} wall`, onWall(x, near, far, 0, roof), gradient(wall, tint)));

		const dark: TVec[][] = [];
		const lit = new Map<string, TVec[][]>();
		const ledges: TVec[][] = [];
		const step = 0.36;

		for (let floor = firstFloor; floor + 2 < roof; floor += 2.9) {
			ledges.push([spot(x, floor - 0.35, near), spot(x, floor - 0.35, far)]);

			for (let z = near + 0.1; z + step * 0.6 < far; z += step) {
				if (random() < 0.12) {
					continue;
				}

				const pane = onWall(x, z, z + step * 0.58, floor + 0.2, floor + 1.55);

				if (random() < 0.34) {
					const color = pick(litColors);
					lit.set(color, [...(lit.get(color) ?? []), pane]);
				} else {
					dark.push(pane);
				}
			}
		}

		put(
			depth,
			parts(`${name} windows`, dark, true, { fill: gradient("#1a1d3a", "#0b0c18") }),
			parts(`${name} ledges`, ledges, false, { stroke: stroke("#ffffff14", 1.2) }),
		);

		for (const [color, panes] of lit) {
			put(
				depth,
				parts(`${name} lit windows`, panes, true, { fill: gradient(`${color}ee`, `${color}77`) }),
			);
		}

		const pipeAt = near + (far - near) * between(0.3, 0.8);
		put(
			depth,
			parts(
				`${name} pipes`,
				[
					[spot(x, 0, pipeAt), spot(x, roof, pipeAt)],
					[spot(x, roof, near), spot(x, roof, far)],
				],
				false,
				{ stroke: stroke("#ffffff1c", 1.4) },
			),
		);
	};

	for (const building of buildings) {
		build(building);
	}

	const coolers: TVec[][] = [];

	const coolerFans: TVec[][] = [];

	for (const [x, z, y] of [
		[-3.3, 0.55, 2.75],
		[-3.1, 1.5, 3.0],
		[-3.1, 1.95, 5.6],
		[-3.3, 2.9, 3.1],
		[-3.3, 3.5, 5.9],
		[2.9, 3.1, 3.0],
		[2.9, 3.8, 5.6],
		[2.7, 5.2, 3.2],
	] as [number, number, number][]) {
		const toStreet = x < 0 ? 0.32 : -0.32;
		coolers.push(facing(x, x + toStreet, y, y + 0.55, z));
		coolers.push(onWall(x + toStreet, z, z + 0.2, y, y + 0.55));
		const [cx, cy] = spot(x + toStreet / 2, y + 0.28, z);
		coolerFans.push(oval(cx, cy, metreAt(z) * 0.11, metreAt(z) * 0.19, 10));
	}

	put(
		0.9,
		parts("Air conditioners", coolers, true, {
			fill: gradient("#3a3f5c", "#1a1c30"),
			stroke: stroke("#00000088", 0.8),
		}),
		parts("Air conditioner fans", coolerFans, true, { stroke: stroke("#0a0b14cc", 1.2) }),
	);
};
