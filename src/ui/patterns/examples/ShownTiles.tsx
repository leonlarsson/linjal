import { Link } from "@tanstack/react-router";
import { type ComponentPropsWithRef, useEffect, useMemo, useRef, useState } from "react";

import { linkToExample } from "#/doc/patterns/pages";
import type { IPatternExample } from "#/editor/examples/patternExamples";
import type { IShownPattern } from "#/editor/patterns/kindShowcase";
import { useMediaQuery } from "#/ui/shell/useMediaQuery";

import { generatorLinkTo } from "../generatorLink";

import { ExamplePicture, StillPicture } from "./ExamplePicture";

import styles from "./KindPage.module.css";

/** How long a tile is pointed at before it plays, so passing over one starts nothing. */
const REST_MS = 120;

interface IPictureLinkProps extends Omit<ComponentPropsWithRef<"a">, "href" | "onClick"> {
	link: ReturnType<typeof generatorLinkTo>;
	/** The example it is, if it's one. */
	example?: IPatternExample;
}

/** A picture that leads to its example's page, or to the generator with it in hand. */
export const PictureLink = ({ link, example, ...passedDown }: IPictureLinkProps) =>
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
	const { id, name, shownExample, picture, file, alt, opensGenerator } = shown;
	const link = useMemo(() => generatorLinkTo(picture, shownExample?.opensAt), [shown]);
	const moves = !!shownExample && shownExample.example.seconds > 0;

	return (
		<PictureLink
			link={link}
			example={opensGenerator ? undefined : shownExample?.example}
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
					file={file}
					isPlaying={isPlaying}
					alt={alt}
				/>
			) : (
				<StillPicture file={file} groundColor={shown.groundColor} alt={alt} />
			)}
		</PictureLink>
	);
};

interface IShownTilesProps {
	shown: IShownPattern[];
}

/** Patterns to start from, each a link: the one that's pointed at plays. */
export const ShownTiles = ({ shown }: IShownTilesProps) => {
	const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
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
