import { formatForDisplay } from "@tanstack/react-hotkeys";

import type { TGradientTool } from "#/editor/gradients/bends";

import { Button, IconButton } from "../../kit";

import styles from "./ToolBar.module.css";

const TOOLS: { value: TGradientTool; label: string; about: string }[] = [
	{
		value: "pull",
		label: "Pull",
		about: "Press anywhere and pull. Two fingers turn and size it too.",
	},
	{ value: "twirl", label: "Twirl", about: "Press anywhere, then drag sideways to twirl it." },
	{
		value: "swell",
		label: "Swell",
		about: "Press anywhere, then drag up to swell it, or down to pinch it.",
	},
	{
		value: "move",
		label: "Move",
		about: "Moves the whole of it. The wheel or two fingers size it.",
	},
];

interface IToolBarProps {
	tool: TGradientTool;
	onTool: (tool: TGradientTool) => void;
	hasPicked: boolean;
	bendCount: number;
	onRemove: () => void;
	onSmooth: () => void;
	isPlaying: boolean;
	onPlay: () => void;
	/** Said over the tools until the picture was first taken hold of. */
	hint: string | null;
}

/** What a hand on the picture does, and Play: over the picture, near where the hand is. */
export const ToolBar = ({
	tool,
	onTool,
	hasPicked,
	bendCount,
	onRemove,
	onSmooth,
	isPlaying,
	onPlay,
	hint,
}: IToolBarProps) => (
	<div className={styles.tools}>
		{hint && (
			<p className={styles.hint} role="note">
				{hint}
			</p>
		)}

		<div className={styles.bar} role="toolbar" aria-label="Tools">
			{TOOLS.map(({ value, label, about }) => (
				<Button
					key={value}
					variant={tool === value ? "soft" : "ghost"}
					isActive={tool === value}
					hint={about}
					onClick={() => onTool(value)}
				>
					{label}
				</Button>
			))}

			<span className={styles.seam} />

			<IconButton
				icon="trash"
				label={bendCount > 1 && !hasPicked ? "Take the last bend away" : "Take the bend away"}
				disabled={bendCount === 0}
				about={bendCount === 0 ? "There are none yet: pull the picture to make one." : undefined}
				onClick={onRemove}
			/>

			<IconButton
				icon="eraser"
				label="Smooth it all out"
				disabled={bendCount === 0}
				about={bendCount === 0 ? "Nothing's bent." : "Takes every bend away."}
				onClick={onSmooth}
			/>

			<span className={styles.seam} />

			<IconButton
				icon={isPlaying ? "pause" : "play"}
				label={isPlaying ? "Pause" : "Play"}
				shortcut={formatForDisplay("Space")}
				onClick={onPlay}
			/>
		</div>
	</div>
);
