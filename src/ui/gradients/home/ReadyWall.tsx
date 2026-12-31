import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { gradientShapeOf, SMOOTH_SHAPES } from "#/doc/gradients/gradientShapes";
import { WALL_GRADIENTS } from "#/editor/gradients/heroGradients";
import { foundBy, READY_GROUPS, wordsOfReady } from "#/editor/gradients/readyFound";
import {
	type IReadyGradient,
	nameOfGradient,
	SMOOTH_GRADIENTS,
} from "#/editor/gradients/readyGradients";
import { SMOOTH_LOOPS } from "#/editor/gradients/readyLoops";
import { useSavedGradients } from "#/editor/gradients/savedGradients";

import { Button, SearchField } from "../../kit";
import { NoneFound } from "../../shell/NoneFound";
import { LoopPicture } from "../LoopPicture";
import { pictureOfReady, wallPictureOf } from "../readyPicture";
import { SmallGradient } from "../SmallGradient";

import styles from "./ReadyWall.module.css";

/** How many there are before all of them are asked for, which fill whole rows. */
const AT_FIRST = 28;
/** How many are in sight soon after the page is there, so they're fetched at once. */
const FIRST = 8;

/** Those saved in this browser, for whoever has some. */
export const SavedWall = () => {
	const saved = useSavedGradients((s) => s.saved);

	return (
		saved.length > 0 && (
			<section className={styles.wall} aria-labelledby="saved">
				<div className={styles.head}>
					<h2 id="saved" className={styles.title}>
						Saved
					</h2>

					<span className={styles.about}>{saved.length}</span>
				</div>

				<ul className={styles.tiles} data-loops="">
					{saved.map(({ id, link, gradient }) => (
						<li key={id}>
							<Link to="/gradients/editor" hash={link} className={styles.tile} draggable={false}>
								<span className={styles.picture}>
									<SmallGradient gradient={gradient} width={400} height={250} />
								</span>

								<span className={styles.name}>{nameOfGradient(gradient)}</span>
							</Link>
						</li>
					))}
				</ul>
			</section>
		)
	);
};

/** Every ready-made loop of those, each a way into the editor with it. */
export const LoopWall = () => (
	<section className={styles.wall} aria-labelledby="loops">
		<div className={styles.head}>
			<h2 id="loops" className={styles.title}>
				Loops
			</h2>

			<span className={styles.about}>{SMOOTH_LOOPS.length}</span>
		</div>

		<ul className={styles.tiles} data-loops="">
			{SMOOTH_LOOPS.map(({ id, name, through }) => (
				<li key={id}>
					<Link to="/gradients/editor" hash={id} className={styles.tile} draggable={false}>
						<span className={styles.picture}>
							<LoopPicture through={through} />
						</span>

						<span className={styles.name}>{name}</span>
					</Link>
				</li>
			))}
		</ul>
	</section>
);

/** Which of them can be shown: all, those with something over them, or those of one shape. */
const CHOICES: { id: string; name: string; has: (ready: IReadyGradient) => boolean }[] = [
	...READY_GROUPS.filter(({ id }) => id !== "extras"),
	...SMOOTH_SHAPES.map(({ id, name }) => ({
		id,
		name,
		has: ({ gradient }: IReadyGradient) => gradient.shape === id,
	})),
];

/** Every ready-made one of flowing color, each a way into the editor with it. */
export const ReadyWall = () => {
	const [choice, setChoice] = useState(CHOICES[0]);
	const [query, setQuery] = useState("");
	const chosen = SMOOTH_GRADIENTS.filter(choice.has);
	const [isWhole, setIsWhole] = useState(false);
	const found = foundBy(chosen, wordsOfReady, query);
	const isCut = !isWhole && found.length === SMOOTH_GRADIENTS.length;
	const shown = isCut ? found.slice(0, AT_FIRST) : found;
	const isLarge = (id: string) => shown.length > 6 && WALL_GRADIENTS.includes(id);

	return (
		<section className={styles.wall} aria-labelledby="ready">
			<div className={styles.head}>
				<h2 id="ready" className={styles.title}>
					Examples
				</h2>

				<span className={styles.about}>{SMOOTH_GRADIENTS.length}</span>

				<div className={styles.search}>
					<SearchField
						isBoxed
						size="lg"
						label="Search the gradients"
						placeholder="Name, shape or color"
						value={query}
						note={`${found.length} of ${chosen.length}`}
						onChange={setQuery}
					/>
				</div>
			</div>

			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields. */}
			<div className={styles.shapes} role="group" aria-label="Shape">
				{CHOICES.map((one) => (
					<Button
						key={one.id}
						variant={one === choice ? "solid" : "ghost"}
						isActive={one === choice}
						onClick={() => setChoice(one)}
					>
						{one.name}
					</Button>
				))}
			</div>

			<ul className={styles.tiles}>
				{shown.map(({ id, name, gradient }, i) => (
					<li key={id} data-large={isLarge(id) || undefined}>
						<Link to="/gradients/editor" hash={id} className={styles.tile} draggable={false}>
							<img
								className={styles.picture}
								src={pictureOfReady(id)}
								{...(isLarge(id) && {
									srcSet: `${pictureOfReady(id)} 640w, ${wallPictureOf(id)} 1600w`,
									sizes: "(max-width: 760px) 100vw, (max-width: 1100px) 67vw, 50vw",
								})}
								width={640}
								height={400}
								alt={`${name}: ${gradientShapeOf(gradient.shape).line.toLowerCase()}`}
								loading={i < FIRST ? undefined : "lazy"}
								decoding="async"
								draggable={false}
							/>

							<span className={styles.name}>{name}</span>
						</Link>
					</li>
				))}
			</ul>

			{isCut && (
				<div className={styles.more}>
					<Button size="xl" variant="soft" onClick={() => setIsWhole(true)}>
						Show all {found.length}
					</Button>
				</div>
			)}

			{shown.length === 0 && (
				<NoneFound
					things="gradients"
					onShowAll={() => {
						setQuery("");
						setChoice(CHOICES[0]);
					}}
				/>
			)}
		</section>
	);
};
