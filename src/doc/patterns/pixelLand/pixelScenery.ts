import { clamp, lerp, mod, TAU } from "#/lib/math";

import { type TPattern } from "../patternSchema";
import { throwOfId } from "../shared/shares";

import {
	paintBranch,
	paintBroadleaf,
	paintSpruce,
	paintTrunk,
	paintYoungSpruce,
} from "./forestTrees";
import { type TBark } from "./forestTypes";
import { paintUndergrowth } from "./forestUndergrowth";
import { CANOE_LONG, drawCanoe, type TCanoeInk } from "./pixelCanoe";
import { paintFir, paintTallPine } from "./pixelConifers";
import { headlandLines, paintHeadland, shoalOfHeadland } from "./pixelHeadland";
import { mirrored, seedOfThing, waterRampsOf } from "./pixelLayers";
import { type IMountain, outlineOf } from "./pixelMountains";
import { LAND_TREES, lowSnowOf, paintMountain, TREES, type TTree } from "./pixelMountainWood";
import { type TLandPaint, TONES } from "./pixelPaints";
import { paintHill, paintRange, type TRangeForm } from "./pixelRange";
import {
	brushOf,
	depthOf,
	type ILayer,
	type IScene,
	inksAt,
	lightAt,
	restLightAt,
	settled,
	skyToneAt,
	type TPen,
	type TTone,
	tonesAt,
} from "./pixelScene";
import { SKY, type TRamp } from "./pixelScreen";
import { type IShore, paintShore, shoalOfShore } from "./pixelShore";
import {
	chanceOf,
	chimneyOf,
	drawCabin,
	drawLighthouse,
	drawRowing,
	drawSail,
	type ISpriteLook,
	type TPut,
	waveOf,
} from "./pixelSprites";
import { bankTopAt, paintBank, paintBoulder, paintTuft, type TRockLook } from "./pixelStones";
import { type TPixelThing } from "./pixelThings";
import { swaying } from "./pixelTime";
import { swayAt, type TShoal } from "./pixelWater";

const paintSmoke = (
	scene: IScene,
	sprite: ISpriteLook,
	{ x, stand, side }: { x: number; stand: number; side: number },
) => {
	const { screen, columns, rows, seed, flow } = scene;
	const chimney = chimneyOf(sprite);

	if (!chimney) {
		return;
	}

	const steps = screen.steps[SKY];
	const PUFFS = 5;
	const way = chanceOf(seed, 78) < 0.5 ? -1 : 1;
	const [fromX, fromY] = [x + side * chimney.x, stand - chimney.y];
	const tone = Math.min(
		settled(scene, skyToneAt(scene, Math.min(fromY, scene.horizon)) * steps) + 1,
		steps,
	);

	for (let i = 0; i < PUFFS; i++) {
		const along = mod((i + 0.6) / PUFFS + flow * 4, 1);
		const r = sprite.tall * 0.12 * Math.min(along * 4, 1, (1 - along) * 1.8);
		const cx = fromX + way * sprite.tall * 0.5 * along ** 1.6;
		const cy = fromY - 1 - sprite.tall * 0.95 * along;

		for (let py = Math.floor(cy - r); py <= cy + r; py++) {
			for (let px = Math.floor(cx - r * 1.3); px <= cx + r * 1.3; px++) {
				const isIn = Math.hypot((px - cx) / 1.3, py - cy) <= r;

				if (isIn && px >= 0 && px < columns && py >= 0 && py < rows) {
					screen.set(px, py, SKY, tone);
				}
			}
		}
	}
};

const shoreOf = (scene: IScene, thing: TPixelThing, foot: number): IShore => {
	const { columns, unit, options } = scene;
	const x = thing.x * columns;
	const tall = Math.max(thing.size * unit, 2);
	const side = thing.sort === "shore" ? (thing.x < 0.5 ? -1 : 1) : 0;
	const half = tall * (1.25 + chanceOf(seedOfThing(scene, thing), 3) * 0.4);

	return {
		from: side === 0 ? x - half : side < 0 ? -unit * 0.02 : x,
		to: side === 0 ? x + half : side < 0 ? x : columns + unit * 0.02,
		foot,
		tall,
		seed: seedOfThing(scene, thing),
		light: lightAt(scene, x),
		growth: options.pixelLand.growth,
		side,
		unit,
	};
};

