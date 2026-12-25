import { Link } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";

import {
	type IListedExample,
	LISTED_EXAMPLES,
	noteLoadedWith,
	otherExamples,
	shownExamples,
} from "#/editor/shownExamples";

import { Button, PageButton, Unseen } from "../kit";

import { pictureReady } from "./pictureReady";

import shelf from "../home/Shelf.module.css";
import styles from "./Tiles.module.css";

const previewOf = ({ id }: IListedExample) => `/og-examples/${id}.jpg`;

/**
 * An example by its own preview, which it has for links to it, so there's nothing to make for this.
 * Its ground is there before that is.
 */
const ExampleTile = ({ example }: { example: IListedExample }) => (
	<li>
		<Link
			to="/patterns/examples/$id"
			params={{ id: example.id }}
			className={shelf.tile}
			draggable={false}
		>
			<span
				className={`${shelf.picture} ${styles.room}`}
				style={{ backgroundColor: example.colors[0] }}
			>
				<img
					className={styles.preview}
					src={previewOf(example)}
					width={1200}
					height={630}
					alt=""
					decoding="sync"
					draggable={false}
				/>
			</span>

			<span className={shelf.name}>{example.name}</span>
		</Link>
	</li>
);

/**
 * A few finished patterns, others each time the page is loaded or at a press, each a link to its own
 * page, and the way to all of them.
 */
export const ExampleTiles = ({ examples: sent }: { examples: IListedExample[] }) => {
	const [examples, setExamples] = useState(sent);
	const [isBusy, setBusy] = useState(false);
	const [hasChanged, setChanged] = useState(false);
	useLayoutEffect(() => {
		noteLoadedWith(sent);
		// The page may be come back to before it's told of those a press here gave last.
		setExamples(shownExamples());
	}, [sent]);
	const randomize = async () => {
		setBusy(true);
		const others = otherExamples();
		// Those there stay until the others can take their place at one time.
		await Promise.all(others.map((one) => pictureReady({ src: previewOf(one) })));
		setExamples(others);
		setChanged(true);
		setBusy(false);
	};
	return (
		<section className={shelf.section} aria-labelledby="examples">
			<div className={shelf.head}>
				<h2 id="examples" className={shelf.title}>
					Examples
				</h2>

				<p className={shelf.about}>Finished patterns to look at, and to make your own.</p>

				<div className={`${styles.action} ${styles.actions}`}>
					<Button
						icon="dice"
						aria-label="Randomize examples"
						aria-controls="some-examples"
						isBusy={isBusy}
						onClick={randomize}
					>
						Randomize
					</Button>

					<PageButton to="/patterns/examples">Show all {LISTED_EXAMPLES.length}</PageButton>
				</div>
			</div>

			<ul id="some-examples" className={styles.examples}>
				{examples.map((example) => (
					<ExampleTile key={example.id} example={example} />
				))}
			</ul>

			<span role="status">
				<Unseen>
					{hasChanged ? `Other examples: ${examples.map(({ name }) => name).join(", ")}` : ""}
				</Unseen>
			</span>
		</section>
	);
};
