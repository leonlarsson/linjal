import { lerp, mod } from "#/lib/math";

/** How light everything is at an hour, from 0 (a set's darkest color) to 1 (its lightest). */
export interface IHour {
	/** The sky at the top of the picture and at the horizon. */
	top: number;
	low: number;
	/** The land nearest and farthest, and how much lighter it is where the light falls. */
	near: number;
	far: number;
	lit: number;
	/** How bright land with colors of its own is. */
	bright: number;
	/** The tops of the clouds and their undersides. */
	cloud: number;
	belly: number;
	/** How many of the stars are out. */
	stars: number;
	/** How far lamps are lit: windows are dark by day. */
	lamps: number;
}

const NIGHT: IHour = {
	top: 0,
	low: 0.36,
	near: 0,
	far: 0.2,
	lit: 0.2,
	bright: 0.42,
	cloud: 0.42,
	belly: 0.2,
	stars: 1,
	lamps: 1,
};
const DAWN: IHour = {
	top: 0.34,
	low: 0.98,
	near: 0.04,
	far: 0.62,
	lit: 0.24,
	bright: 0.72,
	cloud: 1,
	belly: 0.72,
	stars: 0.12,
	lamps: 1,
};
const DAY: IHour = {
	top: 0.5,
	low: 0.84,
	near: 0.12,
	far: 0.56,
	lit: 0.3,
	bright: 1,
	cloud: 1,
	belly: 0.78,
	stars: 0,
	lamps: 0,
};
const DUSK: IHour = {
	top: 0.02,
	low: 0.84,
	near: 0,
	far: 0.42,
	lit: 0.22,
	bright: 0.56,
	cloud: 0.94,
	belly: 0.6,
	stars: 0.45,
	lamps: 1,
};

/** The hours that look like one of those, and between which one turns into the next. */
const HOURS: [number, IHour][] = [
	[0, NIGHT],
	[4, NIGHT],
	[6, DAWN],
	[7, DAWN],
	[10, DAY],
	[15.5, DAY],
	[18.5, DUSK],
	[19.5, DUSK],
	[21.5, NIGHT],
	[24, NIGHT],
];

/** What a time of day looks like, going smoothly from one hour to the next and round at midnight. */
export const hourOf = (time: number): IHour => {
	const hour = time === 24 ? 24 : mod(time, 24);
	const next = Math.max(
		HOURS.findIndex(([at]) => at >= hour),
		1,
	);
	const [[from, a], [to, b]] = [HOURS[next - 1], HOURS[next]];
	const share = (hour - from) / (to - from);

	return Object.fromEntries(
		Object.keys(a).map((key) => [key, lerp(a[key as keyof IHour], b[key as keyof IHour], share)]),
	) as unknown as IHour;
};

/** Whether a moon is up and not the sun, where the hour says which. */
export const isMoonUp = (time: number) => time < 5 || time > 20.5;
