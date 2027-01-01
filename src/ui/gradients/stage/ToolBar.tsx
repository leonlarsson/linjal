import { formatForDisplay } from "@tanstack/react-hotkeys";
import { type ReactNode, useRef } from "react";

import type { TGradientTool } from "#/editor/gradients/bends";

import { Button, IconButton } from "../../kit";
import { SpeedMenu } from "../../timeline/SpeedMenu";
import { FileInput } from "../FileInput";
import { ROAM_ABOUT } from "../roam/useRoam";
import { RoomButton } from "../song/RoomButton";
import type { TRoomInHand } from "../song/useRoom";

import styles from "./ToolBar.module.css";

const TOOLS: { value: TGradientTool; label: string; about?: string }[] = [
	{ value: "pull", label: "Stretch" },
	{ value: "twirl", label: "Twirl", about: "Drag sideways" },
	{ value: "swell", label: "Swell", about: "Drag up or down" },
	{ value: "stir", label: "Stir" },
	{ value: "comb", label: "Comb" },
	{ value: "drop", label: "Drop" },
	{ value: "draw", label: "Draw" },
	{ value: "place", label: "Place" },
	{ value: "move", label: "Move", about: "Scroll to zoom" },
];

interface IToolBarProps {
	tool: TGradientTool;
	onTool: (tool: TGradientTool) => void;
	/** Whether the colors of a mesh can be placed. */
	canPlace: boolean;
	/** What the bin and the eraser remove, and why they can't now. */
	removing: { label: string; why?: string };
	clearing: { label: string; why?: string };
	onRemove: () => void;
	onClear: () => void;
	isPlaying: boolean;
	onPlay: () => void;
	/** Of one by itself: in a loop each has its own, in the loop's strip. */
	speed: number | null;
	onSpeed: (speed: number) => void;
	onFullScreen: () => void;
	/** Has it go on into others over the whole screen. */
	onRoam: () => void;
	/** Takes a song for the picture to move to. */
	onSong: (file: File) => void;
	isOpeningSong: boolean;
	room: TRoomInHand;
	/** What lies over the tools: the song in hand, and what a ribbon is made of. */
	over: ReactNode;
	/** Said over the tools until the picture was first taken hold of. */
	hint: string | null;
}

/** What a hand on the picture does, and Play: over the picture, near where the hand is. */
export const ToolBar = ({
	tool,
	onTool,
	canPlace,
	removing,
	clearing,
	onRemove,
	onClear,
	isPlaying,
	onPlay,
	speed,
	onSpeed,
	onFullScreen,
	onRoam,
	onSong,
	isOpeningSong,
	room,
	over,
	hint,
}: IToolBarProps) => {
	const songs = useRef<HTMLInputElement>(null);

	return (
		<div className={styles.tools}>
			<div className={styles.over}>
				{hint && (
					<p className={styles.hint} role="note">
						{hint}
					</p>
				)}

				{over}
			</div>

			<div className={styles.bar} role="toolbar" aria-label="Tools">
				<span className={styles.kinds}>
					{TOOLS.map(({ value, label, about }) => (
						<Button
							key={value}
							variant={tool === value ? "soft" : "ghost"}
							isActive={tool === value}
							hint={about}
							disabledReason={value === "place" && !canPlace ? "Only for Mesh" : undefined}
							disabled={value === "place" && !canPlace}
							onClick={(event) => {
								onTool(value);
								event.currentTarget.scrollIntoView({ block: "nearest", inline: "center" });
							}}
						>
							{label}
						</Button>
					))}
				</span>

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
						label={clearing.label}
						disabled={clearing.why !== undefined}
						about={clearing.why}
						onClick={onClear}
					/>

					<span className={styles.seam} />

					<IconButton
						icon={isPlaying ? "pause" : "play"}
						label={isPlaying ? "Pause" : "Play"}
						shortcut={formatForDisplay("Space")}
						onClick={onPlay}
					/>

					{speed !== null && <SpeedMenu speed={speed} onChange={onSpeed} />}

					<IconButton
						icon="music"
						label="Move to a song…"
						disabled={isOpeningSong}
						about={isOpeningSong ? "Opening it" : undefined}
						onClick={() => songs.current?.click()}
					/>

					<FileInput ref={songs} accept="audio/*" onFile={onSong} />

					<RoomButton room={room} />

					<IconButton
						icon="maximize"
						label="Full screen"
						shortcut={formatForDisplay("F")}
						onClick={onFullScreen}
					/>

					<IconButton icon="endless" label="Roam" about={ROAM_ABOUT} onClick={onRoam} />
				</span>
			</div>
		</div>
	);
};
