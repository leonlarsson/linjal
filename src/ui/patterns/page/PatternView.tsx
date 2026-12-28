import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";

import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import {
	DEFAULT_GRID,
	type IPatternPicture,
	patternToLink,
	wholeSizeOf,
} from "#/editor/patterns/patternLink";
import { fetchSharedPattern, ShareError } from "#/editor/sharing/shares";
import { SHARE_KINDS } from "#/lib/shares";
import { Button, Toaster, TooltipProvider } from "#/ui/kit";
import { LinkScreen } from "#/ui/shell/LinkScreen";
import { SupportLink } from "#/ui/shell/SupportLink";
import { TopBar } from "#/ui/shell/TopBar";
import { useCopiedAddress } from "#/ui/shell/useCopiedAddress";
import { useMediaQuery, useNarrowLayout, useTinyLayout } from "#/ui/shell/useMediaQuery";
import { sharedByLinkWords, ViewNote } from "#/ui/shell/ViewNote";

import { nameOfPicture, PatternExportMenu } from "../PatternExportMenu";
import { PictureBoundary } from "../PictureBoundary";
import { useTilesLook } from "../TilesLook";
import { usePatternPlayback } from "../usePatternPlayback";

import { type ISharedArrival } from "./opening";
import { Preview } from "./Preview";
import { SIZES } from "./sizes";

import styles from "../PatternPage.module.css";

/**
 * A short link's pattern (`/p/<id>`), open to be looked at as a shared document is: the picture
 * alone under a bar with its name, a line on where it's from, and Export and Open in generator.
 * Nothing is kept in this browser until Open in generator, which opens it there as a long
 * link would (so Back to link brings it back).
 */
export const SharedPatternView = ({ id }: { id: string }) => {
	const navigate = useNavigate();
	const [arrival, setArrival] = useState<ISharedArrival>({
		picture: null,
		expiresAt: null,
		secondsLeft: null,
		failure: null,
	});
	useEffect(() => {
		let isCurrent = true;
		const fallback = {
			settings: DEFAULT_PATTERN,
			grid: DEFAULT_GRID,
			width: SIZES[0].width,
			height: SIZES[0].height,
		};
		fetchSharedPattern(id, fallback, (secondsLeft) => {
			if (isCurrent) {
				setArrival((was) => ({ ...was, secondsLeft }));
			}
		})
			.then(({ picture, expiresAt }) => {
				if (isCurrent) {
					setArrival({ picture, expiresAt, secondsLeft: null, failure: null });
				}
			})
			.catch((error) => {
				if (isCurrent) {
					setArrival({
						picture: null,
						expiresAt: null,
						secondsLeft: null,
						failure: error instanceof ShareError ? error.message : "Try again in a moment.",
					});
				}
			});

		return () => {
			isCurrent = false;
		};
	}, [id]);
	const close = () => void navigate({ to: "/patterns" });
	const { picture, expiresAt, secondsLeft, failure } = arrival;

	if (!picture) {
		return (
			<LinkScreen
				noun="pattern"
				secondsLeft={secondsLeft}
				failure={failure}
				goOnLabel="Go to patterns"
				onGoOn={close}
			/>
		);
	}

	return (
		<PatternView
			picture={picture}
			name={nameOfPicture(picture)}
			address={`/${SHARE_KINDS.pattern.address}/${id}`}
			note={`${sharedByLinkWords(expiresAt)} Not kept in this browser until you open it in the generator.`}
			onOpen={() => void navigate({ to: "/patterns/generator", hash: patternToLink(picture) })}
		/>
	);
};

interface IPatternViewProps {
	picture: IPatternPicture;
	name: string;
	/** What names a file of it, where that's its own name and not only its kind's. */
	fileName?: string;
	/** The link it was opened by, from the slash: what Copy link copies. */
	address: string;
	/** Where it's from, on the line under the bar. */
	note?: ReactNode;
	/** The way to the page it belongs to, on that line, where there is one. */
	back?: ReactNode;
	/** The ways on to others like it, one at either side of the picture; a swipe goes there too. */
	steps?: { previous: ReactNode; next: ReactNode; onStep: (by: -1 | 1) => void };
	/** How many seconds into its loop it opens, still. */
	startsAt?: number;
	/** To the generator, with it in hand. */
	onOpen: () => void;
}

/**
 * One pattern alone, to be looked at: a short link's once it's read, or an example (`ExamplePage`).
 * Still until it's played, if it moves.
 */
export const PatternView = ({
	picture,
	name,
	fileName,
	address,
	note,
	back,
	steps,
	startsAt,
	onOpen,
}: IPatternViewProps) => {
	// The bar gives way as the window narrows: its name goes to the line under it and the coffee
	// link loses its words, then the buttons do, then the app's name.
	const isNarrow = useNarrowLayout();
	const isSmall = useMediaQuery("(max-width: 600px)");
	const isTiny = useTinyLayout();
	const { copyAddress, isCopied } = useCopiedAddress();
	const whole = wholeSizeOf(picture);
	const { playhead, isHeld, setHeld, shownPicture, player, loop, isPlaying } = usePatternPlayback(
		picture,
		startsAt,
	);
	const { look, control } = useTilesLook(picture);
	const controls = (
		<>
			<span className={styles.viewSize}>{`${whole.width} × ${whole.height}`}</span>

			{look && control}
		</>
	);

	return (
		<TooltipProvider>
			<div className={styles.viewPage}>
				<TopBar
					isRoomy
					keepsName={!isTiny}
					linksHome
					narrow="ends"
					middle={!isNarrow && <span className={styles.viewName}>{name}</span>}
					trail={
						<>
							{!isTiny && <SupportLink isCompact={isNarrow} />}

							<Button
								variant="ghost"
								icon="link"
								isDone={isCopied}
								isCompact={isSmall}
								onClick={() => void copyAddress(address, "Anyone who opens it sees this pattern.")}
							>
								Copy link
							</Button>

							<PatternExportMenu
								picture={picture}
								name={fileName}
								time={playhead}
								variant="soft"
								isCompact={isSmall}
								onHold={setHeld}
							/>

							<Button variant="primary" icon="wand" aria-label="Open in generator" onClick={onOpen}>
								{isSmall ? "Generator" : "Open in generator"}
							</Button>
						</>
					}
				/>

				<ViewNote back={back} name={isNarrow ? name : undefined}>
					{note}
				</ViewNote>

				<main className={styles.viewMain}>
					<PictureBoundary picture={shownPicture} controls={controls} player={player}>
						<Preview
							picture={shownPicture}
							pickedTile={null}
							controls={controls}
							player={player}
							loop={loop}
							isPlaying={isPlaying}
							isHeld={isHeld}
							tiles={look}
							onSwipe={steps?.onStep}
							beside={
								steps && (
									<nav aria-label="Other examples">
										<span className={`${styles.onPicture} ${styles.previous}`}>
											{steps.previous}
										</span>

										<span className={`${styles.onPicture} ${styles.next}`}>{steps.next}</span>
									</nav>
								)
							}
						/>
					</PictureBoundary>
				</main>
			</div>

			<Toaster />
		</TooltipProvider>
	);
};
