import { useHotkeys } from "@tanstack/react-hotkeys";
import { type ReactNode, type Ref, useId } from "react";

import { unlessTyping } from "#/editor/asking/typing";
import type { IKeptDoc } from "#/editor/keeping/persistence";
import { sizeWords } from "#/editor/keeping/startingDocs";
import { APP_NAME } from "#/lib/app";
import { timeSince } from "#/lib/timeSince";

import { Button, IconButton, Segmented, useDialogInFront } from "../kit";
import { UndoButtons } from "../shell/UndoButtons";

import { KeptDocMenu } from "./KeptDocMenu";
import { REPEATS, type TDrawnLines } from "./useDrawnLines";

import styles from "./HomeBand.module.css";

interface IHomeBandProps {
	kind: "draw" | "last";
	name: string;
	about: ReactNode;
	tools: ReactNode;
	/** The one way on. */
	go: ReactNode;
}

/** The line under the large place: what's in it, by a name as large as the generator's, and what's done with it. */
const HomeBand = ({ kind, name, about, tools, go }: IHomeBandProps) => (
	<div className={styles.band} data-kind={kind}>
		<h1 className={styles.name}>{name}</h1>

		<p className={styles.about}>{about}</p>

		{/* The keyboard gets to them as they're seen: Continue comes first, opening a drawing last. */}
		{kind === "last" && <div className={styles.go}>{go}</div>}

		<div className={styles.tools}>{tools}</div>

		{kind === "draw" && <div className={styles.go}>{go}</div>}
	</div>
);

interface IDrawBandProps {
	lines: TDrawnLines;
	/** Puts back what the place to draw took the room of; none where it's always there. */
	back?: { name: string; ref: Ref<HTMLButtonElement>; onClick: () => void };
}

export const DrawBand = ({ lines, back }: IDrawBandProps) => {
	const repeats = useId();
	useHotkeys(
		(
			[
				["Mod+Z", "Undo", lines.canUndo, lines.undo],
				["Mod+Shift+Z", "Redo", lines.canRedo, lines.redo],
				["Mod+Y", "Redo", lines.canRedo, lines.redo],
			] as const
		).map(([hotkey, name, isOn, act]) => {
			const key = unlessTyping(() => isOn && act());

			return { hotkey, ...key, options: { ...key.options, meta: { name } } };
		}),
		{ enabled: !useDialogInFront() },
	);

	return (
		<HomeBand
			kind="draw"
			name={APP_NAME}
			about="Draw a line"
			tools={
				<>
					<span className={styles.repeats}>
						<span id={repeats} className={styles.label}>
							Repeats
						</span>

						<Segmented
							labelledBy={repeats}
							keepsLabelsWhole
							value={lines.repeats}
							options={[...REPEATS]}
							onChange={lines.setRepeats}
						/>
					</span>

					<span className={styles.icons}>
						<span className={styles.die}>
							<IconButton icon="dice" label="Add a random line" onClick={lines.addReadyLine} />
						</span>

						<UndoButtons
							canUndo={lines.canUndo}
							canRedo={lines.canRedo}
							onUndo={lines.undo}
							onRedo={lines.redo}
						/>

						<IconButton
							icon="trash"
							label="Clear"
							disabled={lines.lines.length === 0}
							onClick={lines.clear}
						/>
					</span>
				</>
			}
			go={
				<>
					{back && (
						<Button
							ref={back.ref}
							variant="ghost"
							icon="chevronLeft"
							aria-label={`Back to ${back.name}`}
							onClick={back.onClick}
						>
							Back
						</Button>
					)}

					<Button
						disabled={lines.lines.length === 0}
						disabledReason="Draw a line first."
						onClick={() => void lines.open()}
					>
						Open in editor
					</Button>
				</>
			}
		/>
	);
};

interface ILastBandProps {
	kept: IKeptDoc;
	drawRef: Ref<HTMLButtonElement>;
	onDraw: () => void;
	onContinue: () => void;
	/** Called after the documents changed, to read them again. */
	onChange: () => void;
}

export const LastBand = ({ kept, drawRef, onDraw, onContinue, onChange }: ILastBandProps) => (
	<HomeBand
		kind="last"
		name={kept.name}
		about={
			<>
				{`Changed ${timeSince(kept.changedAt)}`}

				<span className={styles.size}>, {sizeWords(kept)}</span>
			</>
		}
		tools={
			<>
				<Button ref={drawRef} variant="ghost" icon="pencil" onClick={onDraw}>
					Draw a line
				</Button>

				<KeptDocMenu kept={kept} onChange={onChange} />
			</>
		}
		go={
			<Button variant="primary" onClick={onContinue}>
				Continue
			</Button>
		}
	/>
);
