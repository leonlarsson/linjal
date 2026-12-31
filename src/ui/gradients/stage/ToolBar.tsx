import { formatForDisplay } from "@tanstack/react-hotkeys";

import type { TGradientTool } from "#/editor/gradients/bends";

import { Button, IconButton } from "../../kit";

import styles from "./ToolBar.module.css";

const TOOLS: { value: TGradientTool; label: string; about?: string }[] = [
	{ value: "pull", label: "Pull" },
	{ value: "twirl", label: "Twirl", about: "Drag sideways" },
	{ value: "swell", label: "Swell", about: "Drag up or down" },
	{ value: "stir", label: "Stir" },
	{ value: "comb", label: "Comb" },
	{ value: "drop", label: "Drop" },
	{ value: "move", label: "Move", about: "Scroll to zoom" },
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

			<span className={styles.side}>
				<IconButton
					icon="trash"
					label={hasPicked || bendCount < 2 ? "Remove bend" : "Remove last bend"}
					disabled={bendCount === 0}
					about={bendCount === 0 ? "No bends yet" : undefined}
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
			</span>
		</div>
	</div>
);
