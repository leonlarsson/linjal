import { useState } from "react";

import { PATTERN_KINDS } from "#/doc/patterns/kinds/kinds";
import { type IPatternPicture, patternToLink } from "#/editor/patterns/patternLink";
import { APP_NAME } from "#/lib/app";
import { usePatternPicture } from "#/render/pictures/usePatternPicture";

import { Dialog } from "../kit";

import styles from "./PatternWelcome.module.css";

/** Patterns as unlike each other as they come, by their examples' ids: what this place makes. */
const SHOWN = ["afterglow", "sun-and-moon", "jukebox", "trellis", "downtown", "moonrise"];

/**
 * Their own pattern as it was when they were greeted, its first color until it's drawn: another for
 * each moment of one that plays would never be done, and blink.
 */
const OwnPicture = ({ picture }: { picture: IPatternPicture }) => {
	const [still] = useState(() => ({ ...picture, motion: undefined }));
	const address = usePatternPicture(`welcome ${patternToLink(still)}`, () => still);

	return (
		<div className={styles.own} style={{ background: still.settings.colors[0] }}>
			{address && <img src={address} alt="Your pattern" />}
		</div>
	);
};

interface IPatternWelcomeProps {
	/** The pattern they came with, picked or thrown on another page of the site. */
	brought: IPatternPicture | null;
	stepCount: number;
	onStart: () => void;
	/** They'd rather look for themselves. */
	onSkip: () => void;
}

/** What the pattern editor is, to someone who opens it for the first time, before its tour. */
export const PatternWelcome = ({ brought, stepCount, onStart, onSkip }: IPatternWelcomeProps) => (
	<Dialog
		open
		onOpenChange={(isOpen) => {
			if (!isOpen) {
				onSkip();
			}
		}}
		title="Welcome"
		picture={
			brought ? (
				<OwnPicture picture={brought} />
			) : (
				<div className={styles.tiles}>
					{SHOWN.map((id) => (
						<img key={id} src={`/example-tiles/${id}.webp`} alt="" />
					))}
				</div>
			)
		}
		closeLabel="Look around myself"
		confirm={{ label: "Show me how", onConfirm: onStart, keepOpen: true }}
	>
		<div className={styles.words}>
			<h2 className={styles.heading}>
				{brought ? "Make this pattern yours" : "Make your own pattern"}
			</h2>

			<p>
				{brought
					? "This is the pattern editor, with your pattern open. Here you can change its colors, its shapes and how it's laid out."
					: `This is ${APP_NAME}'s pattern editor. It draws patterns for wallpapers, backgrounds and prints, in ${PATTERN_KINDS.length} very different kinds.`}
			</p>

			<p>
				{brought
					? "When you like it, save it as a picture or share it with a link."
					: "You don't need to know how to draw. Press a button for a new pattern, change what you like, and save it as a picture."}
			</p>

			<p className={styles.guide}>
				{`New here? A short guide shows you how, in ${stepCount} small steps. You can also start it later from About, in the menu at the top right.`}
			</p>
		</div>
	</Dialog>
);
