import { useHydrated, useNavigate } from "@tanstack/react-router";
import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

import { patternKindOf } from "#/doc/patterns";
import { hereOf, type ITrail, stepOf, wallKeyOf } from "#/editor/explore";
import { keptTrail } from "#/editor/exploreInHand";
import { patternBrought } from "#/editor/patternBrought";
import {
	DEFAULT_GRID,
	type IPatternPicture,
	patternFromLink,
	patternToLink,
	tileAloneOf,
} from "#/editor/patternLink";
import { readKeptSoon } from "#/editor/persistence";
import { notify, notifyUnreadableLink } from "#/editor/toasts";
import { APP_NAME } from "#/lib/app";
import { prefersCalm } from "#/lib/calm";
import { EXPLORE_ARRIVAL_ID } from "#/lib/exploreArrival";
import { seedOfText } from "#/lib/seedText";
import { openExploreStudio } from "#/render/exploreStudio";

import { AboutDialog } from "../AboutDialog";
import { BottomBar } from "../BottomBar";
import { generatorLinkTo } from "../generatorLink";
import { Button, IconButton, Toaster, TooltipProvider, Unseen } from "../kit";
import { PageSwitch } from "../PageSwitch";
import { PatternExportMenu } from "../PatternExportMenu";
import { PlayPageName } from "../PlayPageName";
import { SupportLink } from "../SupportLink";
import { TopBar } from "../TopBar";
import { useCopiedAddress } from "../useCopiedAddress";
import { useFoldsToFit } from "../useFoldsToFit";
import { useMediaQuery, useStackedLayout } from "../useMediaQuery";

import { ExplorePlayer } from "./ExplorePlayer";
import { ExploreStage } from "./ExploreStage";
import { nameOfStep } from "./ExploreTile";
import { ExploreTrail } from "./ExploreTrail";
import { ExploreWay } from "./ExploreWay";
import { openExploreView } from "./exploreView";
import { FIRST_TRAIL, READY_MADE } from "./readyMade";
import { useExploreHistory } from "./useExploreHistory";

import pageStyles from "../PatternPage.module.css";
import styles from "./ExplorePage.module.css";

