import { Link } from "@tanstack/react-router";
import { useState } from "react";

import type { TGradient, TGradientEffectKind } from "#/doc/gradients/gradientSchema";
import { GRADIENT_SHAPE_LIST, gradientShapeOf } from "#/doc/gradients/gradientShapes";
import { nameOfGradient, READY_GRADIENTS } from "#/editor/gradients/readyGradients";
import { READY_LOOPS } from "#/editor/gradients/readyLoops";
import { useSavedGradients } from "#/editor/gradients/savedGradients";

import { Button } from "../../kit";
import { LoopPicture } from "../LoopPicture";
import { pictureOfReady } from "../readyPicture";
import { SmallGradient } from "../SmallGradient";

import styles from "./ReadyWall.module.css";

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

const hasEffect = ({ effects }: TGradient, kind: TGradientEffectKind) =>
	effects.some((effect) => effect.kind === kind);

/** Which of them can be shown: all, those with something over them, or those of one shape. */
const CHOICES: { id: string; name: string; has: (gradient: TGradient) => boolean }[] = [
	{ id: "all", name: "All", has: () => true },
	{ id: "ribbons", name: "Ribbons", has: ({ ribbons }) => ribbons.length > 0 },
	{ id: "trails", name: "Trails", has: (gradient) => hasEffect(gradient, "trails") },
	{ id: "patterns", name: "Patterns", has: (gradient) => hasEffect(gradient, "pattern") },
	...GRADIENT_SHAPE_LIST.map(({ id, name }) => ({
		id,
		name,
		has: ({ shape }: TGradient) => shape === id,
	})),
];

/** Every ready-made one, each a way into the editor with it. */
export const ReadyWall = () => {
	const [choice, setChoice] = useState(CHOICES[0]);
	const shown = READY_GRADIENTS.filter(({ gradient }) => choice.has(gradient));

	return (
		<section className={styles.wall} aria-labelledby="ready">
			<div className={styles.head}>
				<h2 id="ready" className={styles.title}>
					Ready-made
				</h2>

				<span className={styles.about}>{READY_GRADIENTS.length}</span>
			</div>

			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields. */}
			<div className={styles.shapes} role="group" aria-label="Kind">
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
