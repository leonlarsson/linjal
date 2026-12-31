import { mixColors } from "#/lib/color";
import { mod } from "#/lib/math";

import { spreadOut } from "./gradientColors";
import type { TGradient } from "./gradientSchema";
import { keptIn, roundKept } from "./keptColors";

/** The colors of a clear sky at some hours of the day, each from the darkest to the lightest. */
export const DAY = [
	{ hour: 0, colors: "02030d 0a1240 1d2b7a 3f55b8 8ea2e6 e6ecff" },
	{ hour: 4, colors: "050516 1a1650 43318f 8a55b0 e08fb8 ffe2d6" },
	{ hour: 6, colors: "151040 4a2a86 a8458f f27a7a ffb98a fff0cf" },
	{ hour: 8, colors: "12306e 2f6fc4 74b2ee b9dcf5 ffe0b8 fff8ea" },
	{ hour: 12, colors: "0a3f9c 1673dc 45a8f5 93d3fb d6f0fd ffffff" },
	{ hour: 16, colors: "123a7a 2f7cc0 7dbbdc d6dcc8 ffdf9e fff6dc" },
	{ hour: 18.5, colors: "2a1238 7a2350 d4453f ff8038 ffc257 fff0b8" },
	{ hour: 20, colors: "0b0a2e 331a6e 8a2a86 e04f7c ff9a76 ffe2c2" },
	{ hour: 22, colors: "04040f 121243 35318c 6f5cc8 c09ae8 f6e8ff" },
].map(({ hour, colors }) => ({ hour, colors: colors.split(" ").map((one) => `#${one}`) }));

/** The sky's colors at an hour, 0 to 24, on their way from those before to those after. */
export const skyAt = (hour: number) => {
	const at = mod(hour, 24);
	const next = DAY.findIndex((one) => one.hour > at);
	const from = DAY.at(next - 1) ?? DAY[0];
	const to = DAY.at(next) ?? DAY[0];
	const span = mod(to.hour - from.hour, 24);
	const by = mod(at - from.hour, 24) / span;

	return spreadOut(from.colors.map((color, i) => mixColors(color, to.colors[i], by)));
};

/** The same for a gradient that keeps some colors of its own. */
export const skyFor = (gradient: Pick<TGradient, "colors">, hour: number) =>
	roundKept(skyAt(hour), keptIn(gradient));

/** The time on whoever's clock it is, in hours. */
export const hourOf = (moment: Date) => moment.getHours() + moment.getMinutes() / 60;

/** One that follows the day in the colors of an hour, all of its loop too; any other as it is. */
export const atHour = (gradient: TGradient, hour: number): TGradient => {
	if (!gradient.followsDay) {
		return gradient;
	}

	const colors = skyFor(gradient, hour);

	return { ...gradient, colors, others: gradient.others.map((one) => ({ ...one, colors })) };
};
