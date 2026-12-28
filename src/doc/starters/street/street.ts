import { drawBuildings } from "#/doc/starters/street/buildings";
import { drawCornerShop, drawVendingMachines } from "#/doc/starters/street/cornerShop";
import {
	drawCables,
	drawStall,
	drawStallGuests,
	drawStallRoof,
} from "#/doc/starters/street/foodStall";
import { drawCat, drawPeople, drawTaxi } from "#/doc/starters/street/people";
import { drawRailway } from "#/doc/starters/street/railway";
import { drawFarSigns, drawSignpost, drawSigns } from "#/doc/starters/street/signs";
import { drawRoad, drawSkyline } from "#/doc/starters/street/skyline";
import {
	AMBER,
	CROSSING,
	CYAN,
	DURATION,
	GREEN,
	INK,
	LEFT_WALL,
	PAPER,
	PINK,
	RED,
	RIGHT_WALL,
	VIOLET,
	WARM,
} from "#/doc/starters/street/streetPlan";
import { newStreet } from "#/doc/starters/street/streetScene";
import {
	drawGrating,
	drawPole,
	drawPosters,
	drawPuddles,
	drawRain,
} from "#/doc/starters/street/weather";

import { newId } from "../../ids";
import { makeGroup, newDoc } from "../../makers";
import type { TDoc, TGroup } from "../../schema";
import type { TShape } from "../../schema/shape";
import { metreAt, PAGE_HEIGHT, PAGE_WIDTH } from "../streetKit";

/**
 * A narrow street at night, in light rain.
 * Everything is ordinary shapes, so every tube, window and raindrop can be picked and changed.
 */
const thingOf = (name: string) => {
	const words = name.replace(/,|'s\b/g, "").split(" ");
	const isNumbered = /^\d+$/.test(words[1] ?? "");

	if (isNumbered) {
		return words.length === 2 ? `${words[0]}s` : `${words[0]} ${words[1]}`;
	}

	return THINGS[words[0]] ?? words[0];
};

/** What a thing's group is called: the part the others are named after, if there is one. */
const nameOfThing = (thing: string, parts: TShape[]) => {
	const whole = parts.find((part) => parts.every((other) => other.name.startsWith(part.name)));

	if (whole) {
		return whole.name;
	}

	return thing.replace(/^(Left|Right) (\d+)$/, "$1 building $2");
};

/** The street in stretches, each from a depth in metres to the stretch before it. */
const STRETCHES = [
	{ name: "Sky and skyline", fromDepth: 55 },
	{ name: "End of the street", fromDepth: 14 },
	{ name: "Far street", fromDepth: 5 },
	{ name: "Middle of the street", fromDepth: 2.7 },
	{ name: "Near street", fromDepth: 1.05 },
	{ name: "By the stall", fromDepth: 0 },
];

/** Things whose first word alone doesn't say what they are. */
const THINGS: Record<string, string> = {
	A: "A couple",
	Air: "Air conditioners",
	All: "All night",
	Standing: "Standing sign",
	Tail: "Tail lights",
	Tower: "Tower screen",
	Vending: "Vending machines",
};

export const createStreetDoc = (): TDoc => {
	const street = newStreet();
	const { scene, tracks } = street;

	drawSkyline(street);
	drawRoad(street);
	drawBuildings(street);
	drawRailway(street);
	drawCornerShop(street);
	drawVendingMachines(street);
	drawSigns(street);
	drawFarSigns(street);
	drawSignpost(street);
	drawCables(street);
	drawStall(street);
	drawStallRoof(street);
	drawStallGuests(street);
	drawPeople(street);
	drawTaxi(street);
	drawCat(street);
	drawPuddles(street);
	drawPosters(street);
	drawGrating(street);
	drawPole(street);
	drawRain(street);

	scene.sort((a, b) => b.depth - a.depth);
	const groups: TGroup[] = [];
	const stretches = STRETCHES.map((stretch) => ({ ...stretch, group: makeGroup(stretch.name) }));

	for (let from = 0; from < scene.length; ) {
		const thing = thingOf(scene[from].shape.name);
		let to = from + 1;

		while (to < scene.length && thingOf(scene[to].shape.name) === thing) {
			to += 1;
		}

		const parts = scene.slice(from, to).map((entry) => entry.shape);
		const stretch = stretches.find((one) => scene[from].depth >= one.fromDepth)?.group;

		if (parts.length > 1) {
			const group = makeGroup(nameOfThing(thing, parts), { parentId: stretch?.id ?? null });
			groups.push(group);

			for (const part of parts) {
				part.groupId = group.id;
			}
		} else if (stretch) {
			parts[0].groupId = stretch.id;
		}

		from = to;
	}

	groups.push(...stretches.map((stretch) => stretch.group));
	const passer = scene.find((entry) => entry.shape.name === "Passer-by")?.shape;

	if (passer?.groupId) {
		// Across in most of the loop, then out of sight until it starts over.
		const reach = (RIGHT_WALL + 0.7 - (LEFT_WALL - 0.7)) * metreAt(CROSSING);
		tracks.push({
			id: newId(),
			shapeId: passer.groupId,
			property: "transform.x",
			keys: [
				{ id: newId(), time: 0, value: 0, ease: "linear" },
				{ id: newId(), time: DURATION * 0.85, value: Math.round(reach), ease: "hold" },
			],
		});
	}

	return newDoc({
		name: "Neon Street",
		width: PAGE_WIDTH,
		height: PAGE_HEIGHT,
		background: {
			color: "#02030a",
			isTransparent: false,
			pattern: "none",
			patternColor: "#2ff0b426",
			patternSize: 16,
			patternLineWidth: 1,
		},
		shapes: scene.map((entry) => entry.shape),
		groups,
		animation: { duration: DURATION, framesPerSecond: 24, tracks },
		palette: [PINK, CYAN, AMBER, RED, VIOLET, GREEN, WARM, PAPER, "#141732", INK],
	});
};