const bankOf = (scene: IScene, thing: TPixelThing) => ({
	x: thing.x * scene.columns,
	y: thing.y * scene.rows,
	half: thing.size * scene.unit,
	seed: seedOfThing(scene, thing),
	unit: scene.unit,
	ruggedness: thing.roughness === null ? 1 : thing.roughness * 2,
});

const isShore = ({ sort, look }: TPixelThing) =>
	sort === "shore" || (sort === "island" && look === "wooded");

export const shoalsOf = (
	scene: IScene,
	standing: { thing: TPixelThing; foot: number }[],
): TShoal[] => {
	const { rows, columns } = scene;

	return standing.flatMap(({ thing, foot }): TShoal[] => {
		if (isShore(thing)) {
			const shoalOf = thing.look === "headland" ? shoalOfHeadland : shoalOfShore;

			return [shoalOf(shoreOf(scene, thing, foot), columns)];
		}

		if (thing.sort === "bank") {
			const topAt = bankTopAt(bankOf(scene, thing), rows);
			const tops = Array.from({ length: columns }, (_, x) => topAt(x));
			const reach = Math.max((rows - scene.horizon) * 0.42, 1);

			return [(x, y) => 1 - (tops[x] - y) / reach];
		}

		return [];
	});
};

/** Whether there's land at a place by now, and not water or air. */
const groundIn = (scene: IScene) => {
	const { columns, rows, screen } = scene;
	const water = waterRampsOf(scene);

	return (px: number, py: number) => {
		if (px < 0 || py < 0 || px >= columns || py >= rows) {
			return false;
		}

		const ramp = screen.ramp[py * columns + px];

		return ramp !== SKY && !water.has(ramp);
	};
};

const isNearTree = (look: TPixelThing["look"]) => ["spruce", "young", "broad"].includes(look);

const RANGE_FORMS: Partial<Record<TPixelThing["look"], TRangeForm>> = {
	rocky: "crags",
	massif: "massif",
	summit: "summit",
};

const CANOE_STROKES = 5;

