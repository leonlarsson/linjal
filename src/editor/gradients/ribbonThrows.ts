import { MOST_PATH, type TGradientRibbon } from "#/doc/gradients/gradientSchema";
import {
	chanceBetween,
	degToRad,
	distance,
	hundredths,
	lerp,
	rotate,
	TAU,
	type TChance,
	type TVec,
	thousandths,
} from "#/lib/math";

type TRibbon = Omit<TGradientRibbon, "id" | "text">;

/** How long and how high half the picture is, along its longer side, in its own units. */
interface IRoom {
	half: TVec;
}

/** How far apart the places of a thrown ribbon are. */
const A_STEP = 0.09;
/** How finely a curve is measured first. */
const FINE = 400;

/** A curve through places as far from each other all along, however fast it goes. */
const evenly = (curve: (by: number) => TVec, isClosed = false): TVec[] => {
	const fine = Array.from({ length: FINE + 1 }, (_, i) => curve(i / FINE));
	const far = [0];

	for (let i = 1; i < fine.length; i++) {
		far.push(far[i - 1] + distance(fine[i - 1], fine[i]));
	}

	const spans = Math.min(Math.max(Math.round(far[FINE] / A_STEP), 6), MOST_PATH - 1);

	return Array.from({ length: isClosed ? spans : spans + 1 }, (_, i) => {
		const at = far.findIndex((one) => one >= (far[FINE] * i) / spans - 1e-9);
		const [x, y] = fine[at < 0 ? FINE : at];

		return [thousandths(x), thousandths(y)];
	});
};

const turnedBy = (degrees: number, curve: (by: number) => TVec) => (by: number) =>
	rotate(curve(by), degToRad(degrees));

