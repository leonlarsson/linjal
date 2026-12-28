import { stopsOfProfile } from "#/doc/geometry/widthProfiles";
import {
	AMBER,
	CORNER,
	CROSSING,
	effect,
	GREEN,
	INK,
	LEFT_WALL,
	RED,
	WARM,
} from "#/doc/starters/street/streetPlan";
import type { TStreet } from "#/doc/starters/street/streetScene";
import { type TVec } from "#/lib/math";

import {
	box,
	curves,
	facing,
	glow,
	gradient,
	lettering,
	oval,
	parts,
	patch,
	solid,
	spot,
	stroke,
} from "../streetKit";

export const drawPeople = ({ put, reflect }: TStreet) => {
	{
		const depth = 0.42;
		const [x0, y0] = spot(-0.62, 1.32, depth);
		const [x1, y1] = spot(-0.22, 0.22, depth);
		put(
			depth,
			parts(
				"Standing sign feet",
				[
					[spot(-0.62, 0.02, depth), spot(-0.22, 0.02, depth)],
					[spot(-0.42, 0.02, depth), spot(-0.42, 0.24, depth)],
				],
				false,
				{
					stroke: stroke("#0a0b12", 3),
				},
			),
			patch("Standing sign", box(x0, y0, x1, y1), gradient("#fff6dc", "#ffd27a"), {
				glow: glow(WARM, 12, 0.9),
			}),
			lettering(
				"Standing sign letters",
				"RAMEN",
				[(x0 + x1) / 2, (y0 + y1) / 2],
				(x1 - x0) * 0.44,
				{ fill: solid("#b3202c") },
				{ isVertical: true },
			),
		);
		reflect("Standing sign", (x0 + x1) / 2, x1 - x0, depth, "#ffd27a", 1.2);
		const crates: TVec[][] = [];
		const crateLines: TVec[][] = [];

		for (const [x, y] of [
			[-3.26, 0],
			[-3.26, 0.34],
			[-3.26, 0.68],
			[-2.8, 0],
		] as [number, number][]) {
			crates.push(facing(x, x + 0.42, y, y + 0.32, 0.3));
			crateLines.push(
				[spot(x + 0.14, y, 0.3), spot(x + 0.14, y + 0.32, 0.3)],
				[spot(x + 0.28, y, 0.3), spot(x + 0.28, y + 0.32, 0.3)],
			);
		}

		put(
			0.3,
			parts("Crates", crates, true, {
				fill: gradient("#8f7424", "#352a0a"),
				stroke: stroke("#2a2006", 1.2),
			}),
			parts("Crate slats", crateLines, false, {
				stroke: stroke("#2a200688", 1.2, { cap: "butt" }),
			}),
		);
	}

	const person = (name: string, x: number, depth: number, rim: string, tall = 1.7) => {
		const k = tall / 1.78;
		const at = (dx: number, y: number) => spot(x + dx * k, y * k, depth);

		return patch(
			name,
			[
				at(-0.16, 0),
				at(-0.04, 0),
				at(-0.02, 0.82),
				at(0.02, 0.82),
				at(0.04, 0),
				at(0.16, 0),
				at(0.21, 0.86),
				at(0.25, 1.44),
				at(0.1, 1.52),
				at(0.09, 1.58),
				at(0.115, 1.67),
				at(0.075, 1.76),
				at(0, 1.79),
				at(-0.075, 1.76),
				at(-0.115, 1.67),
				at(-0.09, 1.58),
				at(-0.1, 1.52),
				at(-0.25, 1.44),
				at(-0.21, 0.86),
			],
			gradient("#141523", INK),
			{ stroke: stroke(rim, 1.2) },
		);
	};

	/** An umbrella over someone's head: clear plastic unless it's given a colour. */
	const umbrella = (
		name: string,
		x: number,
		depth: number,
		top: number,
		fill: string,
		rim: string,
	) => {
		const at = (dx: number, y: number) => spot(x + dx, y, depth);
		const canopy: TVec[] = [];
		const count = 10;

		for (let i = 0; i <= count; i++) {
			const turn = Math.PI - (i / count) * Math.PI;
			canopy.push(at(Math.cos(turn) * 0.56, top - 0.3 + Math.sin(turn) * 0.3));
		}

		for (let i = 3; i >= 1; i--) {
			canopy.push(at(-0.56 + (1.12 * (i - 0.5)) / 3.5 + 0.08, top - 0.26));
			canopy.push(at(-0.56 + (1.12 * (i - 1)) / 3.5 + 0.16, top - 0.3));
		}

		return [
			parts(`${name} handle`, [[at(0.02, top - 0.28), at(0.02, top - 0.92)]], false, {
				stroke: stroke("#0a0b12", 1.6),
			}),
			patch(name, canopy, gradient(fill, `${fill.slice(0, 7)}22`), { stroke: stroke(rim, 1.3) }),
		];
	};

	const walker = (
		name: string,
		x: number,
		depth: number,
		rim: string,
		canopy: string,
		canopyRim: string,
		tall = 1.7,
	) => {
		const bob = effect("float", { amount: 0.9, cycleCount: 4, phase: x });
		const body = person(name, x, depth, rim, tall);
		const cover = umbrella(`${name}'s umbrella`, x + 0.03, depth, tall + 0.5, canopy, canopyRim);

		for (const shape of [body, ...cover]) {
			shape.effects = [{ ...bob }];
		}

		put(depth, cover[0], body, cover[1]);
	};

	walker(
		"Someone at the machines",
		3.3,
		CORNER - 0.22,
		"#bfe9ffb3",
		"#dff3ff3d",
		"#dff3ffcc",
		1.66,
	);

	walker("Someone waiting to cross", 1.45, 1.5, "#ff3d9a99", "#1a1c2ee6", "#ff3d9a99", 1.74);

	walker("Someone walking off", -0.35, 2.5, "#22e0ff80", "#dff3ff33", "#dff3ffaa", 1.7);

	walker("A couple, one", 0.75, 4.3, "#ffb02080", "#b3202ccc", "#ffb02099", 1.68);

	walker("A couple, the other", 1.15, 4.3, "#ffb02080", "#b3202c00", "#ffb02000", 1.78);

	walker("Someone far off", -1.4, 6.8, "#ff3d9a66", "#1a1c2ee6", "#ff3d9a66", 1.7);

	walker("Someone further", 0.2, 9.5, "#22e0ff55", "#1a1c2ee6", "#22e0ff55", 1.7);

	walker("Passer-by", LEFT_WALL - 0.7, CROSSING, "#22e0ff88", "#ffb020cc", "#ffe9c4aa", 1.72);
};

