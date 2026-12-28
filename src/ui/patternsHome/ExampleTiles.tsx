import { Link, useHydrated } from "@tanstack/react-router";
import { useLayoutEffect, useRef, useState } from "react";

import { linkToExample } from "#/doc/patterns/pages";
import { previewOfExample } from "#/editor/examples/exampleLinks";
import { examplesFound, type ILookedFor } from "#/editor/examples/exampleList";
import {
	type IListedExample,
	LISTED_EXAMPLES,
	noteLoadedWith,
	otherExamples,
	shownExamples,
} from "#/editor/examples/shownExamples";

import { Button, PageButton, Unseen } from "../kit";
import { ExampleFilters, NoExampleFound } from "../patterns/examples/ExampleFilters";
import { useExampleKeys } from "../patterns/examples/useExampleKeys";

import { pictureReady } from "./pictureReady";
import { type IExamplesSearch, useExamplesWall } from "./useExamplesWall";

import shelf from "../home/Shelf.module.css";
import styles from "./Tiles.module.css";

/** Up to how wide a window they're small enough for the small pictures; `Tiles.module.css` has it too. */
const SMALL = "(max-width: 1100px)";

const smallOf = ({ id }: IListedExample) => `/example-tiles/${id}.webp`;

interface IExampleTileProps {
	example: IListedExample;
	/** One of many: its picture is fetched once it's near. */
	isLazy: boolean;
	/** Among all of them, which its page then leads back to. */
	isAmongAll: boolean;
	tabIndex?: number;
	onFocus?: () => void;
}

/**
 * An example by its own preview, which it has for links to it, or a small one of it. Its ground is
 * there before that is.
 */
const ExampleTile = ({ example, isLazy, isAmongAll, ...ofLink }: IExampleTileProps) => (
	<li>
		<Link
			{...ofLink}
			{...linkToExample(example)}
			state={isAmongAll ? { openedFrom: "all" } : undefined}
			className={`${shelf.tile} ${styles.example}`}
			data-example={example.id}
			draggable={false}
		>
			<span
				className={`${shelf.picture} ${styles.room}`}
				style={{ backgroundColor: example.colors[0] }}
			>
				<picture>
					<source media={SMALL} srcSet={smallOf(example)} type="image/webp" />

					<img
						className={styles.preview}
						loading={isLazy ? "lazy" : undefined}
						src={previewOfExample(example)}
						width={1200}
						height={630}
						alt=""
						decoding={isLazy ? "async" : "sync"}
						draggable={false}
					/>
				</picture>
			</span>

			<span className={shelf.name}>{example.name}</span>
		</Link>
	</li>
);

/** The ids of those in the row the wall grew from here, which stay where they were. */
const row: { stays: string[] } = { stays: [] };

/** All those looked for, the ones that were there already still first while nothing is. */
const wallOf = (lookedFor: ILookedFor, first: string[]) => {
	const found = examplesFound(LISTED_EXAMPLES, lookedFor);
	const isAll = found.length === LISTED_EXAMPLES.length && lookedFor.family === "all";
	const stay = isAll ? first.flatMap((id) => found.filter((one) => one.id === id)) : [];

	return [...stay, ...found.filter((one) => !stay.includes(one))];
};

interface IExampleTilesProps {
	examples: IListedExample[];
	/** What the address looks for among all of them, or nothing while only a few are out. */
	search?: IExamplesSearch;
}

/**
 * A few finished patterns, others each time the page is loaded or at a press, each a link to its own
 * page. Show all grows the row into a wall of every one, with what to find one by.
 */
export const ExampleTiles = ({ examples: sent, search }: IExampleTilesProps) => {
	const [examples, setExamples] = useState(sent);
	const [isBusy, setBusy] = useState(false);
	const [said, setSaid] = useState("");
	const { isOpen, lookedFor, look, toggle } = useExamplesWall(search);
	const shown = isOpen ? wallOf(lookedFor, row.stays) : examples;
	const list = useRef<HTMLUListElement>(null);
	const field = useRef<HTMLInputElement>(null);
	const { stopId, onStop } = useExampleKeys({ wall: list, search: field, shown, enabled: isOpen });
	// Before the scripts run the arrow keys do nothing, so each is a stop of its own.
	const hasKeys = useHydrated() && isOpen;
	useLayoutEffect(() => {
		noteLoadedWith(sent);
		// The page may be come back to before it's told of those a press here gave last.
		setExamples(shownExamples());
	}, [sent]);
	const randomize = async () => {
		setBusy(true);
		const others = otherExamples();
		const fileOf = window.matchMedia(SMALL).matches ? smallOf : previewOfExample;
		// Those there stay until the others can take their place at one time.
		await Promise.all(others.map((one) => pictureReady({ src: fileOf(one) })));
		setExamples(others);
		setSaid(`Other examples: ${others.map(({ name }) => name).join(", ")}`);
		setBusy(false);
	};
	const showAll = () => {
		row.stays = examples.map(({ id }) => id);
		setSaid("");
		toggle();
	};
	const find = (patch: Partial<ILookedFor>) => {
		const count = examplesFound(LISTED_EXAMPLES, { ...lookedFor, ...patch }).length;
		setSaid(`${count} of ${LISTED_EXAMPLES.length} examples`);
		look(patch);
	};

	return (
		<section className={shelf.section} aria-labelledby="examples">
			<div className={shelf.head}>
				<h2 id="examples" className={shelf.title}>
					Examples
				</h2>

				<p className={shelf.about}>Finished patterns to look at, and to make your own.</p>

				<div className={`${styles.action} ${styles.actions}`}>
					{!isOpen && (
						<Button
							icon="dice"
							aria-label="Randomize examples"
							aria-controls="some-examples"
							isBusy={isBusy}
							onClick={randomize}
						>
							Randomize
						</Button>
					)}

					<Button
						aria-expanded={isOpen}
						aria-controls="some-examples"
						onClick={isOpen ? toggle : showAll}
					>
						{isOpen ? "Show fewer" : `Show all ${LISTED_EXAMPLES.length}`}
					</Button>
				</div>

				{/* Without scripts neither does anything, but all of them have a page. */}
				<noscript>
					<style>{`.${styles.actions}, .${styles.filters} { display: none; }`}</style>

					{!isOpen && (
						<PageButton to="/patterns/examples">Show all {LISTED_EXAMPLES.length}</PageButton>
					)}
				</noscript>
			</div>

			{isOpen && (
				<div className={`${styles.fields} ${styles.filters}`}>
					<ExampleFilters
						lookedFor={lookedFor}
						onChange={find}
						count={shown.length}
						total={LISTED_EXAMPLES.length}
						search={field}
					/>
				</div>
			)}

			<div className={styles.wall} data-open={isOpen || undefined}>
				<ul id="some-examples" ref={list} className={styles.examples}>
					{shown.map((example) => (
						<ExampleTile
							key={example.id}
							example={example}
							isLazy={isOpen}
							isAmongAll={isOpen}
							tabIndex={hasKeys && example.id !== stopId ? -1 : undefined}
							onFocus={() => onStop(example.id)}
						/>
					))}
				</ul>

				{shown.length === 0 && <NoExampleFound onChange={find} />}
			</div>

			<span role="status">
				<Unseen>{said}</Unseen>
			</span>
		</section>
	);
};