const paintScenery = (scene: IScene, thing: TPixelThing, layer: ILayer, foot: number): boolean => {
	const { columns, rows, unit, options } = scene;
	const x = Math.round(thing.x * columns);
	const seed = seedOfThing(scene, thing);
	const tall = Math.max(thing.size * unit, 2);
	const light = lightAt(scene, x);
	const depth = depthOf(scene, foot);

	if (thing.sort === "range" || thing.sort === "hills") {
		const long = { x, foot, tall, seed, depth, roughness: options.stray };

		if (thing.sort === "range") {
			const form = RANGE_FORMS[thing.look] ?? "ridge";
			const far = form === "massif" || form === "summit" ? 0.35 : 0.75;
			const turn = thing.isFlipped ? -1 : 1;
			paintRange(scene, { ...long, turn, depth: Math.min(depth * far, 0.4) }, form);
		} else {
			paintHill(
				scene,
				long,
				Math.max(unit * lerp(0.012, 0.03, clamp((depth - 0.36) / 0.14, 0, 1)), 2),
			);
		}

		return true;
	}

	const plain: TPen = (px, py, tone) => scene.screen.set(px, py, ...tone);
	const pen = layer.isWater ? mirrored(scene, plain, foot, 0.85) : plain;
	const brushWith = (own: TPen) =>
		brushOf(scene, thing.sort === "branch" ? 1 : Math.max(depth, 0.5), own);

	if (isShore(thing)) {
		const shore = shoreOf(scene, thing, foot);

		if (thing.look === "headland") {
			const off = clamp(
				0.4 + ((foot - scene.horizon) / Math.max(rows - scene.horizon, 1)) * 0.9,
				0.3,
				1,
			);
			const { waterAt } = headlandLines(shore);
			const lines = Int16Array.from({ length: columns }, (_, at) => waterAt(at));
			paintHeadland(brushOf(scene, off, mirrored(scene, plain, lines, 0.85)), shore, columns);
		} else {
			paintShore(brushWith(pen), shore, columns);
		}

		return true;
	}

	if (thing.sort === "bank") {
		const { growth } = options.pixelLand;
		const isStony = thing.look === "stony";
		paintBank(brushWith(plain), bankOf(scene, thing), { columns, rows, growth, light, isStony });

		return true;
	}

	const side = thing.isFlipped ? -1 : 1;

	if (thing.sort === "rock") {
		const look: TRockLook =
			(["sharp", "rocky"] as const).find((one) => one === thing.look) ??
			(thing.look === "auto" ? "sharp" : "round");
		const isGround = groundIn(scene);

		for (let i = thing.count - 1; i >= 0; i--) {
			const size = i === 0 ? tall : tall * (0.3 + chanceOf(seed, i, 4) * 0.35);
			const at = Math.round((i % 2 ? 1 : -1) * Math.ceil(i / 2) * tall * 0.7);
			const own = { isGround, x: x + at, y: foot, tall: size, seed: seed + i, light, look, side };
			paintBoulder(brushWith(pen), own);
		}

		return true;
	}

	if (thing.sort === "reeds") {
		for (let i = 0; i < thing.count; i++) {
			const at = Math.round((chanceOf(seed, i, 1) - 0.5) * thing.count * tall * 0.9);
			const blades = Math.round(6 + tall * 0.9);
			const sway = swaying(scene.flow, 3, chanceOf(seed, i, 7)) * Math.min(tall * 0.12, 2);
			paintTuft(brushWith(pen), { x: x + at, y: foot, tall, seed: seed + i, blades, sway });
		}

		return true;
	}

	const isRooted = groundIn(scene)(clamp(x, 0, columns - 1), Math.min(foot + 1, rows - 1));
	const near = { x, y: foot, tall, seed, light };
	const soil = tonesAt(scene, 1, "ground");
	const lightest = thing.groundColor ? TONES - 1 : 2;
	const barkWith =
		(own: TPen): TBark =>
		(px, py, tone) =>
			own(px, py, soil(Math.min(tone, lightest)));

	if (thing.sort === "undergrowth") {
		const flowers = thing.flowers.map(({ amount, color }) => {
			const petal = color ? scene.palette.rampOfColor(color) : null;

			return {
				amount,
				bloom: (px: number, py: number, tone: number) =>
					plain(px, py, petal === null ? soil(tone) : [petal, tone]),
			};
		});
		paintUndergrowth(brushWith(plain), {
			...near,
			columns,
			rows,
			unit,
			flowers,
		});

		return true;
	}

	if (thing.sort === "trunk") {
		paintTrunk(brushWith(pen), near, { bark: barkWith(pen), moss: thing.moss, side, isRooted });

		return true;
	}

	if (thing.sort === "branch") {
		paintBranch(brushWith(plain), near, { bark: barkWith(plain), side });

		return true;
	}

	if (thing.sort === "tree" && isNearTree(thing.look)) {
		for (let i = 0; i < thing.count; i++) {
			// The rest of a row to either side of the first, some behind it and some before.
			const stray = (chanceOf(seed, i, 6) - 0.5) * tall * 0.3;
			const at = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * tall * 0.36 + stray;
			const size = i === 0 ? tall : tall * (0.38 + chanceOf(seed, i, 2) * 0.55);
			const one = {
				...near,
				x: Math.round(x + at),
				y: foot + Math.round((chanceOf(seed, i, 7) - 0.4) * tall * (i === 0 ? 0 : 0.12)),
				tall: size,
				seed: seed + i * 5,
			};

			if (thing.look === "spruce") {
				paintSpruce(brushWith(pen), one, isRooted);
			} else if (thing.look === "young") {
				paintYoungSpruce(brushWith(pen), one, isRooted);
			} else {
				paintBroadleaf(brushWith(pen), one, {
					bark: barkWith(pen),
					moss: thing.moss,
					side,
					isRooted,
				});
			}
		}

		return true;
	}

	if (thing.sort === "tree" && (thing.look === "fir" || thing.look === "tall")) {
		for (let i = 0; i < thing.count; i++) {
			const at = Math.round((i % 2 ? 1 : -1) * Math.ceil(i / 2) * tall * 0.3);
			const size = i === 0 ? tall : tall * (0.6 + chanceOf(seed, i, 2) * 0.35);
			const tree = {
				x: x + at,
				y: foot,
				tall: size,
				seed: seed + i,
				light,
				sun: thing.look === "tall" ? 0.25 : 0.5,
			};
			(thing.look === "fir" ? paintFir : paintTallPine)(brushWith(pen), tree);
		}

		return true;
	}

	if (thing.sort === "boat" && thing.look === "canoe") {
		const hull = thing.color ? scene.palette.rampOfColor(thing.color) : null;
		const of = (paint: TLandPaint) => tonesAt(scene, 1, paint);
		const [ground, water, rock, tree] = [of("ground"), of("water"), of("rock"), of("tree")];
		const own = (tone: number): TTone => (hull === null ? ground(tone + 1) : [hull, tone]);
		const pens = new Map<number, TPen>();
		const coats = [own, rock, water, tree];
		const { flow } = scene;
		const ahead = Math.round((1 - Math.cos(TAU * flow)) * 0.5 * tall * 1.1);
		const stroke = flow < 0.5 ? mod(flow * 2 * CANOE_STROKES, 1) : 0;
		const tilt = swaying(flow, 5) * 0.012;
		const ride = tall > 8 ? Math.round(swaying(flow, 4) * 0.7) : 0;
		const { blades } = drawCanoe(
			(dx, up, { ink, tone, who = 0, isDry }) => {
				const tones: Record<TCanoeInk, () => TTone> = {
					hull: () => own(tone),
					inside: () => ground(tone),
					rim: () => ground(tone + 1),
					skin: () => ground(tone),
					hair: () => ground(tone - 1),
					wood: () => ground(tone),
					coat: () => coats[who % coats.length](tone),
				};
				// It heads a little away, so the far end lies higher up in the picture.
				const higher = Math.round(dx * (0.17 + tilt) + ahead * 0.17);
				const penAt = pens.get(higher) ?? mirrored(scene, plain, foot - higher, 0.85);
				pens.set(higher, penAt);
				(isDry ? plain : penAt)(x + (dx + ahead) * side, foot - higher - up - ride, tones[ink]());
			},
			{
				tall,
				people: thing.people,
				stroke,
				isLively: thing.crewMood === "lively",
				seed,
				flow,
			},
		);
		const lit = scene.palette.rampOf("water", 0);
		const ramps = waterRampsOf(scene);
		const speed = Math.max(Math.sin(TAU * flow), 0);
		const strokeAt = (dx: number, down: number, half: number) => {
			const y = foot - Math.round((dx + ahead) * 0.17) + down;

			for (let i = -half; i <= half; i++) {
				const px = x + (dx + ahead) * side + i;
				const isIn = px >= 0 && px < columns && y >= 0 && y < rows;

				if (isIn && lit !== null && ramps.has(scene.screen.ramp[y * columns + px])) {
					plain(px, y, [lit, 5]);
				}
			}
		};

		for (let i = 0; i < 6 && flow > 0; i++) {
			const reach = speed * 6 - i;

			if (reach > 0) {
				const astern = Math.round(-tall * (CANOE_LONG * 0.5 + 0.12 + i * 0.3));
				strokeAt(
					astern,
					1 + (i % 2) * (1 + (i >> 1)),
					Math.round(Math.min(reach, 1) * tall * 0.09),
				);
			}
		}

		for (const blade of flow > 0 && speed > 0 ? blades : []) {
			strokeAt(blade, 1, Math.max(Math.round(tall * 0.07), 1));
		}

		return true;
	}

	return false;
};

