import { useEffect, useRef, useState } from "react";

import { buildDisplayList } from "#/doc/displayList";
import { PATTERN_KINDS, randomPattern } from "#/doc/patterns";
import {
	DEFAULT_GRID,
	docOfPicture,
	type IPatternPicture,
	patternToLink,
} from "#/editor/patternLink";
import { renderToCanvas } from "#/render/drawCanvas";

import { Button, IconButton } from "./kit";

import styles from "./PatternsFeature.module.css";

/** The size a pattern picked here opens at on the patterns page. */
const OPENED = { width: 1920, height: 1080 };

/** A tile's own size, in px, and how much finer it's drawn than shown. */
const TILE = { width: 320, height: 180, scale: 2 };

/** The patterns shown first: throws that came out well, of kinds unlike one another. */
const FIRST_SEEDS = [6, 22, 45, 35, 31, 26];

const pictureOf = (seed: number): IPatternPicture => ({
	settings: randomPattern(seed),
	grid: DEFAULT_GRID,
	...OPENED,
});

const openOnPatternsPage = (picture?: IPatternPicture) =>
	window.location.assign(picture ? `/patterns#${patternToLink(picture)}` : "/patterns");

/** One pattern as a picture to click: it opens on the patterns page as it is here. */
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
		<button
			type="button"
			className={styles.tile}
			aria-label={`Open this ${name.toLowerCase()} pattern`}
			onClick={() => openOnPatternsPage(picture)}
		>
			<canvas ref={canvas} className={styles.picture} />

			<span className={styles.kind}>{name}</span>
		</button>
	);
};

/**
 * The pattern generator, put forward on the start page: what it is, a way in, and a row of
 * patterns thrown at random, each of which opens on the patterns page as it's shown here.
 */
export const PatternsFeature = () => {
	const [seeds, setSeeds] = useState(FIRST_SEEDS);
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
					<IconButton
						icon="dice"
						label="Show other patterns"
						onClick={() =>
							setSeeds(seeds.map(() => Math.floor(Math.random() * 1_000_000) + FIRST_SEEDS.length))
						}
					/>

					<Button onClick={() => openOnPatternsPage()}>Open pattern generator</Button>
				</div>
			</div>

			<div className={styles.tiles}>
				{seeds.map((seed, index) => (
					// By place: a new throw draws into the tile that's there.
					// biome-ignore lint/suspicious/noArrayIndexKey: the tiles never change places
					<PatternTile key={index} seed={seed} />
				))}
			</div>
		</section>
	);
};
