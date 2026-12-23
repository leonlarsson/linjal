import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { buildDisplayList } from "#/doc/displayList";
import { PATTERN_KINDS, randomPattern } from "#/doc/patterns";
import { type IPatternExample, PATTERN_EXAMPLES } from "#/editor/patternExamples";
import {
	DEFAULT_GRID,
	docOfPicture,
	type IPatternPicture,
	patternToLink,
} from "#/editor/patternLink";
import { drawDisplayList, renderToCanvas } from "#/render/drawCanvas";
import { usePatternList } from "#/render/usePatternList";

import { Button, IconButton } from "./kit";
import { usePatternPlayback } from "./usePatternPlayback";

import styles from "./PatternsFeature.module.css";

/** The size a pattern picked here opens at on the patterns page. */
const OPENED = { width: 1920, height: 1080 };

/** A tile's own size, in px, and how much finer it's drawn than shown. */
const TILE = { width: 320, height: 180, scale: 2 };

/** The patterns shown first: throws that came out well, of kinds unlike one another. */
const FIRST_SEEDS = [95, 473, 24, 44, 37];

/** The moving example after them, picked for how plainly it moves at a tile's size. */
const FIRST_EXAMPLE = PATTERN_EXAMPLES.find((one) => one.id === "vortex") ?? PATTERN_EXAMPLES[0];

const pictureOf = (seed: number): IPatternPicture => ({
	settings: randomPattern(seed),
	grid: DEFAULT_GRID,
	...OPENED,
});

const openOnPatternsPage = (picture?: IPatternPicture) =>
	window.location.assign(picture ? `/patterns#${patternToLink(picture)}` : "/patterns");

interface ITileProps {
	label: string;
	name: string;
	/** What it opens on the patterns page. */
	picture: IPatternPicture;
	children: ReactNode;
}

/** A pattern as a picture to click, its name under it: it opens on the patterns page as it is here. */
const Tile = ({ label, name, picture, children }: ITileProps) => (
	<button
		type="button"
		className={styles.tile}
		aria-label={label}
		onClick={() => openOnPatternsPage(picture)}
	>
		{children}

		<span className={styles.kind}>{name}</span>
	</button>
);

/** A still pattern, thrown from a seed. */
const PatternTile = ({ seed }: { seed: number }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const picture = pictureOf(seed);
	const name = PATTERN_KINDS.find((kind) => kind.id === picture.settings.kind)?.name ?? "Pattern";
	useEffect(() => {
		// After the page has shown, one tile to a task, so the page answers while they draw.
		const timer = window.setTimeout(() => {
			const doc = docOfPicture(pictureOf(seed));
			const drawn = renderToCanvas(buildDisplayList(doc, 0), (TILE.width * TILE.scale) / doc.width);
			const shown = canvas.current;
			if (shown) {
				shown.width = drawn.width;
				shown.height = drawn.height;
				shown.getContext("2d")?.drawImage(drawn, 0, 0);
			}
		}, 0);
		return () => window.clearTimeout(timer);
	}, [seed]);
	return (
		<Tile label={`Open this ${name.toLowerCase()} pattern`} name={name} picture={picture}>
			<canvas ref={canvas} className={styles.picture} />
		</Tile>
	);
};

/** A moving example as a tile, playing, unless the system asks for less motion. */
const MovingTile = ({ example }: { example: IPatternExample }) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const picture = useMemo(
		() => ({
			settings: example.settings,
			motion: example.motion,
			grid: DEFAULT_GRID,
			...OPENED,
		}),
		[example],
	);
	const [playsAtOnce] = useState(
		() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
	);
	const { shownPicture, loop } = usePatternPlayback(picture, playsAtOnce);
	const list = usePatternList(shownPicture, loop);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");
		if (ctx && list) {
			const scale = (TILE.width * TILE.scale) / OPENED.width;
			drawDisplayList(ctx, list, [scale, 0, 0, scale, 0, 0], { clipsToArtboard: true });
		}
	}, [list]);
	return (
		<Tile label={`Open this moving ${example.name} pattern`} name={example.name} picture={picture}>
			<canvas
				ref={canvas}
				className={styles.picture}
				width={TILE.width * TILE.scale}
				height={TILE.height * TILE.scale}
			/>
		</Tile>
	);
};

/**
 * The pattern generator, put forward on the start page: what it is, a way in, and a row of
 * patterns thrown at random, then one that moves, each of which opens on the patterns page as
 * it's shown here.
 */
export const PatternsFeature = () => {
	const [seeds, setSeeds] = useState(FIRST_SEEDS);
	const [example, setExample] = useState(FIRST_EXAMPLE);
	const showOthers = () => {
		setSeeds(seeds.map(() => Math.floor(Math.random() * 1_000_000) + FIRST_SEEDS.length));
		const others = PATTERN_EXAMPLES.filter((one) => one !== example);
		setExample(others[Math.floor(Math.random() * others.length)]);
	};
	return (
		<section className={styles.feature} aria-label="Pattern generator">
			<div className={styles.head}>
				<div className={styles.words}>
					<h2 className={styles.title}>Pattern generator</h2>

					<p className={styles.about}>
						Backgrounds and wallpapers from a few settings, in {PATTERN_KINDS.length} kinds and your
						own colors, at any size. Save one as PNG or SVG, or open it in the editor.
					</p>
				</div>

				<div className={styles.actions}>
					<IconButton icon="dice" label="Show other patterns" onClick={showOthers} />

					<Button onClick={() => openOnPatternsPage()}>Open pattern generator</Button>
				</div>
			</div>

			<div className={styles.tiles}>
				{seeds.map((seed, index) => (
					// By place: a new throw draws into the tile that's there.
					// biome-ignore lint/suspicious/noArrayIndexKey: the tiles never change places
					<PatternTile key={index} seed={seed} />
				))}

				<MovingTile key={example.id} example={example} />
			</div>
		</section>
	);
};
