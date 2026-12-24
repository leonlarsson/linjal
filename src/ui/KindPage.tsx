import { Link, useHydrated, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";

import { KIND_PAGE_LINKS, PATTERN_KIND_PAGES } from "#/doc/patternPages";
import { patternKindOf, type TPatternKind } from "#/doc/patterns";
import { exampleOfKind, type IShownPattern, showcaseOfKind } from "#/editor/kindShowcase";
import { pictureOfExample } from "#/editor/patternExamples";
import { type IPatternPicture, patternToLink } from "#/editor/patternLink";
import { drawDisplayList } from "#/render/drawCanvas";
import { usePatternList } from "#/render/usePatternList";

import { ExamplePicture, StillPicture } from "./ExamplePicture";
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

/** The other kinds shown: the next in the list, then far apart, so they're unlike each other. */
const OTHERS = [1, 7, 13, 19, 25, 31];

const othersOf = (kind: TPatternKind) => {
	const at = KIND_PAGE_LINKS.findIndex((one) => one.kind === kind);
	return OTHERS.map((step) => KIND_PAGE_LINKS[(at + step) % KIND_PAGE_LINKS.length]);
};

interface ILargePictureProps {
	picture: IPatternPicture;
	isPlaying: boolean;
}

/** The kind's picture, live: drawn as large as its box, filling it, and playing if it moves. */
const LargePicture = ({ picture, isPlaying }: ILargePictureProps) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const [size, setSize] = useState({ width: 0, height: 0 });
	const { shownPicture, loop, setPlaying } = usePatternPlayback(picture, isPlaying);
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
			const left = (size.width - list.width * scale) / 2;
			const top = (size.height - list.height * scale) / 2;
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
	const link = useMemo(() => patternToLink(shown.picture), [shown]);
	const isNear = useIsNear(tile);
	const [isPlaying, setPlaying] = useState(false);
	const resting = useRef(0);
	useEffect(() => () => window.clearTimeout(resting.current), []);
	const { example, picture } = shown;
	const stop = () => {
		window.clearTimeout(resting.current);
		setPlaying(false);
	};
	return (
		<Link
			ref={tile}
			to="/patterns"
			hash={link}
			activeOptions={{ exact: true }}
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
			{example ? (
				<ExamplePicture
					example={example}
					isNear={isNear}
					isPlaying={isPlaying && example.seconds > 0}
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
	const example = exampleOfKind(kind);
	return (
		<Link
			ref={tile}
			to="/patterns/$kind"
			params={{ kind: slug }}
			className={styles.tile}
			draggable={false}
		>
			<StillPicture
				id={`example ${example.id}`}
				pictureOf={() => pictureOfExample(example)}
				groundColor={example.groundColor}
				isNear={isNear}
			/>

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
	const hash = useLocation({ select: (location) => location.hash });
	const isSmall = useMediaQuery("(max-width: 600px)");
	const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
	const [isPaused, setPaused] = useState<boolean | null>(null);
	const hero = useRef<HTMLDivElement>(null);
	const isHeroNear = useIsNear(hero);
	const { name } = patternKindOf(kind);
	const example = exampleOfKind(kind);
	const picture = useMemo(() => pictureOfExample(example), [example]);
	const shown = useMemo(() => showcaseOfKind(kind), [kind]);
	const link = useMemo(() => patternToLink(picture), [picture]);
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
						<Link
							to="/patterns"
							hash={link}
							activeOptions={{ exact: true }}
							className={styles.heroLink}
							tabIndex={-1}
							aria-hidden
							draggable={false}
						>
							{isInBrowser && <LargePicture picture={picture} isPlaying={isPlaying} />}
						</Link>
					</div>

					<div className={styles.column}>
						<header className={styles.intro}>
							<div className={styles.words}>
								<h1 className={styles.title}>{name}</h1>

								<p className={styles.about}>{PATTERN_KIND_PAGES[kind].description}</p>
							</div>

							<div className={styles.actions}>
								{moves && (
									<IconButton
										icon={isPlaying ? "pause" : "play"}
										label={isPlaying ? "Pause" : "Play"}
										onClick={() => setPaused(isPlaying)}
									/>
								)}

								<PageButton to="/patterns" hash={link} variant="primary" size="lg">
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
								{othersOf(kind).map((one) => (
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
