import { gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { labOf } from "#/lib/color";
import { colorWordsOf } from "#/lib/colorWords";
import { listed } from "#/lib/words";

import { lookOf } from "./readyFound";
import { type IReadyGradient, READY_GRADIENTS, SMOOTH_GRADIENTS } from "./readyGradients";

/* Every ready-made gradient has an address, `/gradients/examples/<id>`, which shows it to be looked at. */

const MOST_COLORS_SAID = 4;

export const readyOf = (id: string) => READY_GRADIENTS.find((one) => one.id === id.toLowerCase());

export const addressOfReady = ({ id }: Pick<IReadyGradient, "id">) => `/gradients/examples/${id}`;

/** What a page of one says of itself where a link to it is shown. */
export const wordsOfReadyPage = (ready: IReadyGradient) => {
	const { name, gradient } = ready;
	const colors = listed(
		colorWordsOf(gradient.colors.map(({ color }) => color)).slice(0, MOST_COLORS_SAID),
	);
	const word = lookOf(ready)?.word ?? gradientShapeOf(gradient.shape).name;

	return {
		title: `${name}, a free gradient`,
		description: `${word} gradient in ${colors}. Save it in any size as PNG, video or GIF for a wallpaper or a background, or make your own from it.`,
		// The picture its tiles have: one more of each would be as much again to keep and to send.
		image: {
			path: `/gradients/${ready.id}.webp`,
			size: { width: 640, height: 400 },
			alt: `${word} gradient in ${colors}`,
		},
	};
};

/** The ones before and after one, going round: of those it was found among, or else of all. */
export const readyBeside = (ready: IReadyGradient, among: IReadyGradient[]) => {
	const all = among.includes(ready)
		? among
		: ready.isExtra
			? READY_GRADIENTS.filter(({ isExtra }) => isExtra)
			: SMOOTH_GRADIENTS;
	const at = all.indexOf(ready);

	return { previous: all[(at + all.length - 1) % all.length], next: all[(at + 1) % all.length] };
};

const farApart = (one: IReadyGradient, other: IReadyGradient) => {
	const [these, those] = [one, other].map(({ gradient }) =>
		gradient.colors.map(({ color }) => labOf(color)),
	);
	const nearest = these.map(([l, a, b]) =>
		Math.min(...those.map(([L, A, B]) => Math.hypot(l - L, a - A, b - B))),
	);

	return nearest.reduce((sum, far) => sum + far, 0) / nearest.length;
};

/** Others of the same look, those nearest to it in color first. */
export const readyLike = (ready: IReadyGradient, count: number) => {
	const look = lookOf(ready);

	return READY_GRADIENTS.filter(
		(one) => one !== ready && one.isExtra === ready.isExtra && lookOf(one) === look,
	)
		.map((one) => ({ one, far: farApart(ready, one) }))
		.sort((a, b) => a.far - b.far)
		.slice(0, count)
		.map(({ one }) => one);
};
