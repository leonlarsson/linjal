import {
	type CSSProperties,
	type MouseEvent,
	type PointerEvent,
	useEffect,
	useRef,
	useState,
} from "react";

import { startFromFiles } from "#/editor/importing";
import { lineLookOf } from "#/editor/linesHeat";
import { leaveOutUnreadable, openKeptDoc } from "#/editor/persistence";
import { patternsOfVisit } from "#/editor/startPatterns";

import { ColorSets } from "./home/ColorSets";
import { Easel } from "./home/Easel";
import { GeneratorSign } from "./home/GeneratorSign";
import { GrowingPatternTile } from "./home/GrowingPatternTile";
import { DrawBand, LastBand } from "./home/HomeBand";
import { HomeBar } from "./home/HomeBar";
import { LastDocument } from "./home/LastDocument";
import { NewRow } from "./home/NewRow";
import { OtherDocuments } from "./home/OtherDocuments";
import { PatternKinds } from "./home/PatternKinds";
import { StillPatternTile } from "./home/StillPatternTile";
import { Templates } from "./home/Templates";
import { hasKeptLines, type ILineEcho, useDrawnLines } from "./home/useDrawnLines";
import { useFileDrop } from "./useFileDrop";
import { useKeptDocs } from "./useKeptDocs";
import { useMediaQuery } from "./useMediaQuery";

import styles from "./HomeScreen.module.css";

/** What a drawn line turns into in the large tile. */
const LARGE_LOOK = lineLookOf("paths");

/** The tiles beside it: what stands in each at first, and what a line becomes there. Another is another entry. */
const STILL_TILES = [
	{ id: "first", pieceId: "ember", look: lineLookOf("bands") },
	{ id: "second", pieceId: "highlands", look: lineLookOf("hexagons") },
	{ id: "third", pieceId: "dust", look: lineLookOf("specks") },
];

/** How far a press may move and still be one, in px. */
const STILL_A_PRESS = 10;

/** Someone who tries to draw on the tiles isn't taken away to another page. */
const usePressesOnly = () => {
	const pressedAt = useRef({ x: 0, y: 0 });
	return {
		onPointerDownCapture: ({ clientX, clientY }: PointerEvent) => {
			pressedAt.current = { x: clientX, y: clientY };
		},
		onClickCapture: (event: MouseEvent) => {
			const { x, y } = pressedAt.current;
			if (event.detail > 0 && Math.hypot(event.clientX - x, event.clientY - y) > STILL_A_PRESS) {
				event.stopPropagation();
				event.preventDefault();
			}
		},
	};
};

interface IFirstScreenProps extends Pick<ReturnType<typeof useKeptDocs>, "kept" | "read"> {
	isReturning: boolean;
}

/**
 * At the left a place to draw in, where a line draws itself first, or for someone who's back
 * their last document; at the right what the generator makes, which a drawn line turns into. One
 * thing moves at a time.
 */