/** What a ribbon can be, each from chance alone, across a picture that's wider than it's tall. */
const FIGURES: ((chance: TChance, room: IRoom) => TRibbon[])[] = [
	// A knot: it goes round twice or three times, and in and out on the way.
	(chance, { half }) => {
		const [rounds, bows] = [
			[2, 3],
			[2, 5],
			[3, 4],
		][Math.floor(chance() * 3)];
		const size = half[1] * chanceBetween(chance, 0.6, 0.8);
		const deep = { 3: 0.52, 5: 0.3, 4: 0.5 }[bows] ?? 0.4;
		const wide = chanceBetween(chance, 1, 1.35);
		const path = evenly(
			turnedBy(chance() * 360, (by) => {
				const angle = by * TAU * rounds;
				const far = size * (1 + deep * Math.cos((bows * angle) / rounds));

				return [Math.cos(angle) * far * wide, Math.sin(angle) * far];
			}),
			true,
		);
		const width = size * chanceBetween(chance, 0.13, 0.2) * (rounds === 3 || bows === 5 ? 0.75 : 1);

		return [
			{ path, isClosed: true, width, tone: chanceBetween(chance, 0.3, 0.75), twist: chance() },
		];
	},
	// An eight lying down, or three bows in a row.
	(chance, { half }) => {
		const bows = chance() < 0.65 ? 2 : 3;
		const [long, high] = [
			half[0] * chanceBetween(chance, 0.6, 0.78),
			half[1] * chanceBetween(chance, 0.4, 0.62),
		];
		const path = evenly(
			turnedBy(chanceBetween(chance, -24, 24), (by) => [
				long * Math.sin(by * TAU + (bows === 3 ? 0.5 : 0)),
				high * Math.sin(by * TAU * bows),
			]),
			true,
		);

		return [
			{
				path,
				isClosed: true,
				width: chanceBetween(chance, 0.1, 0.19) * (bows === 3 ? 0.75 : 1),
				tone: chanceBetween(chance, 0.3, 0.75),
				twist: chance(),
			},
		];
	},
	// Loops on the way from one side to the other.
	(chance, { half }) => {
		const loops = 2 + Math.floor(chance() * 4);
		const size = (half[0] / loops) * chanceBetween(chance, 0.62, 0.85);
		const [rise, begin] = [chanceBetween(chance, -0.3, 0.3), chance() * TAU];
		const path = evenly((by) => {
			const angle = begin + by * TAU * (loops + 0.6);

			return [
				lerp(-1.25, 1.25, by) * half[0] + Math.sin(angle) * size,
				rise * lerp(-1, 1, by) + Math.cos(angle) * size * lerp(0.9, 1.25, by),
			];
		});

		return [
			{
				path,
				isClosed: false,
				width: size * chanceBetween(chance, 0.2, 0.34),
				tone: chanceBetween(chance, 0.3, 0.75),
				twist: chance(),
			},
		];
	},
	// Two to four waves over and under each other.
	(chance, { half }) => {
		const count = 2 + Math.floor(chance() * 3);
		const slant = chanceBetween(chance, -28, 28);

		return Array.from({ length: count }, (_, i) => {
			const [high, long, begin] = [
				half[1] * chanceBetween(chance, 0.28, 0.55),
				chanceBetween(chance, 0.8, 1.5),
				TAU * (i / count + chance() * 0.2),
			];

			return {
				path: evenly(
					turnedBy(slant, (by) => [
						lerp(-1.45, 1.45, by) * half[0],
						high * Math.sin(begin + by * TAU * long),
					]),
				),
				isClosed: false,
				width: chanceBetween(chance, 0.07, 0.26),
				tone: lerp(0.2, 0.85, (i + 0.5 * chance()) / (count - 0.5)),
				twist: chanceBetween(chance, 0.2, 1),
			};
		});
	},
	// One so wide that it fills most of the picture.
	(chance, { half }) => {
		const [high, long, begin] = [
			half[1] * chanceBetween(chance, 0.4, 0.75),
			chanceBetween(chance, 0.7, 1.15),
			chance() * TAU,
		];
		const path = evenly(
			turnedBy(chanceBetween(chance, -30, 30), (by) => [
				lerp(-1.6, 1.6, by) * half[0],
				high * Math.sin(begin + by * TAU * long),
			]),
		);

		return [
			{
				path,
				isClosed: false,
				width: chanceBetween(chance, 0.36, 0.6),
				tone: chanceBetween(chance, 0.35, 0.7),
				twist: chanceBetween(chance, 0.3, 0.9),
			},
		];
	},
	// A spiral, out from its middle.
	(chance, { half }) => {
		const rounds = chanceBetween(chance, 1.8, 2.7);
		const width = (half[1] / rounds) * chanceBetween(chance, 0.22, 0.36);
		const way = chance() < 0.5 ? 1 : -1;
		const path = evenly(
			turnedBy(chance() * 360, (by) => {
				const [far, angle] = [lerp(0.1, 1.05, by) * half[1], by * TAU * rounds * way];

				return [Math.cos(angle) * far, Math.sin(angle) * far];
			}),
		);

		return [
			{
				path,
				isClosed: false,
				width,
				tone: chanceBetween(chance, 0.35, 0.8),
				twist: chanceBetween(chance, 0.2, 0.8),
			},
		];
	},
	// Rings of different sizes, each through the next. The last, and picked half as often as the rest.
	(chance, { half }) => {
		const count = chance() < 0.4 ? 3 : 2;
		const size = (half[0] * 1.05) / (count + 0.5);
		const [slant, first] = [chanceBetween(chance, -30, 30), chanceBetween(chance, 0.2, 0.4)];
		const width = size * chanceBetween(chance, 0.14, 0.26);
		const sizes = Array.from({ length: count }, () => size * chanceBetween(chance, 0.72, 1.2));
		let x = -size * (count - 1) * 0.72;

		return sizes.map((own, i) => {
			const y = size * chanceBetween(chance, -0.25, 0.25);
			const at = x;
			x += (own + (sizes[i + 1] ?? 0)) * 0.72;

			return {
				path: evenly(
					turnedBy(slant, (by) => [at + Math.cos(by * TAU) * own, y + Math.sin(by * TAU) * own]),
					true,
				),
				isClosed: true,
				width,
				tone: first + (i * 0.5) / count,
				twist: chanceBetween(chance, 0.2, 0.7),
			};
		});
	},
];

/** Ribbons for a picture so many units to each side of its middle. */
export const thrownRibbons = (chance: TChance, [across, up]: TVec): TGradientRibbon[] => {
	const isTall = up > across;
	const figure = FIGURES[Math.floor(chance() * (FIGURES.length - 0.5))];

	return figure(chance, { half: isTall ? [up, across] : [across, up] }).map(
		({ path, width, tone, twist, isClosed }, i) => ({
			id: `r${i + 1}`,
			path: isTall ? path.map(([x, y]): TVec => [-y, x]) : path,
			isClosed,
			text: "",
			width: thousandths(width),
			tone: hundredths(tone),
			twist: hundredths(twist),
		}),
	);
};
