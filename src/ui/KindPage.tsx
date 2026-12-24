import { Link, useHydrated, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";

import { PATTERN_KIND_PAGES } from "#/doc/patternPages";
import { patternKindOf, type TPatternKind } from "#/doc/patterns";
import {
	type IShownExample,
	type IShownPattern,
	openingOfKind,
	otherKindsOf,
	showcaseOfKind,
} from "#/editor/kindShowcase";
import { pictureOfExample } from "#/editor/patternExamples";
import { drawDisplayList } from "#/render/drawCanvas";
import { usePatternList } from "#/render/usePatternList";

import { ExamplePicture, StillPicture } from "./ExamplePicture";
import { generatorLinkTo } from "./generatorLink";
import { IconButton, PageButton, TooltipProvider } from "./kit";
import { PageSwitch } from "./PageSwitch";
import { SupportLink } from "./SupportLink";
import { TopBar } from "./TopBar";
import { useIsNear, useIsSeen } from "./useIsNear";
import { useMediaQuery } from "./useMediaQuery";
import { useMiddlePlayed } from "./useMiddlePlayed";
import { usePatternPlayback } from "./usePatternPlayback";

import styles from "./KindPage.module.css";

/** The most a screen's fineness is drawn at, and the widest the large picture is: a glow costs by its area. */
const FINEST = 2;
const WIDEST_DRAWN = 2880;

/** How long a tile is pointed at before it plays, so passing over one starts nothing. */
const REST_MS = 120;

/** Where along a box's side the picture starts so its focus is as near the middle as it can be. */
const startOf = (box: number, drawn: number, focus: number) =>
	Math.min(Math.max(box / 2 - drawn * focus, box - drawn), 0);

interface ILargePictureProps {
	shown: IShownExample;
	isPlaying: boolean;
}

/** The kind's picture, live: drawn as large as its box, filling it, and playing if it moves. */
const LargePicture = ({ shown, isPlaying }: ILargePictureProps) => {
	const { example, opensAt = 0, focus = [0.5, 0.5] } = shown;
	const canvas = useRef<HTMLCanvasElement>(null);
	const [size, setSize] = useState({ width: 0, height: 0 });
	const picture = useMemo(() => pictureOfExample(example), [example]);
	const { shownPicture, loop, setPlaying } = usePatternPlayback(
		picture,
		false,
		opensAt * example.seconds,
	);
	// It holds still where it opens until that's drawn, which is all that's made until then.
	const [isDrawn, setDrawn] = useState(false);
	const moves = isPlaying && isDrawn;
	const list = usePatternList(shownPicture, loop, { waits: true, rests: !moves });
	useEffect(() => setDrawn(list !== null), [list !== null]);
	useEffect(() => setPlaying(moves), [moves]);
	useEffect(() => {
		const box = canvas.current;
		if (!box) {
			return;
		}
		const observer = new ResizeObserver(([{ contentRect }]) => {
			const { width, height } = contentRect;
			const scale = Math.min(window.devicePixelRatio, FINEST, WIDEST_DRAWN / width);
			setSize({ width: Math.round(width * scale), height: Math.round(height * scale) });
		});
		observer.observe(box);
		return () => observer.disconnect();
	}, []);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d");
		if (ctx && list && size.width > 0) {
			const scale = Math.max(size.width / list.width, size.height / list.height);
			const left = startOf(size.width, list.width * scale, focus[0]);
			const top = startOf(size.height, list.height * scale, focus[1]);
			drawDisplayList(ctx, list, [scale, 0, 0, scale, left, top], { clipsToArtboard: true });
		}
	}, [list, size]);
	return (
		<canvas
			ref={canvas}
			className={styles.live}
			data-drawn={list !== null || undefined}
			width={size.width}
			height={size.height}
		/>
	);
};

interface IShownTileProps {
	shown: IShownPattern;
	isPlaying: boolean;
	/** Says which is to play, or none. */
	onPlay: (id: string | null) => void;
}

/** A pattern of the kind as a large tile: a click opens the generator on it. */
const ShownTile = ({ shown, isPlaying, onPlay }: IShownTileProps) => {
	const tile = useRef<HTMLAnchorElement>(null);
	const isNear = useIsNear(tile);
	const resting = useRef(0);
	useEffect(() => () => window.clearTimeout(resting.current), []);
	const { id, name, shownExample, picture } = shown;
	const link = useMemo(() => generatorLinkTo(picture), [picture]);
	const moves = !!shownExample && shownExample.example.seconds > 0;
	return (
		<Link
			ref={tile}
			{...link}
			className={styles.tile}
			data-example={id}
			data-moves={moves || undefined}
			aria-label={`Make your own from ${name}${moves ? ", which moves" : ""}`}
			draggable={false}
			onPointerEnter={(event) => {
				if (event.pointerType !== "touch" && moves) {
					resting.current = window.setTimeout(() => onPlay(id), REST_MS);
				}
			}}
			onPointerLeave={(event) => {
				window.clearTimeout(resting.current);
				if (event.pointerType !== "touch") {
					onPlay(null);
				}
			}}
			onFocus={(event) => {
				if (moves && event.currentTarget.matches(":focus-visible")) {
					onPlay(id);
				}
			}}
			onBlur={() => onPlay(null)}
		>
			{shownExample ? (
				<ExamplePicture
					example={shownExample.example}
					opensAt={shownExample.opensAt}
					isNear={isNear}
					isPlaying={isPlaying}
				/>
			) : (
				<StillPicture
					id={id}
					pictureOf={() => picture}
					groundColor={shown.groundColor}
					isNear={isNear}
				/>
			)}
		</Link>
	);
};

