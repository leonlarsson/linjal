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
import { useIsNear } from "./useIsNear";
import { useMediaQuery } from "./useMediaQuery";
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
	const picture = useMemo(() => pictureOfExample(example), [example]);
	const canvas = useRef<HTMLCanvasElement>(null);
	const [size, setSize] = useState({ width: 0, height: 0 });
	const { shownPicture, loop, setPlaying } = usePatternPlayback(
		picture,
		isPlaying,
		opensAt * example.seconds,
	);
	const list = usePatternList(shownPicture, loop, { waits: true });
	useEffect(() => setPlaying(isPlaying), [isPlaying]);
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

/** A pattern of the kind as a large tile: a click opens the generator on it. */
const ShownTile = ({ shown }: { shown: IShownPattern }) => {
	const tile = useRef<HTMLAnchorElement>(null);
	const link = useMemo(() => generatorLinkTo(shown.picture), [shown]);
	const isNear = useIsNear(tile);
	const [isPlaying, setPlaying] = useState(false);
	const resting = useRef(0);
	useEffect(() => () => window.clearTimeout(resting.current), []);
	const { shownExample, picture } = shown;
	const stop = () => {
		window.clearTimeout(resting.current);
		setPlaying(false);
	};
	return (
		<Link
			ref={tile}
			{...link}
			className={styles.tile}
			aria-label={`Make your own from ${shown.name}`}
			draggable={false}
			onPointerEnter={(event) => {
				if (event.pointerType !== "touch") {
					resting.current = window.setTimeout(() => setPlaying(true), REST_MS);
				}
			}}
			onPointerLeave={stop}
			onFocus={(event) => setPlaying(event.currentTarget.matches(":focus-visible"))}
			onBlur={stop}
		>
			{shownExample ? (
				<ExamplePicture
					example={shownExample.example}
					opensAt={shownExample.opensAt}
					isNear={isNear}
					isPlaying={isPlaying && shownExample.example.seconds > 0}
				/>
			) : (
				<StillPicture
					id={shown.id}
					pictureOf={() => picture}
					groundColor={shown.groundColor}
					isNear={isNear}
				/>
			)}
		</Link>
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
	const isHeroNear = useIsNear(hero);
	const { name } = patternKindOf(kind);
	const opening = openingOfKind(kind);
	const { example } = opening;
	const shown = useMemo(() => showcaseOfKind(kind), [kind]);
	const link = useMemo(() => generatorLinkTo(pictureOfExample(example)), [example]);
	const moves = example.seconds > 0;
	const isPlaying = moves && isHeroNear && !(isPaused ?? isStill);
	// A pattern after the # is for the generator, which these addresses once were.
	useEffect(() => {
		if (hash) {
			void navigate({ to: "/patterns", hash, replace: true });
		}
	}, [hash]);
	return (
		<TooltipProvider>
			<div className={styles.page}>
				<TopBar
					keepsName
					linksToEditor
					narrow="ends"
					lead={<PageSwitch current={null} />}
					trail={<SupportLink isCompact={isSmall} />}
				/>

				<main className={styles.scroller} data-scroll-restoration-id="kind-page">
					<div ref={hero} className={styles.hero} style={{ background: example.groundColor }}>
						{/* The same way in as the button under it, which is the one read out. */}
						<Link {...link} className={styles.heroLink} tabIndex={-1} aria-hidden draggable={false}>
							{isInBrowser && <LargePicture shown={opening} isPlaying={isPlaying} />}
						</Link>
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

							<div className={styles.actions}>
								{moves && (
									<IconButton
										icon={isPlaying ? "pause" : "play"}
										label={isPlaying ? "Pause" : "Play"}
										onClick={() => setPaused(isPlaying)}
									/>
								)}

								<PageButton
									to={link.to}
									hash={link.hash}
									state={link.state}
									variant="primary"
									size="lg"
								>
									Make your own
								</PageButton>
							</div>
						</header>

						<section aria-label={`${name} patterns to start from`}>
							<div className={styles.shown}>
								{shown.map((one) => (
									<ShownTile key={one.id} shown={one} />
								))}
							</div>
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
			</div>
		</TooltipProvider>
	);
};
