import { makeGroup } from "#/doc/makers";
import { lightnessOf, mixColors } from "#/lib/color";
import { clamp, degToRad, lerp, seededRandom, TAU, type TVec } from "#/lib/math";
import { dot3, type TVec3, unit3 } from "#/lib/vector3";

import type { TPattern } from "../patternSchema";
import { middleOf } from "../shared/outlines";
import { backdropOf } from "../shared/outlinesShape";
import type { IPatternMade } from "../shared/patternMade";
import { insideOf, makePen } from "../shared/pen";
import { markColorsOf, rampOf, throwAt } from "../shared/shares";

import { hidingBy, type TSeen } from "./hiddenLines";
import { type IWireMesh, nameOfLine } from "./mesh";
import { GOES_ON, isGone, normalOf, standing } from "./room";
import { thingsIn } from "./wireframeDeals";
import type { TWireThing } from "./wireframeSchema";

/** More pieces of line than this, and everything gets fewer, so no slider can fill the memory. */
const MOST_PIECES = 9000;

/** A line is one of so many strengths, and a color that runs through the set one of so many. */
/** The line count at which each shape has the lines it asks for. */
const USUAL_COUNT = 20;

const LEVELS = 10;
const RAMP = 10;

/** What a thing is once it stands in the picture. */
interface IStood {
	thing: TWireThing;
	mesh: IWireMesh;
	/** Its corners in the room, in px from the middle of the picture, z towards you. */
	placed: TVec3[];
	/** Tells it from the rest, for what's thrown for its lines. */
	key: number;
}

/** What the faces beside each line are like: which are turned this way, and how lit they are. */
const besides = ({ mesh, placed }: IStood, eye: number, light: TVec3) => {
	const known = new Map<number, { front: number; back: number; lit: number }>();
	const many = placed.length;
	const keyOf = (a: number, b: number) => Math.min(a, b) * many + Math.max(a, b);
	const seesFront = (corners: number[]) => {
		const [x, y, z] = placed[corners[0]];

		return dot3(normalOf(corners, placed), [-x, -y, eye - z]) > 0;
	};
	// Four corners that don't lie flat bend along the middle, and a bend seen from its side is an outline too.
	const folds: [number, number[]][] = [];

	for (const [f, face] of mesh.faces.entries()) {
		const normal = normalOf(face, placed);
		const [x, y, z] = placed[face[0]];
		const isFront = dot3(normal, [-x, -y, eye - z]) > 0;
		const lit = dot3(normal, light) * (isFront || mesh.isClosed ? 1 : -1);

		for (let i = 0; i < face.length; i++) {
			const [a, b] = [face[i], face[(i + 1) % face.length]];
			const key = keyOf(a, b);
			let one = known.get(key);

			if (!one) {
				one = { front: 0, back: 0, lit: 0 };
				known.set(key, one);
			}

			one[isFront ? "front" : "back"]++;
			one.lit += lit;
		}

		const [first, second, third, fourth] = face;

		if (
			!mesh.isClosed &&
			face.length === 4 &&
			seesFront([first, second, third]) !== seesFront([first, third, fourth])
		) {
			folds.push([f, [first, third]]);
			known.set(keyOf(first, third), { front: 1, back: 1, lit: lit * 2 });
		}
	}

	return { folds, beside: (a: number, b: number) => known.get(keyOf(a, b)) };
};

/** The part of a line in front of you, where it goes past your eye. */
const beforeEye = (a: TVec3, b: TVec3, nearest: number): [number, number] | null => {
	if (a[2] > nearest && b[2] > nearest) {
		return null;
	}

	const share = (nearest - a[2]) / (b[2] - a[2]);

	return a[2] > nearest ? [share, 1] : b[2] > nearest ? [0, share] : [0, 1];
};

/** A pace of waves along a line, a whole number of them where the line is the same again. */
const wholeWaves = (pace: number, turn: number | null) =>
	turn ? (Math.round((pace * turn) / TAU) * TAU) / turn : pace;

