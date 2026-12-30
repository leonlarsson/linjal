import { Link } from "@tanstack/react-router";
import {
	type ComponentPropsWithRef,
	type CSSProperties,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { PATTERN_KIND_PAGES } from "#/doc/patterns/kindPages";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import { linkToExample } from "#/doc/patterns/pages";
import { altOfExample, colorsSaidOf } from "#/editor/examples/exampleWords";
import { type IPatternExample, pictureOfExample } from "#/editor/examples/patternExamples";
import {
	type IShownExample,
	type IShownPattern,
	openingOfKind,
	otherKindsOf,
	showcaseOfKind,
} from "#/editor/patterns/kindShowcase";
import { TOP_WIDTHS, topOfKind } from "#/editor/patterns/pageFiles";
import { drawDisplayList } from "#/render/canvas/drawCanvas";
import { usePatternList } from "#/render/playing/usePatternList";
import { Button, PageButton, TooltipProvider } from "#/ui/kit";
import { ByWidth } from "#/ui/shell/ByWidth";
import { PageMenu } from "#/ui/shell/PageMenu";
import { SupportLink } from "#/ui/shell/SupportLink";
import { TopBar } from "#/ui/shell/TopBar";
import { useIsSeen } from "#/ui/shell/useIsNear";
import { useMediaQuery } from "#/ui/shell/useMediaQuery";

import { generatorLinkTo } from "../generatorLink";
import { usePatternInAddress } from "../usePatternInAddress";
import { usePatternPlayback } from "../usePatternPlayback";

import { ExamplePicture, StillPicture } from "./ExamplePicture";

import styles from "./KindPage.module.css";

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

/** What's large at the top, as a file: it's there before any script is, and nothing is drawn for it. */
const LargeStill = ({ kind, shown }: { kind: TPatternKind; shown: IShownExample }) => {
	const [x, y] = shown.focus ?? [0.5, 0.5];

	return (
		<img
			className={styles.still}
			style={{ "--focus-x": x, "--focus-y": y } as CSSProperties}
			srcSet={TOP_WIDTHS.map((width) => `${topOfKind(kind, width)} ${width}w`).join(", ")}
			// A narrow window shows it cut at the sides, larger than the window is wide.
			sizes="(max-width: 600px) 150vw, 100vw"
			src={topOfKind(kind, TOP_WIDTHS[0])}
			alt={altOfExample({ ...shown.example, colors: shown.example.settings.colors })}
			fetchPriority="high"
			draggable={false}
		/>
	);
};

/** The same as it moves, drawn over the still one: there only once Play has been pressed. */
const LargePicture = ({ shown, isPlaying }: ILargePictureProps) => {
	const { example, opensAt = 0, focus = [0.5, 0.5] } = shown;
	const canvas = useRef<HTMLCanvasElement>(null);
	const [size, setSize] = useState({ width: 0, height: 0 });
	const picture = useMemo(() => pictureOfExample(example), [example]);
	const { shownPicture, loop, setPlaying } = usePatternPlayback(picture, opensAt * example.seconds);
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
			drawDisplayList(ctx, list, [scale, 0, 0, scale, left, top], {
				clipsToArtboard: true,
				inkCare: moves ? "quick" : "shown",
			});
		}
	}, [list, size, moves]);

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

interface IPictureLinkProps extends Omit<ComponentPropsWithRef<"a">, "href" | "onClick"> {
	link: ReturnType<typeof generatorLinkTo>;
	/** The example it is, if it's one. */
	example?: IPatternExample;
}

const PictureLink = ({ link, example, ...passedDown }: IPictureLinkProps) =>
	example ? (
		<Link
			{...passedDown}
			{...linkToExample(example)}
			state={{ openedFrom: example.kind }}
			draggable={false}
		/>
	) : (
		<Link {...passedDown} {...link} draggable={false} />
	);

interface IShownTileProps {
	shown: IShownPattern;
	isPlaying: boolean;
	onPlay: (id: string | null) => void;
}

