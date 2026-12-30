import { useState } from "react";

import { notify } from "#/editor/asking/toasts";
import { AGENT_PATHS } from "#/lib/agentAnswers";
import { APP_URL } from "#/lib/app";

import { Button, Segmented, useDone } from "../kit";
import { TEMPLATES } from "../shell/templates";

import patternPicture from "./pictures/patterns/glassblower.webp";
import { pixelSceneOf } from "./pixelScenes";

import styles from "./AskAgent.module.css";

/** What can be asked for: the words after the address to read, and a picture of that. Another is another entry. */
const ASKS = [
	{
		id: "pattern",
		label: "Pattern",
		ask: "make me a pattern of glass circles lit in amber.",
		picture: patternPicture,
	},
	{
		id: "vector",
		label: "Vector art",
		ask: "draw me the solar system as vector art.",
		picture: TEMPLATES.find(({ id }) => id === "solar-system")?.picture,
	},
	{
		id: "pixel",
		label: "Pixel art",
		ask: "make me a pixel art scene of a snowy village at night.",
		picture: pixelSceneOf("winter-night").picture,
	},
];
const READ = `Read ${APP_URL.replace("https://", "")}${AGENT_PATHS.index}, then `;

/** That an AI can make things here too, with the words to ask one with. Last on the page. */
export const AskAgent = () => {
	const [askedId, setAskedId] = useState(ASKS[0].id);
	const { isDone, markDone } = useDone();
	const { ask, picture } = ASKS.find(({ id }) => id === askedId) ?? ASKS[0];
	const words = READ + ask;
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(words);
			markDone("", "Copied");
		} catch {
			notify("Couldn't copy it", "This browser didn't allow it.", "error");
		}
	};

	return (
		<section className={styles.ask} aria-label="Not an artist?">
			<img
				className={styles.picture}
				src={picture}
				alt=""
				loading="lazy"
				decoding="async"
				draggable={false}
			/>

			<div className={styles.words}>
				<h2>Not an artist?</h2>

				<p className={styles.about}>
					Get your AI to make it, then open it here and change what you like.
				</p>

				<Segmented
					label="What to ask for"
					size="bar"
					value={askedId}
					options={ASKS.map(({ id, label }) => ({ value: id, label }))}
					onChange={setAskedId}
				/>

				<div className={styles.asking}>
					<p className={styles.prompt}>{words}</p>

					<Button variant="primary" icon="copy" isDone={isDone()} onClick={() => void copy()}>
						Copy
					</Button>
				</div>
			</div>
		</section>
	);
};