const between = (a: TVec3, b: TVec3, t: number): TVec3 => [
	lerp(a[0], b[0], t),
	lerp(a[1], b[1], t),
	lerp(a[2], b[2], t),
];

/** Solids, land and tunnels drawn in lines, with what's behind them hidden or shining through. */
export const wireframe = (options: TPattern): IPatternMade => {
	const {
		box,
		colors,
		seed,
		flowShift,
		fieldShift,
		count,
		fieldShiftReach,
		wireframe: chosen,
	} = options;
	const drift = fieldShift - Math.round(fieldShift);
	// Drifting, it's seen from one side and then the other.
	const own = {
		...chosen,
		turn: chosen.turn + Math.sin(drift * TAU) * fieldShiftReach * 50,
		tilt: chosen.tilt + (1 - Math.cos(drift * TAU)) * fieldShiftReach * 12,
	};
	const [width, height] = [box.maxX - box.minX, box.maxY - box.minY];
	const short = Math.min(width, height);
	const [cx, cy] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const group = makeGroup("Wireframe");
	const marks = markColorsOf(colors);
	const ground = mixColors(colors[0], marks[0], own.washed * 0.14);
	const inks = marks.map((color) => mixColors(color, ground, own.washed * 0.45));
	const things = thingsIn(options);

	// Where you look from: the nearer, the stronger the perspective.
	const eye = (short * 1.2) / Math.max(own.perspective, 0.012);
	const nearest = eye * 0.93;
	const seenAt = ([x, y, z]: TVec3): TSeen => {
		const w = eye / (eye - z);

		return [cx + x * w * own.zoom, cy + y * w * own.zoom, w];
	};
	const lightTurn = degToRad(own.lightAngle);
	const light = unit3([Math.cos(lightTurn), Math.sin(lightTurn), 0.55]);

	const placedAll = (fineness: number, further = 0): IStood[] =>
		things.map((thing, i) => {
			const mesh = standing(thing, own, { seed, flow: flowShift, drift, fineness, further });
			const half = (thing.size * short) / 2;
			const [x, y, z] = [(thing.x - 0.5) * width, (thing.y - 0.5) * height, thing.nearness * short];

			return {
				thing,
				mesh,
				placed: mesh.spots.map(
					(spot): TVec3 => [x + spot[0] * half, y + spot[1] * half, z + spot[2] * half],
				),
				key: seed * 131 + i * 9176,
			};
		});
	const piecesOf = (stood: IStood[]) =>
		stood.reduce(
			(sum, { mesh }) => sum + mesh.ways.reduce((all, way) => all + way.length - 1, 0),
			0,
		);
	const most = MOST_PIECES / (1 + own.echoCount);
	let fineness = count / USUAL_COUNT;
	let stood = placedAll(fineness);

	for (let tries = 0; tries < 6 && piecesOf(stood) > most; tries++) {
		fineness *= Math.min(Math.sqrt(most / piecesOf(stood)), 0.94);
		stood = placedAll(fineness);
	}

	// From the nearest to the furthest that anything can be however it's turned, so nothing flickers.
	const reaches = things.flatMap(({ shape, size, tallness, nearness }) => {
		const half = (size * short) / 2;
		const reach = half * (GOES_ON.has(shape) ? 1 : Math.max(tallness, 1) * (1 + own.burst * 0.3));

		return [
			nearness * short + reach,
			nearness * short - (GOES_ON.has(shape) ? half * 13 : reach),
		].map((z) => eye / (eye - Math.min(z, nearest)));
	});
	const [nearW, farW] = [Math.max(...reaches, 1e-6), Math.min(...reaches, 1e6)];
	const farOf = (w: number) => clamp((nearW - w) / Math.max(nearW - farW, 1e-9), 0, 1);

	const margin = short * 0.01;
	const view = {
		minX: box.minX - margin,
		minY: box.minY - margin,
		maxX: box.maxX + margin,
		maxY: box.maxY + margin,
	};
	const window = {
		x: view.minX,
		y: view.minY,
		width: view.maxX - view.minX,
		height: view.maxY - view.minY,
	};
	const triangles = stood.flatMap(({ mesh, placed }) =>
		mesh.faces.flatMap((face): [TSeen, TSeen, TSeen][] => {
			if (mesh.isClosed) {
				const [x, y, z] = placed[face[0]];

				if (dot3(normalOf(face, placed), [-x, -y, eye - z]) <= 0) {
					return [];
				}
			}

			// A face that goes past your eye is cut off before it.
			const corners = face.flatMap((i, k) => {
				const [a, b] = [placed[i], placed[face[(k + 1) % face.length]]];
				const part = beforeEye(a, b, nearest);

				return part
					? part[1] < 1
						? [between(a, b, part[0]), between(a, b, part[1])]
						: [between(a, b, part[0])]
					: [];
			});
			const seen = corners.map(seenAt);

			return seen
				.slice(2)
				.map((corner, k): [TSeen, TSeen, TSeen] => [seen[0], seen[k + 1], corner]);
		}),
	);
	const hiding = hidingBy(triangles, view, (short * 0.003) / eye);

	const pen = makePen({
		groupId: group.id,
		origin: middleOf(box),
		glow: { strength: 0, radius: 0 },
	});
	const thin = short * 0.0026 * own.lineWidth;
	const heaviest = Math.max(own.outlineWidth, 1) * (1 + own.shade * 0.8);
	const wide = thin * heaviest;
	const isRamp = own.coloredBy !== "thing";
	const paints = isRamp
		? Array.from({ length: RAMP }, (_, i) => rampOf(inks, i / (RAMP - 1)))
		: inks;
	const varies = own.fade > 0 || own.behind > 0 || own.echoCount > 0;
	const colorAt = (paint: number, level: number) =>
		level >= LEVELS ? paints[paint] : mixColors(ground, paints[paint], level / LEVELS);
	const strengths = varies ? Array.from({ length: LEVELS }, (_, i) => i + 1) : [LEVELS];
	const dotSizes = own.thinning > 0 && !isRamp ? 3 : 1;
	const dotOf = (paint: number, level: number) => ({
		color: colorAt(paint, level),
		most: Math.max(own.pointSize * thin, 0.5),
		steps: dotSizes,
	});

	const places = seededRandom(seed * 17 + 2);
	const asides = paints.map((): TVec => {
		const angle = places() * TAU;
		const by = own.misprint * short * 0.016;

		return [Math.cos(angle) * by, Math.sin(angle) * by];
	});

	if (own.starCount > 0) {
		const random = seededRandom(seed * 613 + 9);
		const isLight = lightnessOf(ground) > 0.6;
		const stars = Array.from({ length: own.starCount }, () => ({
			at: [box.minX + random() * width, box.minY + random() * height] as TVec,
			share: Math.ceil(random() ** 3 * 4) / 4,
		}));
		pen.dots(
			stars.filter(({ at: [x, y] }) => !hiding.hides([x, y, 1e-6])),
			{
				color: mixColors(ground, inks[inks.length - 1], isLight ? 0.6 : 0.75),
				most: short * 0.0042,
				steps: 4,
			},
		);
	}

	// Faint ones first, so strong ones are drawn over them, and each is there in every frame.
	for (const level of strengths) {
		for (const paint of paints.keys()) {
			pen.linesLike({ color: colorAt(paint, level), width: wide, isRound: true });

			if (own.pointSize > 0) {
				pen.dots([], dotOf(paint, level));
			}
		}
	}

	const levelOf = (strength: number) =>
		varies ? clamp(Math.round(strength * LEVELS), 0, LEVELS) : LEVELS;
	const shakes = own.shake * short * 0.005;
	const step = short * 0.03;

	const drawIn = (all: IStood[], echo: number) => {
		const share = echo === 0 ? 1 : own.echoStrength * (1 - (echo - 1) / own.echoCount) ** 1.2;
		const angle = degToRad(own.echoAngle);
		const by = echo * own.echoShift * short * 0.12;
		const aside: TVec = [Math.cos(angle) * by, Math.sin(angle) * by];

		for (const one of all) {
			const { thing, mesh, placed, key } = one;
			const { folds, beside } = besides(one, eye, light);
			// Where it's drawn, so what hides it is asked there and not where the thing itself is.
			const drawnAt = (spot: TVec3): TSeen => {
				const [x, y, w] = seenAt(spot);

				return [x + aside[0], y + aside[1], w];
			};
			const seen = placed.map(drawnAt);
			// A sun is far away and still bright.
			const dims = thing.shape === "sun" ? 0.45 : 0.94;
			const paintAt = ([, y, w]: TSeen) =>
				own.coloredBy === "depth"
					? Math.round(farOf(w) * (RAMP - 1))
					: own.coloredBy === "height"
						? Math.round(clamp((y - box.minY) / height, 0, 1) * (RAMP - 1))
						: Math.max(thing.colorNumber - 2, 0) % inks.length;

			const ways = [
				...mesh.ways.entries(),
				...folds.map(([f, way]): [number, number[]] => [mesh.ways.length + f, way]),
			];

			for (const [w, way] of ways) {
				let run: { spots: TVec[]; shares: number[]; level: number; paint: number } | null = null;
				const put = () => {
					if (run && run.spots.length > 1) {
						const { spots, shares, level, paint } = run;
						pen.line(spots, {
							color: colorAt(paint, level),
							width: wide,
							isRound: true,
							...(shares.some((one) => one < 0.995) && { widthShares: shares }),
						});
					}

					run = null;
				};
				// Here and there the pen runs dry, always in the same place of the same line.
				const [dryAt, dries, off] = [1, 2, 3].map((nth) =>
					throwAt(nameOfLine(mesh, w, 0).line * 5 + nth, 11, key),
				);
				const isDry = dries < own.wear * 0.85;

				for (let i = 1; i < way.length; i++) {
					const [from, to] = [placed[way[i - 1]], placed[way[i]]];
					const part = beforeEye(from, to, nearest);

					const name = nameOfLine(mesh, w, i);

					if (!part || (!name.isEnd && isGone(name.line, name.piece, key, own.loss))) {
						put();
						continue;
					}

					const isWhole = part[0] === 0 && part[1] === 1;
					const a = isWhole ? seen[way[i - 1]] : drawnAt(between(from, to, part[0]));
					const b = isWhole ? seen[way[i]] : drawnAt(between(from, to, part[1]));
					const shown = insideOf([a[0], a[1]], [b[0], b[1]], window);

					if (!shown) {
						put();
						continue;
					}

					const sides = beside(way[i - 1], way[i]);
					const isOutline = !!sides && sides.front > 0 && sides.back > 0;
					const lit = sides ? sides.lit / (sides.front + sides.back) : 0;
					const heavy =
						((isOutline ? own.outlineWidth : 1) *
							lerp(1, clamp(0.95 - lit * 1.15, 0.12, 1.8), own.shade)) /
						heaviest;
					// Echoes lie behind all of it.
					const hidden =
						echo === 0
							? mesh.isClosed && sides && sides.front === 0
								? [[0, 1]]
								: hiding.hiddenIn(a, b)
							: hiding.hiddenIn([a[0], a[1], 1e-6], [b[0], b[1], 1e-6]);
					const stretch = (start: number, end: number, strength: number) => {
						const [low, high] = [Math.max(start, shown[0]), Math.min(end, shown[1])];

						if (high - low < 1e-6 || strength <= 0) {
							put();

							return;
						}

						const spot = (t: number): TSeen => [
							lerp(a[0], b[0], t),
							lerp(a[1], b[1], t),
							lerp(a[2], b[2], t),
						];
						const [first, last] = [spot(low), spot(high)];
						const long = Math.hypot(last[0] - first[0], last[1] - first[1]);
						const pieces = clamp(
							Math.ceil(
								Math.max(
									shakes > 0 || isDry ? long / step : 1,
									Math.abs(farOf(first[2]) - farOf(last[2])) * LEVELS * own.fade,
									own.coloredBy === "height" ? (Math.abs(first[1] - last[1]) / height) * RAMP : 1,
								),
							),
							1,
							60,
						);

						for (let k = 0; k < pieces; k++) {
							const [t0, t1] = [k / pieces, (k + 1) / pieces].map((t) => lerp(low, high, t));
							const middle = spot((t0 + t1) / 2);
							const far = farOf(middle[2]);
							const level = levelOf(strength * (1 - own.fade * dims * far ** 1.25));
							const paint = paintAt(middle);

							if (level === 0) {
								put();
								continue;
							}

							const pointAt = (t: number) => {
								const [x, y, near] = spot(t);
								const along = name.along - 1 + t;
								const from = Math.abs(along / (name.turn ?? way.length - 1) - dryAt);
								const dry = isDry
									? clamp(
											(name.turn ? Math.min(from, 1 - from) : from) * 3.2,
											lerp(0.6, 0.1, own.wear),
											1,
										)
									: 1;
								const worn = (1 - own.wear * 0.45 * off) * dry;
								const [across, down] = [3.91, 2.99].map(
									(pace) => along * wholeWaves(pace, name.turn) + off * 40,
								);

								return {
									at: [
										x + asides[paint][0] + Math.sin(across) * shakes,
										y + asides[paint][1] + Math.cos(down + dryAt * 9) * shakes,
									] as TVec,
									share: clamp(heavy * worn * (1 - own.thinning * 0.88 * farOf(near)), 0.02, 1),
								};
							};

							if (!run || run.level !== level || run.paint !== paint) {
								put();
								const start = pointAt(t0);
								run = { spots: [start.at], shares: [start.share], level, paint };
							}

							const end = pointAt(t1);
							run.spots.push(end.at);
							run.shares.push(end.share);
						}
					};
					let at = 0;

					for (const [start, end] of hidden) {
						if (start > at) {
							stretch(at, start, share);
						}

						stretch(start, end, share * own.behind);
						at = end;
					}

					if (at < 1) {
						stretch(at, 1, share);
					}

					if (!isWhole) {
						put();
					}
				}

				put();
			}

			if (own.pointSize > 0) {
				const used = new Set(mesh.ways.flat());

				for (const i of used) {
					if (placed[i][2] >= nearest) {
						continue;
					}

					const spot = seen[i];
					const isHidden = hiding.hides(echo === 0 ? spot : [spot[0], spot[1], 1e-6]);
					const far = farOf(spot[2]);
					const level = levelOf(
						share * (isHidden ? own.behind : 1) * (1 - own.fade * dims * far ** 1.25),
					);

					if (level > 0) {
						const paint = paintAt(spot);
						pen.dots(
							[
								{
									at: [spot[0] + asides[paint][0], spot[1] + asides[paint][1]],
									share: Math.max(1 - own.thinning * 0.88 * far, 1 / dotSizes),
								},
							],
							dotOf(paint, level),
						);
					}
				}
			}
		}
	};

	pen.through(window);

	for (let echo = own.echoCount; echo > 0; echo--) {
		drawIn(placedAll(fineness, own.echoTurn * echo), echo);
	}

	drawIn(stood, 0);

	return {
		shapes: [backdropOf({ box, colors: [ground, ...colors.slice(1)] }, group.id), ...pen.shapes()],
		groups: [group],
	};
};
