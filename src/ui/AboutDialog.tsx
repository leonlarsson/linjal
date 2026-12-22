import { useEffect, useRef, useState } from "react";

import { openPatternPage } from "#/editor/persistence";
import { useEditor } from "#/editor/store";
import { APP_MAKER, APP_NAME, APP_REPO_URL, APP_SOCIAL_URL, APP_TAGLINE } from "#/lib/app";
import { APP_VERSION, reportUrlOf, versionWords } from "#/lib/version";

import markMp4 from "./about/mark.mp4";
import markWebm from "./about/mark.webm";
import markStill from "./about/mark.webp";
import { Button, Dialog, LinkButton } from "./kit";
import { SupportLink } from "./SupportLink";
import { useMediaQuery } from "./useMediaQuery";

import styles from "./AboutDialog.module.css";

/**
 * The app's mark as its own pattern generator draws it (`editor/markPicture.ts`), ready-made by
 * `scripts/bake-mark.mjs`, since drawing it live is too much for an old computer. The still is
 * there at once, and the loop is shown over it only once it plays: never where the system asks
 * for less motion, nor where a browser won't play it.
 */
const Splash = () => {
	const video = useRef<HTMLVideoElement>(null);
	const [isPlaying, setPlaying] = useState(false);
	const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
	useEffect(() => {
		// Refused (a phone saving power): the still stays.
		video.current?.play().catch(() => {});
	}, [isStill]);
	return (
		<>
			<img
				className={styles.splash}
				src={markStill}
				alt={`The ${APP_NAME} mark, three points joined by lines of light`}
			/>

			{!isStill && (
				<video
					ref={video}
					className={styles.splash}
					data-playing={isPlaying || undefined}
					onPlaying={() => setPlaying(true)}
					muted
					loop
					playsInline
					disablePictureInPicture
					aria-hidden
				>
					<source src={markMp4} type="video/mp4" />

					<source src={markWebm} type="video/webm" />
				</video>
			)}
		</>
	);
};

interface IAboutDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Goes to the patterns page; left out on that page, which is already there. */
	onOpenPatterns?: () => void;
}

/**
 * What the app is and its pattern generator, which version this is, who makes it, and where to report a problem or ask for
 * a feature. The same on every page.
 */
export const AboutDialog = ({ open, onOpenChange, onOpenPatterns }: IAboutDialogProps) => (
	<Dialog
		open={open}
		onOpenChange={onOpenChange}
		title={`About ${APP_NAME}`}
		picture={<Splash />}
		aside={<SupportLink />}
	>
		<div className={styles.words}>
			<p className={styles.name}>{APP_NAME}</p>

			<p className={styles.tagline}>{APP_TAGLINE}.</p>

			{APP_VERSION && (
				<p className={styles.quiet}>
					{"Version "}

					<a
						className={styles.link}
						href={`${APP_REPO_URL}/commit/${APP_VERSION.commit}`}
						target="_blank"
						rel="noopener noreferrer"
					>
						{versionWords(APP_VERSION)}
					</a>
				</p>
			)}

			<section className={styles.feature}>
				<h2 className={styles.featureName}>Pattern generator</h2>

				<p>
					An infinite art machine for wallpapers and backgrounds, still or moving. Randomize until
					you like one.
				</p>

				{onOpenPatterns && <Button onClick={onOpenPatterns}>Open pattern generator</Button>}
			</section>

			<div className={styles.end}>
				<p>
					Made by <strong>{APP_MAKER}</strong>
				</p>

				<div className={styles.links}>
					<LinkButton href={reportUrlOf(APP_VERSION)}>Report a problem</LinkButton>

					<LinkButton href={`${APP_REPO_URL}/issues/new`}>Request a feature</LinkButton>

					<LinkButton href={APP_REPO_URL}>View source code</LinkButton>

					<LinkButton href={APP_SOCIAL_URL}>Follow on X</LinkButton>
				</div>
			</div>
		</div>
	</Dialog>
);

/** The same in the editor and on its start page, where the Help menu, the bar and Ctrl+K open it. */
export const EditorAboutDialog = () => {
	const isOpen = useEditor((s) => s.dialog === "about");
	const setDialog = useEditor((s) => s.setDialog);
	const openPatterns = () => {
		// Closed first, or it'd still be open on the way back.
		setDialog(null);
		void openPatternPage();
	};
	return (
		<AboutDialog
			open={isOpen}
			onOpenChange={(open) => setDialog(open ? "about" : null)}
			onOpenPatterns={openPatterns}
		/>
	);
};
