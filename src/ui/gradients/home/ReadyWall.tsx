import { Link } from "@tanstack/react-router";
import { useState } from "react";

import type { TGradientShape } from "#/doc/gradients/gradientSchema";
import { GRADIENT_SHAPE_LIST, gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { READY_GRADIENTS } from "#/editor/gradients/readyGradients";
import { READY_LOOPS } from "#/editor/gradients/readyLoops";

import { Button } from "../../kit";
import { LoopPicture } from "../LoopPicture";
import { pictureOfReady } from "../readyPicture";

import styles from "./ReadyWall.module.css";

/** How many are in sight soon after the page is there, so they're fetched at once. */
const FIRST = 8;

/** Every ready-made loop, each a way into the editor with it. */
export const LoopWall = () => (
	<section className={styles.wall} aria-labelledby="loops">
		<div className={styles.head}>
			<h2 id="loops" className={styles.title}>
				Loops
			</h2>

			<span className={styles.about}>{READY_LOOPS.length}</span>
		</div>

		<ul className={styles.tiles} data-loops="">
			{READY_LOOPS.map(({ id, name, through }) => (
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

/** Every ready-made one, each a way into the editor with it, all of them or those of one shape. */
export const ReadyWall = () => {
	const [shape, setShape] = useState<TGradientShape | null>(null);
	const shown = READY_GRADIENTS.filter(({ gradient }) => !shape || gradient.shape === shape);

	return (
		<section className={styles.wall} aria-labelledby="ready">
			<div className={styles.head}>
				<h2 id="ready" className={styles.title}>
					Ready-made
				</h2>

				<span className={styles.about}>{READY_GRADIENTS.length}</span>
			</div>

			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields. */}
			<div className={styles.shapes} role="group" aria-label="Shape">
				<Button
					variant={shape === null ? "solid" : "ghost"}
					isActive={shape === null}
					onClick={() => setShape(null)}
				>
					All
				</Button>

				{GRADIENT_SHAPE_LIST.map(({ id, name }) => (
					<Button
						key={id}
						variant={shape === id ? "solid" : "ghost"}
						isActive={shape === id}
						onClick={() => setShape(id)}
					>
						{name}
					</Button>
				))}
			</div>

			<ul className={styles.tiles} data-few={shown.length < 7 || undefined}>
				{shown.map(({ id, name, gradient }, i) => (
					<li key={id}>
						<Link to="/gradients/editor" hash={id} className={styles.tile} draggable={false}>
							<img
								className={styles.picture}
								src={pictureOfReady(id)}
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
		</section>
	);
};
