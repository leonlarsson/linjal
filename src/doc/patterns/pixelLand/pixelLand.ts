import { makeGroup } from "#/doc/makers";
import type { IPatternMade } from "#/doc/patterns/shared/patternMade";

import { type TPattern } from "../patternSchema";
import { backdropOf } from "../shared/outlinesShape";

import { seedOfThing } from "./pixelLayers";
import {
	overcastOf,
	paintCrestCloud,
	paintLowCloud,
	paintOvercast,
	paintSlopeCloud,
} from "./pixelOvercast";
import { paintFall, paintStanding } from "./pixelScenery";
import { sceneFor, setOut } from "./pixelScenes";
import { shapesOfPixels } from "./pixelScreen";
import { paintBirds, paintCloud, paintShooting, paintSky, paintSun } from "./pixelSky";
import { type TPixelThing } from "./pixelThings";

/** The picture, pixel by pixel: which of the colors each one has. */
export const paintPixelLand = (options: TPattern) => {
	const { scene, place, palette, things, layers, standing } = setOut(options);
	const decks = options.pixelLand.cloudDecks.filter(({ cover }) => cover > 0);
	paintSky(scene);
	paintShooting(scene);
	scene.bare = scene.screen.level.slice();
	const inTurn = (sorts: TPixelThing["sort"][], paint: typeof paintSun) => {
		for (const thing of things) {
			if (sorts.includes(thing.sort)) {
				paint(scene, thing);
			}
		}
	};
	inTurn(["sun", "moon"], paintSun);
	const isLow = ({ sort, look }: TPixelThing) =>
		sort === "cloud" && ["low", "slope", "crest"].includes(look);
	const lows = things.filter(isLow);
	const painted = decks.map((deck) => {
		const heaps = overcastOf(scene, deck);
		paintOvercast(scene, heaps, deck);

		return heaps;
	});
	const heaps =
		lows.length > 0 ? (painted.at(-1) ?? overcastOf(scene, { id: "d1", layering: 0 })) : null;

	for (const thing of things) {
		if (thing.sort === "cloud" && !isLow(thing)) {
			paintCloud(scene, thing);
		}
	}

	layers.forEach((layer, i) => {
		layer.paint();
		const here = standing.filter(({ on }) => on === i);
		const isFar = ({ thing }: (typeof here)[number]) => ["range", "peak"].includes(thing.sort);
		const paintAll = (some: typeof here) => {
			for (const { thing, foot } of some) {
				paintStanding(sceneFor(scene, thing), thing, layer, foot);
			}
		};

		if (i > 0 || !heaps) {
			paintAll(here);

			return;
		}

		const { screen, columns, horizon } = scene;
		const sky = { ramp: screen.ramp.slice(), level: screen.level.slice() };
		paintAll(here.filter(isFar));
		const tops = Int16Array.from({ length: columns }, (_, x) => {
			let row = 0;

			for (let at = x; row < horizon; row++, at += columns) {
				if (screen.ramp[at] !== sky.ramp[at] || screen.level[at] !== sky.level[at]) {
					break;
				}
			}

			return row;
		});

		for (const thing of lows) {
			const cloud = {
				x: thing.x * scene.columns,
				y: thing.y * scene.rows,
				wide: thing.size * scene.unit,
				seed: seedOfThing(scene, thing),
			};

			if (thing.look === "slope") {
				paintSlopeCloud(scene, { ...cloud, side: thing.isFlipped ? -1 : 1 });
			} else if (thing.look === "crest") {
				paintCrestCloud(scene, heaps, cloud, tops);
			} else {
				paintLowCloud(scene, heaps, cloud);
			}
		}

		paintAll(here.filter((one) => !isFar(one)));
	});
	inTurn(["birds"], paintBirds);

	for (const fall of options.pixelLand.falls) {
		if (fall.sort !== "none" && fall.amount > 0) {
			paintFall(scene, fall);
		}
	}

	return { pixels: scene.screen.resolved(), place, palette };
};

export const pixelLandIn = (options: TPattern): IPatternMade => {
	const group = makeGroup("Pixel land");
	const { pixels, place, palette } = paintPixelLand(options);
	const { colors } = palette;
	const [sky, land, ...paints] = palette.ramps;
	const order = [...new Set([...sky, ...land, ...paints.flat()])];
	const first = new Map<number, number>();

	for (let x = 0; x < place.columns; x++) {
		first.set(pixels[x], (first.get(pixels[x]) ?? 0) + 1);
	}

	const [[most]] = [...first].sort((a, b) => b[1] - a[1]);
	const backdrop = backdropOf({ ...options, colors: [colors[most]] }, group.id);

	return {
		shapes: [
			backdrop,
			...shapesOfPixels(pixels, place, order, { box: options.box, colors }, group.id),
		],
		groups: [group],
	};
};
