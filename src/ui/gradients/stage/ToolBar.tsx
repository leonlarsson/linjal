import { formatForDisplay } from "@tanstack/react-hotkeys";
import { type ReactNode, useRef } from "react";

import type { TGradientTool } from "#/editor/gradients/bends";

import { Button, IconButton } from "../../kit";

import styles from "./ToolBar.module.css";

const TOOLS: { value: TGradientTool; label: string; about?: string }[] = [
	{ value: "pull", label: "Stretch" },
	{ value: "twirl", label: "Twirl", about: "Drag sideways" },
	{ value: "swell", label: "Swell", about: "Drag up or down" },
	{ value: "stir", label: "Stir" },
	{ value: "comb", label: "Comb" },
	{ value: "drop", label: "Drop" },
	{ value: "place", label: "Place" },
	{ value: "move", label: "Move", about: "Scroll to zoom" },
];

interface IToolBarProps {
	tool: TGradientTool;
	onTool: (tool: TGradientTool) => void;
	/** Whether the colors of a mesh can be placed. */
	canPlace: boolean;
	/** What the bin takes away, and why it can't now. */
	removing: { label: string; why?: string };
	bendCount: number;
	onRemove: () => void;
	onSmooth: () => void;
	isPlaying: boolean;
	onPlay: () => void;
	onFullScreen: () => void;
	/** Takes a song for the picture to move to. */
	onSong: (file: File) => void;
	isOpeningSong: boolean;
	/** The song in hand, over the tools. */
	song: ReactNode;
	/** Said over the tools until the picture was first taken hold of. */
	hint: string | null;
}

/** What a hand on the picture does, and Play: over the picture, near where the hand is. */
export const ToolBar = ({
	tool,
	onTool,
	canPlace,
	removing,
	bendCount,
	onRemove,
	onSmooth,
	isPlaying,
	onPlay,
	onFullScreen,
	onSong,
	isOpeningSong,
	song,
	hint,
}: IToolBarProps) => {
	const songs = useRef<HTMLInputElement>(null);

	return (
		<div className={styles.tools}>
			{hint && (
				<p className={styles.hint} role="note">
					{hint}
				</p>
			)}

			{song}

			<div className={styles.bar} role="toolbar" aria-label="Tools">
				{TOOLS.map(({ value, label, about }) => (
					<Button
						key={value}
						variant={tool === value ? "soft" : "ghost"}
						isActive={tool === value}
						hint={about}
						disabledReason={value === "place" && !canPlace ? "Only for Mesh" : undefined}
						disabled={value === "place" && !canPlace}
						onClick={() => onTool(value)}
					>
						{label}
					</Button>
				))}

				<span className={styles.side}>
					<IconButton
						icon="trash"
						label={removing.label}
						disabled={removing.why !== undefined}
						about={removing.why}
						onClick={onRemove}
					/>

					<IconButton
						icon="eraser"
						label="Remove all bends"
						disabled={bendCount === 0}
						about={bendCount === 0 ? "No bends yet" : undefined}
						onClick={onSmooth}
					/>

					<span className={styles.seam} />

					<IconButton
						icon={isPlaying ? "pause" : "play"}
						label={isPlaying ? "Pause" : "Play"}
						shortcut={formatForDisplay("Space")}
						onClick={onPlay}
					/>

					<IconButton
						icon="music"
						label="Move to a song…"
						disabled={isOpeningSong}
						about={isOpeningSong ? "Opening it" : undefined}
						onClick={() => songs.current?.click()}
					/>

					<input
						ref={songs}
						type="file"
						accept="audio/*"
						hidden
						onChange={(event) => {
							const [file] = event.target.files ?? [];
							event.target.value = "";

							if (file) {
								onSong(file);
							}
						}}
					/>

					<IconButton
						icon="maximize"
						label="Full screen"
						shortcut={formatForDisplay("F")}
						onClick={onFullScreen}
					/>
				</span>
			</div>
		</div>
	);
};
