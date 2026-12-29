import { notify } from "#/editor/asking/toasts";
import { startScene } from "#/editor/pixels/startScene";
import { AGENT_PATHS } from "#/lib/agentAnswers";
import { APP_URL } from "#/lib/app";

import { useDone } from "../kit";

import { pixelSceneOf } from "./pixelScenes";

import styles from "./AskAgent.module.css";

const SCENE = pixelSceneOf("winter-night");
const ASK = `Read ${APP_URL.replace("https://", "")}${AGENT_PATHS.index}, then make me a pixel art scene of a snowy village at night.`;

/** That a program can draw here too, with the words to ask one with. */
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
		<section className={styles.ask} aria-label="Ask an AI to draw it">
			<button
				type="button"
				className={styles.picture}
				aria-label={`Open ${SCENE.name}, a pixel picture`}
				onClick={() => void startScene(SCENE.id)}
			>
				<img src={SCENE.picture} alt="" loading="lazy" decoding="async" draggable={false} />
			</button>

			<div className={styles.words}>
				<h2 className={styles.title}>Ask an AI to draw it</h2>

				<p className={styles.about}>
					An AI agent that can open web pages can make pixel art here. It reads the guide, builds
					the scene from over 600 ready-made things, and gives you a drawing to open and change.
				</p>

				<p className={styles.prompt}>{ASK}</p>

				<button type="button" className={styles.copy} onClick={() => void copy()}>
					{isDone() ? "Copied" : "Copy this"}
				</button>
			</div>
		</section>
	);
};
