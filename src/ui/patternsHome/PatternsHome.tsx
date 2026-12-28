import { useHydrated } from "@tanstack/react-router";
import { type CSSProperties, useEffect, useMemo, useState } from "react";

import type { IListedExample } from "#/editor/examples/shownExamples";
import { printOf } from "#/editor/patterns/handpicked";
import { pictureOfPrint } from "#/editor/patterns/prints";
import { APP_NAME } from "#/lib/app";
import { mixColors } from "#/lib/color";
import { KEPT_LOOK_SCRIPT } from "#/lib/keptLook";

import { AboutDialog } from "../dialogs/AboutDialog";
import { Button, IconButton, TooltipColors, TooltipProvider } from "../kit";
import { usePatternInAddress } from "../patterns/usePatternInAddress";
import { ByWidth } from "../shell/ByWidth";
import { PageMenu } from "../shell/PageMenu";
import { SupportLink } from "../shell/SupportLink";
import { TopBar } from "../shell/TopBar";

import { stripOf } from "./ColorStrip";
import { ComeToExamples } from "./ComeToExamples";
import { ExampleTiles } from "./ExampleTiles";
import { KindTiles } from "./KindTiles";
import { MODES } from "./modes";
import { PrintRoom } from "./PrintRoom";
import { useSheet } from "./pictures";
import { Signs } from "./Signs";
import { stretchOf } from "./stretched";
import type { IExamplesSearch } from "./useExamplesWall";
import { useInHand } from "./useInHand";
import { useLookKept } from "./useLookKept";
import { hang, useIsComing, usePrint } from "./usePrint";
import { useLookBefore, useWall } from "./useWall";

import styles from "./PatternsHome.module.css";

interface IPatternsHomeProps {
	/** The print the server picked for someone with no pattern here, by its id. */
	print: string;
	examples: IListedExample[];
	/** What the address looks for among all the examples, or nothing while only a few are out. */
	lookedFor?: IExamplesSearch;
}

/** All of the page, in the colors of what's on its wall. */
const Walls = ({ print: sent, examples, lookedFor }: IPatternsHomeProps) => {
	const print = usePrint(sent);
	const sheet = useSheet();
	const hand = useInHand(pictureOfPrint(print, sheet), sheet);
	const { picture, isKept, isAsOffered, isKnown } = hand;
	// One that's been stretched is drawn for its shape, print or not.
	const isStretched = isKept && sheet === "wide" && stretchOf(picture) !== null;
	const own = useMemo(
		() => (isKept && !isStretched ? printOf(picture, sheet) : null),
		[isKept, isStretched, picture, sheet],
	);
	const wanted = own ? hang(own) : isAsOffered ? hang(print) : null;
	const isComing = useIsComing(wanted, sheet, hand);
	const hung = isComing ? null : wanted;
	const before = useLookBefore(hand);
	const { paint, isHeld, onShow } = useWall(hand, hung, before?.paint);
	const wall = paint["--ground"];
	const ink = paint["--ink"];
	// The other way round from the wall, so one is seen on any.
	const tooltips = useMemo(
		() => ({ background: ink, text: wall, quiet: mixColors(wall, ink, 0.16) }),
		[ink, wall],
	);
	const sets = stripOf(hand.sets, hand.shownColors, wall);
	const [drawn, setDrawn] = useState<ImageBitmap | null>(null);
	useLookKept(hand, { hung, drawn, wall, paint, sets });

	// Only from one print to the next does it fade: the first wall is there at once.
	const [isSettled, setSettled] = useState(false);
	useEffect(() => {
		if (!isHeld) {
			const frame = requestAnimationFrame(() => setSettled(true));

			return () => cancelAnimationFrame(frame);
		}
	}, [isHeld]);
	// One made here knows what's in hand. The page as sent has a script that puts it there.
	const [isSent] = useState(!useHydrated());
	const [comesToExamples] = useState(lookedFor !== undefined);

	return (
		<TooltipColors value={tooltips}>
			<div
				className={styles.walls}
				style={paint as CSSProperties}
				data-unknown={!isKnown || undefined}
				data-held={isHeld || undefined}
				data-settled={isSettled || undefined}
				data-has-signs={MODES.length > 0 || undefined}
				suppressHydrationWarning
			>
				<PrintRoom
					hand={hand}
					sheet={sheet}
					hung={hung}
					isComing={isComing}
					before={before}
					sets={sets}
					onShow={onShow}
					onDrawn={setDrawn}
				>
					{isSent && (
						<script
							suppressHydrationWarning
							dangerouslySetInnerHTML={{ __html: KEPT_LOOK_SCRIPT }}
						/>
					)}
				</PrintRoom>

				{MODES.length > 0 && <Signs modes={MODES} />}

				<div className={styles.below}>
					<KindTiles />

					<ExampleTiles examples={examples} search={lookedFor} />

					{comesToExamples && <ComeToExamples isSent={isSent} />}
				</div>
			</div>
		</TooltipColors>
	);
};

/**
 * The patterns' start page (`/patterns`): one print on a wall, which Randomize and the sets of
 * colors change right there, and under it what else there is to do, the kinds and a few examples.
 * The server sends all of it, so it reads the same without scripts.
 */
export const PatternsHome = (props: IPatternsHomeProps) => {
	const [isAboutOpen, setAboutOpen] = useState(false);
	usePatternInAddress();

	return (
		<TooltipProvider>
			<div className={styles.bar}>
				<TopBar
					isRoomy
					keepsName="unlessTiny"
					linksHome
					narrow="ends"
					lead={<PageMenu at="/patterns" />}
					trail={
						<ByWidth
							phone={
								<>
									<SupportLink isCompact />

									<IconButton
										icon="info"
										label={`About ${APP_NAME}`}
										onClick={() => setAboutOpen(true)}
									/>
								</>
							}
							wide={
								<>
									<Button variant="ghost" onClick={() => setAboutOpen(true)}>
										About
									</Button>

									<SupportLink />
								</>
							}
						/>
					}
				/>
			</div>

			<main>
				<Walls {...props} />
			</main>

			<AboutDialog open={isAboutOpen} onOpenChange={setAboutOpen} />
		</TooltipProvider>
	);
};
