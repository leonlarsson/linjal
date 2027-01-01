import { type CSSProperties, useRef, useState } from "react";

import { PATTERN_EXAMPLES } from "#/editor/examples/patternExamples";
import { startFromFiles } from "#/editor/importing";
import { shownThisVisit } from "#/editor/patterns/startPatterns";
import { GRADIENTS_ARE_ON_START_PAGE } from "#/lib/app";

import { useKeptDocs } from "../dialogs/useKeptDocs";
import { useFileDrop } from "../shell/useFileDrop";

import { AskAgent } from "./AskAgent";
import { EditorHalf } from "./EditorHalf";
import { GradientsHalf } from "./GradientsHalf";
import { HomeBar } from "./HomeBar";
import { KeptDocuments } from "./KeptDocuments";
import { NewSizes } from "./NewSizes";
import { PatternsHalf } from "./PatternsHalf";
import { Templates } from "./Templates";

import halves from "./Halves.module.css";
import styles from "./HomeScreen.module.css";

/** By then the question before deleting has closed, and given back the keyboard if it could, in ms. */
const QUESTION_GONE_MS = 400;

/**
 * The start page: what the editor shows when no document is open.
 * What the generator makes beside what's drawn by hand, and under them the ways to start.
 */
export const HomeScreen = () => {
	const { kept, read } = useKeptDocs();
	const { isDropping, dropHandlers } = useFileDrop(startFromFiles);
	const { examples, colors } = shownThisVisit(PATTERN_EXAMPLES);
	const { ground, ink, middle, middleInk, paper, paperInk } = colors;
	const [showsAll, setShowsAll] = useState(false);
	const documents = useRef<HTMLElement>(null);
	const page = useRef<HTMLElement>(null);
	/** After a document came or went. */
	const readAgain = async () => {
		await read();
		// What had the keyboard may have gone with it: the page has it then, not nothing.
		window.setTimeout(() => {
			if (document.activeElement === document.body) {
				page.current?.focus({ preventScroll: true });
			}
		}, QUESTION_GONE_MS);
	};

	const seeAll = () => {
		setShowsAll(true);
		documents.current?.scrollIntoView({ block: "start" });
		documents.current?.focus({ preventScroll: true });
	};

	return (
		<>
			<HomeBar kept={kept} />

			<main
				ref={page}
				className={styles.page}
				tabIndex={-1}
				data-home
				data-dropping={isDropping || undefined}
				style={
					{
						...{ "--ground": ground, "--ink": ink },
						...{ "--middle": middle, "--middle-ink": middleInk },
						...{ "--paper": paper, "--paper-ink": paperInk },
					} as CSSProperties
				}
				{...dropHandlers}
			>
				{/* A moment, until it's known whether there's a document to come back to. */}
				{kept && (
					<>
						<div
							className={halves.halves}
							data-returning={kept.length > 0 || undefined}
							data-three={GRADIENTS_ARE_ON_START_PAGE || undefined}
						>
							<PatternsHalf examples={examples} />

							{GRADIENTS_ARE_ON_START_PAGE && <GradientsHalf />}

							<EditorHalf kept={kept} onSeeAll={seeAll} onChange={() => void readAgain()} />
						</div>

						<div className={styles.band} data-band="tint">
							<NewSizes />
						</div>

						<div className={styles.band} data-band="ground">
							{kept.length > 1 && (
								<KeptDocuments
									ref={documents}
									kept={kept}
									showsAll={showsAll}
									onShowsAll={setShowsAll}
									onChange={() => void readAgain()}
								/>
							)}

							<Templates />
						</div>

						<div className={styles.band}>
							<AskAgent />
						</div>
					</>
				)}
			</main>
		</>
	);
};