/** Everything behind the page: the camera and where its pictures come from. */
const openExplore = () => {
	const listeners = new Set<() => void>();
	const tell = () => {
		for (const listener of listeners) {
			listener();
		}
	};
	let version = 0;
	const studio = openExploreStudio(READY_MADE, (made) => {
		version += 1;
		view.made(made);
	});
	const view = openExploreView({
		studio,
		opening: FIRST_TRAIL,
		isCalm: prefersCalm,
		onChange: tell,
	});
	return {
		studio,
		view,
		versionNow: () => version,
		listen: (listener: () => void) => {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		close: () => {
			view.close();
			studio.close();
		},
	};
};

/** The trail to a picture that's come from elsewhere. Of a grid it's the first of its patterns. */
const trailTowards = (come: IPatternPicture): ITrail => {
	const picture = come.grid.enabled
		? { ...come, settings: tileAloneOf(come, 0), grid: DEFAULT_GRID, motion: undefined }
		: come;
	return {
		steps: [...FIRST_TRAIL.steps, stepOf(`brought-${seedOfText(patternToLink(picture))}`, picture)],
		at: 1,
	};
};

const linkedPicture = () => patternFromLink(window.location.hash, FIRST_TRAIL.steps[0].picture);

/** Explore starts from one pattern, so of a grid it takes one, and says so. */
const sayIfGrid = (come: IPatternPicture | null) => {
	if (come?.grid.enabled) {
		notify("That was a grid of patterns", "Explore starts from one, so this is its first.");
	}
};

/** The trail someone was on, at the wall that's where the browser is in its history. */
const trailWhereLeft = (): ITrail | null => {
	const key = window.history.state?.exploreAt;
	return typeof key === "string" ? keptTrail(key, FIRST_TRAIL.steps[0]) : null;
};

const forgetHash = () => {
	if (window.location.hash) {
		window.history.replaceState(window.history.state, "", window.location.pathname);
	}
};

const Hint = () => {
	const isTouch = useMediaQuery("(hover: none)");
	return isTouch ? "Tap one to go into it, or pinch" : "Point at one and scroll to go into it";
};

interface IExploreBarProps {
	/** The one in the middle, which is what's exported, linked to and opened. */
	picture: IPatternPicture;
	time: number;
	onHold: (isHeld: boolean) => void;
}

const ExploreBar = memo(({ picture, time, onHold }: IExploreBarProps) => {
	const navigate = useNavigate();
	const isNarrow = useStackedLayout();
	const bar = useRef<HTMLElement>(null);
	const folds = useFoldsToFit(bar, 4, isNarrow ? "stacked" : "row");
	const [isAboutOpen, setIsAboutOpen] = useState(false);
	const { copyAddress, isCopied } = useCopiedAddress();
	const about = (
		<IconButton icon="info" label={`About ${APP_NAME}`} onClick={() => setIsAboutOpen(true)} />
	);
	return (
		<>
			<TopBar
				ref={bar}
				keepsName={folds < 4}
				linksToEditor
				narrow="stacked"
				lead={
					<>
						<PageSwitch current={null} />

						<PlayPageName current="/patterns/explore" />

						{isNarrow && (
							<span className={pageStyles.cup}>
								{about}

								<SupportLink isCompact />
							</span>
						)}
					</>
				}
				trail={
					<div className={pageStyles.actions}>
						{!isNarrow && about}

						<Button
							icon="link"
							isDone={isCopied}
							isCompact={folds >= 2}
							onClick={() =>
								void copyAddress(
									`/patterns/explore#${patternToLink(picture)}`,
									"Anyone who opens it starts from this pattern.",
								)
							}
						>
							Copy link
						</Button>

						{!isNarrow && <SupportLink isCompact={folds >= 1} />}

						<PatternExportMenu
							picture={picture}
							time={time}
							isCompact={folds >= 3}
							onHold={onHold}
						/>

						<Button
							variant="primary"
							icon="edit"
							isCompact={folds >= 4}
							onClick={() => void navigate(generatorLinkTo(picture))}
						>
							Open in generator
						</Button>
					</div>
				}
			/>

			<AboutDialog open={isAboutOpen} onOpenChange={setIsAboutOpen} />
		</>
	);
});

/** Walls within walls: a pattern with others like it round it, to go into for as long as one likes. */
export const ExplorePage = () => {
	const isInBrowser = useHydrated();
	const [explore] = useState(openExplore);
	const { view, studio } = explore;
	const shown = useSyncExternalStore(
		explore.listen,
		() => view.shown,
		() => view.shown,
	);
	const version = useSyncExternalStore(explore.listen, explore.versionNow, explore.versionNow);
	const { tiles, isResting, isFilled, pointedId } = shown;
	// The bars are of the wall it last rested at: they change once it's come to another.
	const rested = useRef(shown.trail);
	if (isResting) {
		rested.current = shown.trail;
	}
	const trail = rested.current;
	const here = hereOf(trail);
	const [time, setTime] = useState(0);
	const [isHeld, setHeld] = useState(false);
	const [playerSlot, setPlayerSlot] = useState<HTMLElement | null>(null);

	const isUnreadable = useRef(false);
	const come = useRef<IPatternPicture>(null);
	// The server only knows the first wall, so that's where it starts, and it's elsewhere, if it is
	// to be, before it's seen (`EXPLORE_ARRIVAL_SCRIPT` hides the wall until then).
	useLayoutEffect(() => {
		come.current ??= patternBrought.picture ?? linkedPicture();
		patternBrought.picture = null;
		const opening = come.current ? trailTowards(come.current) : trailWhereLeft();
		if (opening) {
			view.openAt(opening);
		}
		isUnreadable.current ||= window.location.hash.length > 1 && !come.current;
		forgetHash();
		document.getElementById(EXPLORE_ARRIVAL_ID)?.remove();
	}, [view]);
	// Once the page is left for good: in development each effect is run, undone and run again.
	const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => {
		clearTimeout(closing.current);
		return () => {
			closing.current = setTimeout(explore.close);
		};
	}, [explore]);
	useExploreHistory(view, shown);
	useEffect(() => {
		// The generator and the editor are a click away: what they open on is read in the meantime.
		readKeptSoon();
		if (isUnreadable.current) {
			isUnreadable.current = false;
			notifyUnreadableLink("pattern");
		}
		sayIfGrid(come.current);
		come.current = null;
		// A link pasted into the address bar of this page, which doesn't load it again.
		const arrive = () => {
			if (window.location.hash.length < 2) {
				return;
			}
			const picture = linkedPicture();
			if (picture) {
				view.openAt(trailTowards(picture));
				sayIfGrid(picture);
			} else {
				notifyUnreadableLink("pattern");
			}
			forgetHash();
		};
		window.addEventListener("hashchange", arrive);
		return () => window.removeEventListener("hashchange", arrive);
	}, [view]);

	const pointed = tiles.find(({ step, on }) => on === "here" && step.id === pointedId)?.step;
	const named = isResting && !isFilled && pointed ? pointed : here;
	const isAtStart = trail.at === 0 && !isFilled && isResting && !pointed;
	const { change } = named;
	const name = patternKindOf(named.picture.settings.kind).name;

	return (
		<TooltipProvider>
			<div className={styles.page}>
				<div className={styles.top}>
					{isInBrowser && <ExploreBar picture={here.picture} time={time} onHold={setHeld} />}
				</div>

				<ExploreStage view={view} shown={shown} studio={studio} version={version} />

				<div className={styles.foot}>
					{isInBrowser && (
						<>
							<BottomBar
								start={
									<>
										<ExploreWay way={here.differsIn} onWay={view.differIn} />

										<p className={styles.said}>
											{isAtStart ? (
												<Hint />
											) : (
												<>
													<span className={styles.name}>{name}</span>

													{change && change !== name && <span>{change}</span>}
												</>
											)}
										</p>
									</>
								}
								middle={
									here.picture.motion && <div ref={setPlayerSlot} className={styles.player} />
								}
								end={
									<ExploreTrail
										trail={trail}
										studio={studio}
										onBack={trail.at > 0 || isFilled ? () => view.back() : null}
										onTravel={view.travel}
									/>
								}
							/>

							<ExplorePlayer
								key={wallKeyOf(here)}
								picture={here.picture}
								host={() =>
									document.querySelector<HTMLElement>(
										`[data-tile="${CSS.escape(here.id)}"] [data-played]`,
									)
								}
								isHeld={isHeld || !isResting}
								onTime={setTime}
								slot={playerSlot}
							/>
						</>
					)}
				</div>

				<div role="status">
					<Unseen>
						{isResting && isInBrowser
							? isFilled
								? `${nameOfStep(here)}, across the whole window`
								: trail.at > 0
									? `${nameOfStep(here)}, with others like it round it`
									: ""
							: ""}
					</Unseen>
				</div>
			</div>

			<Toaster />
		</TooltipProvider>
	);
};