const FirstScreen = ({ kept, read, isReturning }: IFirstScreenProps) => {
	/** The place to draw is out instead of the last document. */
	const [isEaselOut, setEaselOut] = useState(hasKeptLines);
	const showsLast = isReturning && !isEaselOut;
	const last = kept?.[0];
	const echo = useRef<ILineEcho>(null);
	const lines = useDrawnLines(echo);
	const { moving, still } = patternsOfVisit();
	const [isDrawnItself, setDrawnItself] = useState(false);
	const showsOwn = !showsLast && (lines.hasDrawn || lines.isDrawing);
	const isCalm = useMediaQuery("(prefers-reduced-motion: reduce)");
	const [isPaused, setPaused] = useState(false);
	const isMoving = !isPaused && !showsOwn && (showsLast || lines.isOwn || isDrawnItself);
	const own = { lines: showsLast ? [] : lines.own, colors: lines.colors };
	const swap = useRef<HTMLButtonElement>(null);
	const hasSwapped = useRef(false);
	useEffect(() => {
		// The button pressed is gone with its band: its counterpart has the keyboard then.
		if (hasSwapped.current) {
			swap.current?.focus({ preventScroll: true });
		}
		hasSwapped.current = false;
	}, [isEaselOut]);
	const setEasel = (isOut: boolean) => {
		hasSwapped.current = true;
		setEaselOut(isOut);
	};
	const pressesOnly = usePressesOnly();
	const openLast = () => last && void openKeptDoc(last.id);
	return (
		<div className={styles.stage}>
			<section
				className={styles.draw}
				aria-label={showsLast ? "Your last document" : "Draw a line"}
			>
				{showsLast && last && (
					<>
						<LastDocument
							key={last.id}
							kept={last}
							onOpen={openLast}
							onUnreadable={() => {
								leaveOutUnreadable(last.id);
								void read();
							}}
						/>

						<LastBand
							kept={last}
							drawRef={swap}
							onDraw={() => setEasel(true)}
							onContinue={openLast}
							onChange={() => void read()}
						/>
					</>
				)}

				{!showsLast && (
					<>
						<div className={styles.place}>
							<Easel
								ref={lines.easel}
								lines={lines.lines}
								colors={lines.colors}
								copyCount={Number(lines.repeats)}
								tint={lines.tint}
								drawsItself={!lines.isOwn}
								isPaused={isPaused}
								onDrawnItself={() => setDrawnItself(true)}
								onStart={lines.begin}
								onSpots={lines.add}
								onLine={lines.end}
							/>

							<ColorSets value={lines.set} onChange={lines.setSet} />
						</div>

						<DrawBand
							lines={lines}
							back={last && { name: last.name, ref: swap, onClick: () => setEasel(false) }}
						/>
					</>
				)}
			</section>

			<section className={styles.patterns} aria-label="Patterns" {...pressesOnly}>
				<ul
					className={styles.tiles}
					style={{ "--small-count": STILL_TILES.length } as CSSProperties}
				>
					<GrowingPatternTile
						ref={echo}
						piece={moving}
						isMoving={isMoving}
						pause={isCalm || showsOwn ? null : { isPaused, onChange: setPaused }}
						look={LARGE_LOOK}
						awaitsLines={!showsLast}
						{...own}
					/>

					{STILL_TILES.map(({ id, pieceId, look }) => (
						<StillPatternTile key={id} piece={still[pieceId]} look={look} {...own} />
					))}

					<li className={styles.sign}>
						<GeneratorSign />
					</li>
				</ul>
			</section>
		</div>
	);
};

/** By then the question before deleting has closed, and given back the keyboard if it could, in ms. */
const QUESTION_GONE_MS = 400;

/**
 * The start page: what the editor shows when no document is open (a first visit, the open document
 * deleted, File → Close). A place to draw or the last document, a row of ways to start, the other
 * documents, the templates and the pattern generator.
 */
export const HomeScreen = () => {
	const { kept, hasAny, read } = useKeptDocs();
	const { isDropping, dropHandlers } = useFileDrop(startFromFiles);
	const [last, ...others] = kept ?? [];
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
	return (
		<>
			<HomeBar kept={kept} />

			<main
				ref={page}
				className={styles.page}
				tabIndex={-1}
				data-home
				data-returning={hasAny || undefined}
				data-dropping={isDropping || undefined}
				{...dropHandlers}
			>
				{/* A moment, until it's known whether there's a document to come back to. */}
				{hasAny !== null && <FirstScreen kept={kept} read={readAgain} isReturning={hasAny} />}

				{hasAny !== null && (
					<>
						<NewRow className={styles.newRow} />

						{hasAny && (
							<div className={styles.kept}>
								{last && (
									<OtherDocuments last={last} others={others} onChange={() => void readAgain()} />
								)}
							</div>
						)}

						<div className={styles.below}>
							<Templates />

							<PatternKinds />
						</div>
					</>
				)}
			</main>
		</>
	);
};