export const drawTaxi = ({ put, reflect }: TStreet) => {
	{
		const depth = 6.2;
		const car = (x: number, y: number) => spot(0.9 + x, y, depth);
		put(
			depth,
			patch(
				"Taxi",
				[
					car(-0.85, 0.2),
					car(-0.85, 0.95),
					car(-0.62, 1.42),
					car(0.62, 1.42),
					car(0.85, 0.95),
					car(0.85, 0.2),
				],
				gradient("#1c1f36", "#090a12"),
				{ stroke: stroke("#ffb02055", 1) },
			),
			patch(
				"Taxi window",
				[car(-0.58, 1.02), car(-0.46, 1.34), car(0.46, 1.34), car(0.58, 1.02)],
				gradient("#2a3a66", "#131a33"),
			),
			patch(
				"Taxi roof light",
				[car(-0.16, 1.44), car(-0.16, 1.58), car(0.16, 1.58), car(0.16, 1.44)],
				solid("#ffe08a"),
				{
					glow: glow(AMBER, 5, 1.6),
				},
			),
			parts(
				"Tail lights",
				[
					[car(-0.8, 0.62), car(-0.52, 0.62), car(-0.52, 0.78), car(-0.8, 0.78)],
					[car(0.52, 0.62), car(0.8, 0.62), car(0.8, 0.78), car(0.52, 0.78)],
				],
				true,
				{
					fill: solid("#ff6a5a"),
					glow: glow(RED, 7, 2.2),
					effects: [effect("fade", { amount: 0.25, cycleCount: 2 })],
				},
			),
		);
		reflect("Tail light", car(-0.66, 0)[0], 9, depth, RED, 1.3);
		reflect("Tail light, right", car(0.66, 0)[0], 9, depth, RED, 1.3);
	}
};

export const drawCat = ({ put }: TStreet) => {
	{
		const depth = 0.3;
		const cat = (x: number, y: number) => spot(-3.06 + x, 1.0 + y, depth);
		put(
			depth - 0.01,
			patch(
				"Cat",
				[
					cat(-0.12, 0),
					cat(-0.15, 0.2),
					cat(-0.1, 0.34),
					cat(-0.12, 0.44),
					cat(-0.11, 0.52),
					cat(-0.07, 0.46),
					cat(0, 0.46),
					cat(0.04, 0.52),
					cat(0.05, 0.42),
					cat(0.03, 0.34),
					cat(0.1, 0.2),
					cat(0.13, 0),
				],
				solid(INK),
				{ stroke: stroke("#ffb15c88", 1.2) },
			),
			curves("Cat's tail", [[cat(0.1, 0.03), cat(0.22, 0.02), cat(0.3, 0.1), cat(0.27, 0.22)]], {
				stroke: stroke(INK, 6.5, { cap: "round", widthProfile: stopsOfProfile("taperEnd") }),
				origin: cat(0.1, 0.03),
				effects: [effect("sway", { amount: 9, cycleCount: 3 })],
			}),
			parts(
				"Cat's eyes",
				[oval(...cat(-0.065, 0.39), 1.6, 1.6, 6), oval(...cat(-0.005, 0.39), 1.6, 1.6, 6)],
				true,
				{
					fill: solid("#d8ff7a"),
					glow: glow(GREEN, 3, 1.6),
					effects: [effect("blink", { amount: 0.96, cycleCount: 2, phase: 0.3 })],
				},
			),
		);
	}
};
