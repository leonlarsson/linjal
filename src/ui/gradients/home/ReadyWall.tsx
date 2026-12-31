import { Link, useHydrated } from "@tanstack/react-router";
import { useLayoutEffect, useRef } from "react";

import { gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { WALL_GRADIENTS } from "#/editor/gradients/heroes";
import { foundBy, wordsOfReady } from "#/editor/gradients/readyFound";
import { nameOfGradient, SMOOTH_GRADIENTS } from "#/editor/gradients/readyGradients";
import { SMOOTH_LOOPS } from "#/editor/gradients/readyLoops";
import { useSavedGradients } from "#/editor/gradients/savedGradients";

import { Button, PageButton, SearchField, Unseen } from "../../kit";
import { useExampleKeys } from "../../patterns/examples/useExampleKeys";
import { NoneFound } from "../../shell/NoneFound";
import { LoopPicture } from "../LoopPicture";
import { pictureOfReady, wallPictureOf } from "../readyPicture";
import { SmallGradient } from "../SmallGradient";

import { type IGradientsSearch, LOOK_CHOICES, useGradientsWall } from "./useGradientsWall";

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

interface IReadyWallProps {
	/** What the address looks for among all of them, or nothing while only a few are out. */
	search?: IGradientsSearch;
}

/**
 * The ready-made ones of flowing color, each a way into the editor with it.
 * A few rows of them, until all are asked for or something is looked for.
 */
export const ReadyWall = ({ search }: IReadyWallProps) => {
	const { isOpen, lookedFor, look } = useGradientsWall(search);
	const { look: choice, query } = lookedFor;
	const chosen = SMOOTH_GRADIENTS.filter(choice.has);
	const found = foundBy(chosen, wordsOfReady, query);
	const isCut = !isOpen && found.length === SMOOTH_GRADIENTS.length;
	const shown = isCut ? found.slice(0, AT_FIRST) : found;
	const looks = useRef<HTMLDivElement>(null);
	const list = useRef<HTMLUListElement>(null);
	const field = useRef<HTMLInputElement>(null);
	const { stopId, onStop } = useExampleKeys({
		wall: list,
		search: field,
		shown,
		enabled: isOpen,
	});
	// Before the scripts run the arrow keys do nothing, so each is a stop of its own.
	const hasKeys = useHydrated() && isOpen;
	useLayoutEffect(() => {
		// On a phone the looks are a row to swipe, and the one the address asks for may be out of sight.
		const row = looks.current;
		const chosen = row?.querySelector<HTMLElement>("[aria-pressed=true]");

		if (row && chosen) {
			const { left, width } = chosen.getBoundingClientRect();
			row.scrollLeft += left + width / 2 - row.getBoundingClientRect().left - row.clientWidth / 2;
		}
	}, []);
	const isLarge = (id: string) => shown.length > 6 && WALL_GRADIENTS.includes(id);

	return (
		<section className={styles.wall} aria-labelledby="examples">
			<div className={styles.head}>
				<h2 id="examples" className={styles.title}>
					Examples
				</h2>

				<span className={styles.about}>{SMOOTH_GRADIENTS.length}</span>

				{isOpen && (
					<div className={styles.fewer}>
						<PageButton to="/gradients" keepsPlace>
							Show fewer
						</PageButton>
					</div>
				)}

				<div className={styles.search}>
					<SearchField
						isBoxed
						size="lg"
						label="Search the gradients"
						placeholder="Name, shape or color"
						value={query}
						note={`${found.length} of ${chosen.length}`}
						inputRef={field}
						onChange={(value) => look({ query: value })}
					/>
				</div>
			</div>

			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields. */}
			<div ref={looks} className={styles.shapes} role="group" aria-label="Look">
				{LOOK_CHOICES.map((one) => (
					<Button
						key={one.id}
						variant={one === choice ? "solid" : "ghost"}
						isActive={one === choice}
						onClick={() => look({ look: one })}
					>
						{one.name}
					</Button>
				))}
			</div>

			<ul ref={list} className={styles.tiles}>
				{shown.map(({ id, name, gradient }, i) => (
					<li key={id} data-large={isLarge(id) || undefined}>
						<Link
							to="/gradients/editor"
							hash={id}
							className={styles.tile}
							data-example={id}
							tabIndex={hasKeys && id !== stopId ? -1 : undefined}
							onFocus={() => onStop(id)}
							draggable={false}
						>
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
					<PageButton size="xl" variant="soft" to="/gradients/examples" keepsPlace>
						Show all {found.length}
					</PageButton>
				</div>
			)}

			{shown.length === 0 && (
				<NoneFound
					things="gradients"
					onShowAll={() => look({ look: LOOK_CHOICES[0], query: "" })}
				/>
			)}

			<span role="status">
				<Unseen>{isOpen && `${found.length} of ${SMOOTH_GRADIENTS.length} gradients`}</Unseen>
			</span>
		</section>
	);
};