const ShownTile = ({ shown, isPlaying, onPlay }: IShownTileProps) => {
	const resting = useRef(0);
	useEffect(() => () => window.clearTimeout(resting.current), []);
	const { id, name, shownExample, picture, file } = shown;
	const link = useMemo(() => generatorLinkTo(picture, shownExample?.opensAt), [shown]);
	const moves = !!shownExample && shownExample.example.seconds > 0;

	return (
		<PictureLink
			link={link}
			example={shownExample?.example}
			className={styles.tile}
			data-example={id}
			data-moves={moves || undefined}
			aria-label={
				shownExample ? `${name}${moves ? ", which moves" : ""}` : `Make your own from ${name}`
			}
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
					isPlaying={isPlaying}
					hasAlt
				/>
			) : (
				<StillPicture
					file={file}
					groundColor={shown.groundColor}
					alt={`${PATTERN_KIND_PAGES[picture.settings.kind].word} pattern in ${colorsSaidOf(picture.settings)}`}
				/>
			)}
		</PictureLink>
	);
};

interface IShownTilesProps {
	kind: TPatternKind;
	isStill: boolean;
}

/** What else the kind can be: the one that's pointed at plays. */
const ShownTiles = ({ kind, isStill }: IShownTilesProps) => {
	const shown = useMemo(() => showcaseOfKind(kind), [kind]);
	const [playing, setPlaying] = useState<string | null>(null);

	return (
		<div className={styles.shown}>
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

const KindTile = ({ kind, slug }: { kind: TPatternKind; slug: string }) => {
	const { example } = openingOfKind(kind);

	return (
		<Link
			to="/patterns/$kind"
			params={{ kind: slug }}
			className={styles.tile}
			aria-label={patternKindOf(kind).name}
			draggable={false}
		>
			<ExamplePicture example={example} hasMark={false} hasAlt />

			<span className={styles.kindName}>{patternKindOf(kind).name}</span>
		</Link>
	);
};

/**
 * The page about one kind of pattern (`/patterns/weave`).
 * Its words and links are there without scripts.
 * So are its pictures, which are files: a pattern is drawn only once something is played.
 */
export const KindPage = ({ kind }: { kind: TPatternKind }) => {
	const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
	const [isOn, setOn] = useState(false);
	const [hasPlayed, setHasPlayed] = useState(false);
	const hero = useRef<HTMLDivElement>(null);
	const isHeroSeen = useIsSeen(hero);
	const { name } = patternKindOf(kind);
	const opening = openingOfKind(kind);
	const link = useMemo(
		() => generatorLinkTo(pictureOfExample(opening.example), opening.opensAt),
		[kind],
	);
	const moves = opening.example.seconds > 0;
	// It's still until Play is pressed, however quick the computer. Then it plays while it's seen.
	const isPlaying = moves && isOn && isHeroSeen;
	usePatternInAddress();

	return (
		<TooltipProvider>
			<div className={styles.bar}>
				<TopBar
					isRoomy
					keepsName
					linksHome
					narrow="ends"
					lead={<PageMenu at="kind" kindName={name} />}
					trail={<ByWidth phone={<SupportLink isCompact />} wide={<SupportLink />} />}
				/>
			</div>

			<main className={styles.page}>
				<div ref={hero} className={styles.hero} style={{ background: opening.example.groundColor }}>
					<PictureLink
						link={link}
						example={opening.example}
						className={styles.heroLink}
						aria-label={opening.example.name}
					>
						<LargeStill kind={kind} shown={opening} />

						{hasPlayed && <LargePicture shown={opening} isPlaying={isPlaying} />}
					</PictureLink>

					{moves && (
						<div className={styles.play}>
							<Button
								icon={isOn ? "pause" : "play"}
								size="lg"
								onClick={() => {
									setOn(!isOn);
									setHasPlayed(true);
								}}
							>
								{isOn ? "Pause" : "Play"}
							</Button>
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
						<ShownTiles kind={kind} isStill={isStill} />
					</section>

					<nav className={styles.others} aria-labelledby="other-kinds">
						<div className={styles.othersHead}>
							<h2 id="other-kinds" className={styles.heading}>
								Other kinds
							</h2>

							<PageButton to="/patterns/generator">Open pattern generator</PageButton>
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
