import { useState } from "react";

import { BigButton } from "../BigButton";
import { Button, IconButton, IconButtonGroup, LinkButton, PageButton } from "../Button";
import { Kbd } from "../Kbd";
import { type TAlign } from "../KitGallery";
import { PictureTile } from "../PictureTile";
import { Tooltip } from "../Tooltip";
import { useDone } from "../useDone";

import { Block, Row, said } from "./GalleryParts";

import styles from "../KitGallery.module.css";

type TTool = "select" | "edit" | "pen" | "line" | "dot";

const TOOLS: { value: TTool; label: string; shortcut: string }[] = [
	{ value: "select", label: "Select", shortcut: "V" },
	{ value: "edit", label: "Edit points", shortcut: "A" },
	{ value: "pen", label: "Pen", shortcut: "P" },
	{ value: "line", label: "Line", shortcut: "L" },
	{ value: "dot", label: "Dot", shortcut: "D" },
];

export const ButtonsBlock = () => {
	const [tool, setTool] = useState<TTool>("select");
	const [isRecording, setIsRecording] = useState(true);
	const [hasKeyframe, setHasKeyframe] = useState(true);
	const [snapsToGrid, setSnapsToGrid] = useState(true);
	const [align, setAlign] = useState<TAlign>("left");
	const [isHeld, setIsHeld] = useState(true);
	const [picked, setPicked] = useState("A button");
	const { isDone, markDone } = useDone();
	const [isMaking, setIsMaking] = useState(false);

	return (
		<Block title="Buttons">
			<Row caption="Button, md">
				<Button variant="primary" onClick={() => said("Primary")}>
					Export
				</Button>

				<Button onClick={() => said("Secondary")}>Secondary</Button>

				<Button variant="ghost" onClick={() => said("Ghost")}>
					Ghost
				</Button>

				<Button variant="danger" onClick={() => said("Danger")}>
					Delete
				</Button>

				<Button icon="download" onClick={() => said("With an icon")}>
					With an icon
				</Button>

				<Button disabled>Disabled</Button>
			</Row>

			<Row caption="Button, sm">
				<Button size="sm" variant="primary" icon="plus" onClick={() => said("Add keyframe")}>
					Add keyframe
				</Button>

				<Button size="sm" onClick={() => said("Secondary")}>
					Secondary
				</Button>

				<Button size="sm" variant="ghost" icon="reset" onClick={() => said("Reset")}>
					Reset
				</Button>

				<Button size="sm" variant="danger" icon="trash" onClick={() => said("Delete")}>
					Delete
				</Button>

				<Button
					size="sm"
					variant="ghost"
					icon={isHeld ? "lock" : "unlock"}
					isActive={isHeld}
					onClick={() => setIsHeld(!isHeld)}
				>
					Stays pressed
				</Button>
			</Row>

			<Row caption="Done and busy">
				<LinkButton href="/kit">A link out</LinkButton>

				<PageButton to="/patterns">Another page</PageButton>

				<PageButton to="/patterns" variant="primary" size="lg">
					A page's main action
				</PageButton>

				<Button icon="link" isDone={isDone("link")} onClick={() => markDone("link")}>
					Copy link
				</Button>

				<Button
					icon="download"
					isBusy={isMaking}
					isDone={isDone("png")}
					onClick={() => {
						setIsMaking(true);
						setTimeout(() => {
							setIsMaking(false);
							markDone("png");
						}, 1200);
					}}
				>
					PNG
				</Button>

				<IconButton
					size="sm"
					icon="copy"
					label="Copy"
					isDone={isDone("copy")}
					onClick={() => markDone("copy")}
				/>
			</Row>

			<Row caption="Button, block">
				<div className={styles.narrow}>
					<Button block icon="plus" onClick={() => said("Add effect")}>
						Add effect
					</Button>
				</div>
			</Row>

			<Row caption="IconButton, lg (tools)">
				{TOOLS.map((entry) => (
					<IconButton
						key={entry.value}
						icon={entry.value}
						label={entry.label}
						shortcut={entry.shortcut}
						size="lg"
						tooltipSide="bottom"
						isActive={tool === entry.value}
						onClick={() => setTool(entry.value)}
					/>
				))}
			</Row>

			<Row caption="IconButton, md">
				<IconButton icon="undo" label="Undo" shortcut="Ctrl+Z" onClick={() => said("Undo")} />

				<IconButton
					icon="redo"
					label="Redo"
					shortcut="Ctrl+Shift+Z"
					disabled
					onClick={() => said("Redo")}
				/>

				<IconButton
					icon="magnet"
					label="Snap to grid"
					isActive={snapsToGrid}
					onClick={() => setSnapsToGrid(!snapsToGrid)}
				/>

				<IconButton
					icon="record"
					label="Auto-key"
					tone="hot"
					isActive={isRecording}
					onClick={() => setIsRecording(!isRecording)}
				/>

				<IconButton
					icon={hasKeyframe ? "keyframeFilled" : "keyframe"}
					label={hasKeyframe ? "Remove keyframe" : "Add keyframe"}
					tone="amber"
					isActive={hasKeyframe}
					onClick={() => setHasKeyframe(!hasKeyframe)}
				/>
			</Row>

			<Row caption="IconButton, sm">
				<IconButton icon="eye" label="Hide" size="sm" onClick={() => said("Hide")} />

				<IconButton icon="lock" label="Lock" size="sm" isActive onClick={() => said("Lock")} />

				<IconButton icon="trash" label="Delete" size="sm" onClick={() => said("Delete")} />
			</Row>

			<Row caption="IconButtonGroup">
				<IconButtonGroup>
					<IconButton
						icon="alignLeft"
						label="Align left"
						isActive={align === "left"}
						onClick={() => setAlign("left")}
					/>

					<IconButton
						icon="alignCenterH"
						label="Align centre"
						isActive={align === "center"}
						onClick={() => setAlign("center")}
					/>

					<IconButton
						icon="alignRight"
						label="Align right"
						isActive={align === "right"}
						onClick={() => setAlign("right")}
					/>
				</IconButtonGroup>

				<IconButtonGroup>
					<IconButton
						icon="flipH"
						label="Flip horizontally"
						size="sm"
						onClick={() => said("Flip")}
					/>

					<IconButton icon="flipV" label="Flip vertically" size="sm" onClick={() => said("Flip")} />

					<IconButton icon="rotateCw" label="Turn 90°" size="sm" onClick={() => said("Turn")} />
				</IconButtonGroup>
			</Row>

			<Row caption="Picture tiles">
				{["One", "Another"].map((name) => (
					<PictureTile
						key={name}
						name={name}
						isPicked={name === picked}
						onPick={() => setPicked(name)}
					>
						<span className={styles.tilePicture} />
					</PictureTile>
				))}
			</Row>

			<Row caption="Big buttons, for a page of few things">
				<BigButton color="#f6ecd6" size="xl" onClick={() => {}}>
					Print
				</BigButton>

				<BigButton onClick={() => {}}>Save</BigButton>

				<BigButton color="#3563cf" size="md" isActive onClick={() => {}}>
					Blue
				</BigButton>
			</Row>

			<Row caption="Tooltip, Kbd">
				<Tooltip label="A tooltip on any element" shortcut="Shift+T">
					<span className={styles.hoverTarget}>Hover me</span>
				</Tooltip>

				<span>
					Press <Kbd>Ctrl</Kbd> <Kbd>K</Kbd> to add a keyframe
				</span>
			</Row>
		</Block>
	);
};
