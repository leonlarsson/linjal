import { notify } from "#/editor/asking/toasts";
import { startScene } from "#/editor/pixels/startScene";
import { AGENT_PATHS } from "#/lib/agentAnswers";
import { APP_URL } from "#/lib/app";

import { Button, useDone } from "../kit";

import { pixelSceneOf } from "./pixelScenes";

import styles from "./AskAgent.module.css";

const SCENE = pixelSceneOf("winter-night");
const ASK = `Read ${APP_URL.replace("https://", "")}${AGENT_PATHS.index}, then make me a pixel art scene of a snowy village at night.`;

/**
 * That a program can draw here too, with the words to ask one with.
 * Small and last on the page, and without the word AI: many who draw don't care for it.
 */
export const AskAgent = () => {
	const { isDone, markDone } = useDone();
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(ASK);
			markDone("", "Copied");
		} catch {
			notify("Couldn't copy it", "This browser didn't allow it.", "error");
		}
	};

	return (
		<section className={styles.ask} aria-label="Not an artist?">
			<button
				type="button"
				className={styles.picture}
				aria-label={`Open ${SCENE.name}, a pixel picture`}
				onClick={() => void startScene(SCENE.id)}
			>
				<img src={SCENE.picture} alt="" loading="lazy" decoding="async" draggable={false} />
			</button>

			<div className={styles.words}>
				<h2 className={styles.title}>Not an artist?</h2>

				<p className={styles.about}>
					No problem. A chat assistant that reads web pages can make pixel art for you to open here.
					Paste it this.
				</p>
			</div>

			<div className={styles.asking}>
				<p className={styles.prompt}>{ASK}</p>

				<span className={styles.copy}>
					<Button icon="copy" isDone={isDone()} onClick={() => void copy()}>
						Copy
					</Button>
				</span>
			</div>
		</section>
	);
};