export const paintStanding = (scene: IScene, thing: TPixelThing, layer: ILayer, foot: number) => {
	if (paintScenery(scene, thing, layer, foot)) {
		return;
	}

	const { screen, columns, rows, unit, style, options } = scene;
	const { growth, snowCover, waterStir } = options.pixelLand;
	const x = Math.round(thing.x * columns);
	const depth = depthOf(scene, foot);
	// Darker than the ground it's on, to be told from it.
	const inks = inksAt(
		scene,
		thing.sort === "house" ? depth : Math.min(depth + 0.25, 1),
		thing.sort === "tree" || thing.sort === "island" ? "tree" : "ground",
	);
	const own = seedOfThing(scene, thing);
	const tall = Math.max(thing.size * unit, 2);
	const plain: TPen = (px, py, tone) => screen.set(px, py, ...tone);
	const share = thing.sort === "island" ? 0.6 : 0.8;
	const pen = layer.isWater ? mirrored(scene, plain, foot, share) : plain;
	const put =
		(at: number, stand: number): TPut =>
		(dx, dy, ink) =>
			pen(at + (thing.isFlipped ? -dx : dx), stand - dy, inks[ink]);
	const isTurned = thing.sort === "house" || thing.sort === "boat";
	const light = (isTurned ? restLightAt : lightAt)(scene, x) * (thing.isFlipped ? -1 : 1);
	const snow = lowSnowOf(options.pixelLand);
	const mound = (half: number, high: number) => {
		const heightAt = (dx: number) =>
			Math.round(
				high *
					Math.max(1 - (dx / half) ** 2, 0) ** 0.8 *
					(0.35 + waveOf(own, (dx / half) * 2.2 + 9) * 0.95),
			);

		for (let dx = -Math.ceil(half); dx <= half; dx++) {
			const top = heightAt(dx);

			for (let y = 0; y <= top; y++) {
				const isLit = y >= top - high * 0.12 && dx * light > -half * 0.3;
				pen(x + dx, foot - y, isLit ? inks.lit : inks.base);
			}
		}

		// A strip of sand along its foot, that the water doesn't show.
		const sand = Math.max(Math.round(high * 0.14), high > 3 ? 1 : 0);

		for (let y = 0; y < sand; y++) {
			const reach = Math.ceil(half * 1.04) - y * 2;

			for (let dx = -reach; dx <= reach; dx++) {
				plain(x + dx, foot - y, inks.paleDim);
			}
		}

		return heightAt;
	};
	const level = () => 0;

	if (thing.sort === "island" && layer.isWater && !["rocky", "round"].includes(thing.look)) {
		const half = tall * (0.95 + chanceOf(own, 3) * 0.4);
		const heightAt = mound(half, Math.max(tall * 0.24, 1));
		const palms = growth > 0 ? Math.round(1 + growth * Math.min(tall / 9, 5)) : 0;

		for (let i = 0; i < palms; i++) {
			const stray = (chanceOf(own, i, 5) - 0.5) * 0.2;
			const dx = Math.round((((i + 0.5) / palms - 0.5) * 1.15 + stray) * half);
			const high = tall * (0.5 + 0.35 * chanceOf(own, i, 6)) * (1 - Math.abs(dx / half) * 0.3);

			if (high >= 7) {
				TREES[LAND_TREES[style]](put(x + dx, foot - heightAt(dx)), {
					tall: high,
					seed: own + i,
					light,
					snow,
				});
			}
		}

		return;
	}

	if (thing.sort === "island" || thing.sort === "peak") {
		const look = thing.look === "round" || thing.look === "mesa" ? thing.look : "rocky";
		const wide = tall * { round: 1.9, mesa: 1.35, rocky: 1.15 }[look];
		const mountain: IMountain = {
			x,
			peak: Math.round(foot - tall),
			foot,
			left: wide * (0.85 + chanceOf(own, 1) * 0.4),
			right: wide * (0.85 + chanceOf(own, 2) * 0.4),
			seed: own,
			look,
			roughness: options.stray,
			snow: snowCover,
		};
		paintMountain(scene, mountain, layer.isWater ? depth : Math.min(depth, 0.42) * 0.7);

		if (!layer.isWater) {
			return;
		}

		const { from, wide: across, tops } = outlineOf(mountain);

		for (let px = Math.max(from, 0); px < Math.min(from + across, columns); px++) {
			for (let y = Math.max(tops[px - from], 0); y <= foot; y++) {
				const below = 2 * foot + 1 - y;

				if (below < rows) {
					const at = y * columns + px;
					const [ramp, light0] = [screen.ramp[at] as TRamp, screen.level[at]];
					screen.set(px + swayAt(scene, below), below, ramp, Math.max(light0 - 0.5, 0));
				}
			}
		}

		return;
	}

	if (thing.sort === "tree") {
		const kind = thing.look in TREES ? (thing.look as TTree) : LAND_TREES[style];
		const apart = tall * (kind === "pine" ? 0.42 : 0.55);
		const half = ((thing.count - 1) / 2) * apart;
		const heightAt = layer.isWater ? mound(half + tall * 0.34, Math.max(tall * 0.12, 1)) : level;

		for (let i = 0; i < thing.count; i++) {
			const stray = thing.count > 1 ? (chanceOf(own, i, 1) - 0.5) * apart * 0.5 : 0;
			const dx = Math.round(i * apart - half + stray);
			const size = thing.count > 1 ? tall * (0.7 + chanceOf(own, i, 2) * 0.3) : tall;
			TREES[kind](put(x + dx, foot - heightAt(dx)), { tall: size, seed: own + i, light, snow });
		}

		return;
	}

	if (thing.sort === "house") {
		const isTower = thing.look === "lighthouse";
		const heightAt = layer.isWater
			? mound(tall * (isTower ? 0.8 : 1.7), Math.max(tall * 0.16, 1))
			: level;
		const draw = isTower ? drawLighthouse : drawCabin;
		const stand = foot - Math.max(heightAt(0) - 1, 0);
		const sprite = { tall, seed: own, light, snow };
		draw(put(x, stand), sprite);

		if (!isTower) {
			paintSmoke(scene, sprite, { x, stand, side: thing.isFlipped ? -1 : 1 });
		}

		return;
	}

	const draw = thing.look === "rowing" ? drawRowing : drawSail;

	for (let i = 0; i < thing.count; i++) {
		const at = Math.round((i % 2 ? 1 : -1) * Math.ceil(i / 2) * tall * 1.3);
		const ride = tall > 6 && waterStir > 0 ? Math.round(Math.sin(TAU * scene.flow * 4) * 0.8) : 0;
		draw(put(x + at, foot + (i % 2 ? -ride : ride)), {
			tall: tall * (i === 0 ? 1 : 0.8),
			seed: own + i,
			light,
			snow: 0,
		});
	}
};