interface IShownTilesProps {
	kind: TPatternKind;
	/** Less motion is asked for: none of them plays. */
	isStill: boolean;
	/** Something else plays, or nothing is to: none plays by itself, only one that's pointed at. */
	isWaiting: boolean;
}

/** What else the kind can be: one of them plays at a time. */
const ShownTiles = ({ kind, isStill, isWaiting }: IShownTilesProps) => {
	const box = useRef<HTMLDivElement>(null);
	const shown = useMemo(() => showcaseOfKind(kind), [kind]);
	const [playing, setPlaying] = useState<string | null>(null);
	useMiddlePlayed(box, { shown, isOff: isStill || isWaiting, onPlay: setPlaying });
	return (
		<div ref={box} className={styles.shown}>
			{shown.map((one) => (
				<ShownTile
					key={one.id}
					shown={one}
					isPlaying={!isStill && playing === one.id}
					onPlay={setPlaying}
				/>
			))}
		</div>
	);
};

/** Another kind: its own picture and its name, a link to its page. */
const KindTile = ({ kind, slug }: { kind: TPatternKind; slug: string }) => {
	const tile = useRef<HTMLAnchorElement>(null);
	const isNear = useIsNear(tile);
	const { example, opensAt } = openingOfKind(kind);
	return (
		<Link
			ref={tile}
			to="/patterns/$kind"
			params={{ kind: slug }}
			className={styles.tile}
			draggable={false}
		>
			<ExamplePicture example={example} opensAt={opensAt} isNear={isNear} hasMark={false} />

			<span className={styles.kindName}>{patternKindOf(kind).name}</span>
		</Link>
	);
};

/**
 * The page about one kind of pattern (`/patterns/weave`): what it can be, picture first, and the
 * way to the generator, which every picture here opens. Its words and links are there without
 * scripts; its pictures are drawn in the browser, each once it's near.
 */
export const KindPage = ({ kind }: { kind: TPatternKind }) => {
	const isInBrowser = useHydrated();
	const navigate = useNavigate();
	// Not the hash of a link just followed from here, which is on the address before this goes.
	const hash = useLocation({
		select: ({ pathname, hash }) => (pathname.startsWith("/patterns/") ? hash : ""),
	});
	const isSmall = useMediaQuery("(max-width: 600px)");
	const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
	const [isPaused, setPaused] = useState<boolean | null>(null);
	const hero = useRef<HTMLDivElement>(null);
	const isHeroSeen = useIsSeen(hero);
	const { name } = patternKindOf(kind);
	const opening = openingOfKind(kind);
	const link = useMemo(() => generatorLinkTo(pictureOfExample(opening.example)), [kind]);
	const moves = opening.example.seconds > 0;
	// Switched on, it still plays only while it's seen.
	const isOn = moves && !(isPaused ?? isStill);
	const isPlaying = isOn && isHeroSeen;
	// A pattern after the # is for the generator, which these addresses once were.
	useEffect(() => {
		if (hash) {
			void navigate({ to: "/patterns", hash, replace: true });
		}
	}, [hash]);
	return (
		<TooltipProvider>
			<div className={styles.bar}>
				<TopBar
					keepsName
					linksToEditor
					narrow="ends"
					lead={<PageSwitch current={null} />}
					trail={<SupportLink isCompact={isSmall} />}
				/>
			</div>

			<main className={styles.page}>
				<div ref={hero} className={styles.hero} style={{ background: opening.example.groundColor }}>
					{/* The same way in as the button under it, which is the one read out. */}
					<Link {...link} className={styles.heroLink} tabIndex={-1} aria-hidden draggable={false}>
						{isInBrowser && <LargePicture shown={opening} isPlaying={isPlaying} />}
					</Link>

					{moves && (
						<div className={styles.play}>
							<IconButton
								icon={isOn ? "pause" : "play"}
								label={isOn ? "Pause" : "Play"}
								onClick={() => setPaused(isOn)}
							/>
						</div>
					)}
				</div>

				<div className={styles.column}>
					<header className={styles.intro}>
						<div className={styles.words}>
							<h1 className={styles.title}>{name}</h1>

							{PATTERN_KIND_PAGES[kind].paragraphs.map((words) => (
								<p key={words} className={styles.about}>
									{words}
								</p>
							))}
						</div>

						<PageButton
							to={link.to}
							hash={link.hash}
							state={link.state}
							variant="primary"
							size="lg"
						>
							Make your own
						</PageButton>
					</header>

					<section aria-label={`${name} patterns to start from`}>
						<ShownTiles kind={kind} isStill={isStill} isWaiting={isPlaying || isPaused === true} />
					</section>

					<nav className={styles.others} aria-labelledby="other-kinds">
						<div className={styles.othersHead}>
							<h2 id="other-kinds" className={styles.heading}>
								Other kinds
							</h2>

							<PageButton to="/patterns">Open pattern generator</PageButton>
						</div>

						<div className={styles.kinds}>
							{otherKindsOf(kind).map((one) => (
								<KindTile key={one.kind} kind={one.kind} slug={one.slug} />
							))}
						</div>
					</nav>
				</div>
			</main>
		</TooltipProvider>
	);
};
