import { useState } from "react";

import { gradientToLink } from "#/editor/gradients/gradientLink";
import { inPlaceOf } from "#/editor/gradients/loop";
import { READY_GRADIENTS, readyAsItCame, readyIn } from "#/editor/gradients/readyGradients";
import { READY_LOOPS } from "#/editor/gradients/readyLoops";
import { saveGradient, useSavedGradients } from "#/editor/gradients/savedGradients";

import { Button, PictureTile } from "../../kit";
import { LoopPicture } from "../LoopPicture";
import { pictureOfReady } from "../readyPicture";

import { SavedTiles } from "./SavedTiles";
import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

/** The ready-made ones, each by its picture, the loops among them first. */
const ReadyTiles = ({ gradient, onChange }: IGradientShelfProps) => {
	const inHand = readyAsItCame(gradient);

	return (
		<fieldset className={styles.tiles} aria-label="Ready-made gradients">
			{READY_LOOPS.map((ready) => (
				<PictureTile
					key={ready.id}
					name={ready.name}
					label={`${ready.name}, a loop`}
					isPicked={false}
					onPick={() => onChange(readyIn(ready, gradient))}
				>
					<LoopPicture through={ready.through} />
				</PictureTile>
			))}

			{READY_GRADIENTS.map((ready) => (
				<PictureTile
					key={ready.id}
					name={ready.name}
					isPicked={ready.id === inHand?.id}
					onPick={() => onChange(inPlaceOf(gradient, readyIn(ready, gradient)))}
				>
					<img
						className={styles.picture}
						src={pictureOfReady(ready.id)}
						width={640}
						height={400}
						alt=""
						loading="lazy"
						decoding="async"
						draggable={false}
					/>
				</PictureTile>
			))}
		</fieldset>
	);
};

/** The gradients to go on from: those that come with the app, and those saved here. */
export const ReadyShelf = ({ gradient, onChange }: IGradientShelfProps) => {
	const saved = useSavedGradients((s) => s.saved);
	const [wantsSaved, setWantsSaved] = useState(false);
	const showsSaved = wantsSaved && saved.length > 0;
	const link = gradientToLink(gradient);
	const isSaved = saved.some((one) => one.link === link);

	return (
		<>
			<div className={styles.head}>
				<Button
					size="sm"
					variant={showsSaved ? "ghost" : "solid"}
					isActive={!showsSaved}
					onClick={() => setWantsSaved(false)}
				>
					Ready-made
				</Button>

				<Button
					size="sm"
					variant={showsSaved ? "solid" : "ghost"}
					isActive={showsSaved}
					disabled={saved.length === 0}
					disabledReason="None saved yet"
					onClick={() => setWantsSaved(true)}
				>
					{saved.length > 0 ? `Saved ${saved.length}` : "Saved"}
				</Button>

				<Button
					size="sm"
					variant="ghost"
					icon="save"
					disabled={isSaved}
					disabledReason="Saved already"
					onClick={() => setWantsSaved(saveGradient(gradient))}
				>
					Save this one
				</Button>
			</div>

			{showsSaved ? (
				<SavedTiles saved={saved} gradient={gradient} onChange={onChange} />
			) : (
				<ReadyTiles gradient={gradient} onChange={onChange} />
			)}
		</>
	);
};