type TFall = TPattern["pixelLand"]["falls"][number];

export const paintFall = (scene: IScene, { id, sort: fall, amount: fallAmount }: TFall) => {
	const { screen, columns, rows, unit, hour, flow } = scene;
	const seed = scene.seed + throwOfId(id) * 977;
	const steps = screen.steps[SKY];
	const apart = Math.max(Math.round(unit / (10 + fallAmount * 22)), 3);
	// They come in over the top and go out at the foot, a whole number of times a turn.
	const [across, down] = [Math.ceil(columns / apart), Math.ceil(rows / apart)];
	const [lapX, lapY] = [across * apart, down * apart];

	for (let j = 0; j < down; j++) {
		for (let i = 0; i < across; i++) {
			const luck = chanceOf(seed, i, j + 4000);
			const laps = fall === "snow" ? (luck < 0.35 ? 2 : 1) : 9 + Math.floor(luck * 4);
			const y0 = Math.floor((j + chanceOf(seed, i, j + 3000)) * apart);
			const y = mod(y0 + Math.floor(flow * laps * lapY), lapY);
			const sway =
				fall === "snow"
					? (Math.sin(TAU * (flow * 3 + luck * 7)) - Math.sin(TAU * luck * 7)) * unit * 0.012
					: (y0 - y) / 2;
			const x = mod(Math.floor((i + chanceOf(seed, i, j + 2000)) * apart) + Math.round(sway), lapX);

			if (fall === "snow") {
				const wide = luck < 0.16 && unit > 90 ? 2 : 1;
				const level = hour.bright > 0.5 || luck < 0.5 ? steps : Math.max(steps - 1, 1);

				for (let k = 0; k < wide * wide; k++) {
					screen.set(x + (k % wide), y + Math.floor(k / wide), SKY, level);
				}

				continue;
			}

			const long = Math.max(Math.round(unit * (0.015 + luck * 0.03)), 2);

			for (let k = 0; k < long; k++) {
				const [px, py] = [x - (k >> 1), y + k];

				if (py < rows && px >= 0 && px < columns) {
					const under = Math.round(screen.level[py * columns + px]);
					screen.set(px, py, SKY, Math.min(under + 1, steps));
				}
			}
		}
	}
};
