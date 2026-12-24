import { openPatternPage } from "#/editor/persistence";
import { useEditor } from "#/editor/store";
import { APP_MAKER, APP_NAME, APP_REPO_URL, APP_SOCIAL_URL, APP_TAGLINE } from "#/lib/app";
import { APP_VERSION, reportUrlOf, versionWords } from "#/lib/version";

import markPicture from "./about/mark.webp";
import { Button, Dialog, LinkButton } from "./kit";
import { SupportLink } from "./SupportLink";

import styles from "./AboutDialog.module.css";

interface IAboutDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Goes to the patterns page; left out on that page, which is already there. */
	onOpenPatterns?: () => void;
}

/**
 * What the app is and its pattern generator, which version this is, who makes it, and where to
 * report a problem or ask for a feature. The same on every page.
 */
export const AboutDialog = ({ open, onOpenChange, onOpenPatterns }: IAboutDialogProps) => (
	<Dialog
		open={open}
		onOpenChange={onOpenChange}
		title={`About ${APP_NAME}`}
		// The app's mark as its own pattern generator draws it, by `scripts/bake-mark.mjs`.
		picture={
			<img
				className={styles.splash}
				src={markPicture}
				alt={`The ${APP_NAME} mark, three points joined by lines of light`}
			/>
		}
		aside={<SupportLink />}
	>
		<div className={styles.words}>
			<p className={styles.name}>{APP_NAME}</p>

			<p className={styles.tagline}>{APP_TAGLINE}.</p>

			<p>{`${APP_NAME} is free, has no ads, and is made by one developer.`}</p>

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
					An infinite art machine for wallpapers and other vector art, still or moving. No AI, just
					math.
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
