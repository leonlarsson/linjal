import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { mixColors } from "#/lib/color";

import type { IMode } from "./modes";
import { distanceOf, inkOn, TOLD_APART, tonesOf } from "./tones";

import styles from "./Signs.module.css";

/** What a mode does, in a few shapes that move when they're pointed at. */
const SIGNS = {
	overprint: (
		<>
			<circle cx="78" cy="78" r="58" />

			<circle cx="134" cy="92" r="58" />

			<circle cx="94" cy="136" r="58" />
		</>
	),
	explore: (
		<>
			<rect x="9" y="5" width="190" height="190" />

			<rect x="37" y="33" width="134" height="134" />

			<rect x="60" y="56" width="88" height="88" />

			<rect x="78" y="74" width="52" height="52" />

			<rect x="91" y="87" width="26" height="26" />
		</>
	),
	slice: (
		<>
			<path d="M22 128 A 84 84 0 0 1 150 24 Z" />

			<path d="M50 174 A 84 84 0 0 0 178 70 Z" />
		</>
	),
} satisfies Record<string, ReactNode>;

export type TSignId = keyof typeof SIGNS;

const Mode = ({ id, name, about }: Omit<IMode, "to">) => (
	<>
		<svg viewBox="0 0 200 200" className={styles.sign} aria-hidden="true" data-sign={id}>
			{SIGNS[id]}
		</svg>

		<span className={styles.name}>{name}</span>

		<span className={styles.about}>{about}</span>
	</>
);

/**
 * The modes as blocks of color along the foot of the first screen, each with its sign. One that
 * isn't open yet says so, and leads nowhere.
 */
export const Signs = ({ modes }: { modes: IMode[] }) => (
	<nav className={styles.signs} aria-label="More to do with patterns">
		{modes.map(({ to, ...mode }) =>
			to ? (
				<Link
					key={mode.id}
					to={to}
					className={styles.mode}
					aria-label={`${mode.name}: ${mode.about}`}
					draggable={false}
				>
					<Mode {...mode} />
				</Link>
			) : (
				<div key={mode.id} className={styles.mode} data-is-coming>
					<Mode {...mode} />

					<span className={styles.coming}>Coming soon</span>
				</div>
			),
		)}
	</nav>
);

const WORDS_LEAST = 4.5;

const isApart = (color: string, others: string[]) =>
	others.every((one) => distanceOf(color, one) > TOLD_APART);

/** A color as it is, or as little darker or lighter as makes it right. */
const darkOrLight = (color: string, isRight: (color: string) => boolean) => {
	for (let share = 0; share < 1; share += 0.05) {
		const found = ["#000000", "#ffffff"]
			.map((towards) => mixColors(color, towards, share))
			.find(isRight);
		if (found) {
			return found;
		}
	}
	return color;
};

/**
 * The signs' colors, by the names their styles have for them: three of the pattern's own that
 * aren't the wall's, which is their fourth, and on each block words that can be read there.
 */
export const signsPaint = (colors: string[], wall: string): Record<string, string> => {
	const { ground, blocks, dark, light } = tonesOf(colors);
	const found: string[] = [];
	for (const color of [light, ...blocks, ground, dark]) {
		if (isApart(color, [wall, ...found])) {
			found.push(color);
		}
	}
	const [first = light, second = darkOrLight(dark, (one) => isApart(one, [wall, first]))] = found;
	const third = found[2] ?? first;
	// The signs beside it are the second and the third: its outermost square is in neither's color.
	const frame = darkOrLight(dark, (one) => isApart(one, [second, third]));
	const wordsOn = (block: string) => inkOn(block, [dark, light], WORDS_LEAST);
	return {
		"--sign-one": first,
		"--sign-two": second,
		"--sign-three": third,
		"--on-sign-one": wordsOn(first),
		"--on-sign-two": wordsOn(second),
		"--on-sign-three": wordsOn(third),
		"--sign-dark": dark,
		"--sign-frame": frame,
	};
};
