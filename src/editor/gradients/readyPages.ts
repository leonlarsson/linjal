import { gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { labOf } from "#/lib/color";
import { colorWordsOf } from "#/lib/colorWords";
import type { IPreviewImage } from "#/lib/head";
import { listed } from "#/lib/words";

import { lookOf } from "./readyFound";
import { type IReadyGradient, READY_GRADIENTS } from "./readyGradients";
import { type IReadyLoop, READY_LOOPS } from "./readyLoops";

/* Every ready-made gradient and loop has an address, `/gradients/<id>`, which shows it to be looked at. */

const MOST_COLORS_SAID = 4;

/** One of either: a loop says which gradients it goes through. */
export type TReady = IReadyGradient & Partial<Pick<IReadyLoop, "through">>;

const gradientOf = (id: string) => READY_GRADIENTS.find((one) => one.id === id);

export const readyOf = (id: string): TReady | undefined => {
	const wanted = id.toLowerCase();

	return gradientOf(wanted) ?? READY_LOOPS.find((one) => one.id === wanted);
};

/** The gradients a loop goes through. */
export const gradientsIn = ({ through = [] }: TReady) =>
	through.flatMap((id) => gradientOf(id) ?? []);

export const addressOfReady = ({ id }: Pick<IReadyGradient, "id">) => `/gradients/${id}`;

interface IWordsOfPage {
	title: string;
	description: string;
	image: IPreviewImage;
}

/** What a page of one says of itself where a link to it is shown. */
export const wordsOfReadyPage = (ready: TReady): IWordsOfPage => {
	const { name, gradient } = ready;
	const within = gradientsIn(ready);

	if (within.length > 0) {
		return {
			title: `${name}, a free gradient loop`,
			description: `A loop through ${listed(within.map((one) => one.name))}. Save it in any size as video or GIF for a wallpaper or a background, or make your own from it.`,
			image: {
				path: `/og-gradients/${ready.id}.jpg`,
				alt: `${listed(within.map((one) => one.name))}, side by side`,
			},
		};
	}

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

/** The ones before and after one, going round: of those it was found among, or else of its kind. */
export const readyBeside = (ready: TReady, among: TReady[]) => {
	const ofItsKind: TReady[] = ready.through ? READY_LOOPS : READY_GRADIENTS;
	const all = among.includes(ready)
		? among
		: ofItsKind.filter(({ isExtra }) => isExtra === ready.isExtra);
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
