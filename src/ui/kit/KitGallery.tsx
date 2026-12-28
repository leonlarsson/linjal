import { type ReactNode, useState } from "react";

import { notify } from "#/editor/asking/toasts";

import { BigButton } from "./BigButton";
import { Button, IconButton, IconButtonGroup, LinkButton, PageButton } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";
import { Dialog } from "./Dialog";
import {
	AnchorField,
	BetweenField,
	ColorField,
	ColorPicker,
	ColorSwatch,
	Field,
	FieldRow,
	Hint,
	LabeledSwitch,
	NumberField,
	NumbersField,
	OwnedFields,
	PickField,
	SegmentedField,
	SelectField,
	SliderField,
	Switch,
	SwitchField,
	TextField,
	VectorField,
} from "./fields";
import { ICON_NAMES, Icon } from "./Icon";
import { Kbd } from "./Kbd";
import {
	ContextMenu,
	Menu,
	MenuCheckboxItem,
	MenuGroupLabel,
	MenuItem,
	MenuLinkItem,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuSeparator,
	MenuTrigger,
	SplitButton,
	SubMenu,
} from "./Menu";
import { MenuBar, MenuBarMenu } from "./MenuBar";
import { PictureTile } from "./PictureTile";
import { Popover } from "./Popover";
import { RailTabs } from "./RailTabs";
import { Section } from "./Section";
import { TabPanel, Tabs } from "./Tabs";
import { Toaster } from "./Toaster";
import { Tooltip, TooltipProvider } from "./Tooltip";
import { useDone } from "./useDone";

import styles from "./KitGallery.module.css";

type TCap = "butt" | "round" | "square";
type TJoin = "miter" | "round" | "bevel";
type TPaintKind = "solid" | "linear" | "radial" | "dots" | "hatch";
type TAlign = "left" | "center" | "right";
type TTool = "select" | "edit" | "pen" | "line" | "dot";
type TPanel = "shape" | "effects" | "document";
type TSnap = "grid" | "points" | "off";

/** A long list, for the dropdown that's searched. */
const PICK_OPTIONS = Array.from({ length: 24 }, (_, i) => ({
	value: `orbit-${i + 1}`,
	label: `Orbit ${i + 1}`,
}));

const SWATCHES = [
	"#2ff0b4",
	"#74f8d0",
	"#ff4d3d",
	"#ffb224",
	"#7c5cff",
	"#3aa0ff",
	"#ff5fd2",
	"#dbe6e3",
	"#7d8b88",
	"#050608",
	"#2ff0b480",
	"#ff4d3d40",
];

const TOOLS: { value: TTool; label: string; shortcut: string }[] = [
	{ value: "select", label: "Select", shortcut: "V" },
	{ value: "edit", label: "Edit points", shortcut: "A" },
	{ value: "pen", label: "Pen", shortcut: "P" },
	{ value: "line", label: "Line", shortcut: "L" },
	{ value: "dot", label: "Dot", shortcut: "D" },
];

/** One titled block of the page. */
const Block = ({ title, children }: { title: string; children: ReactNode }) => {
	return (
		<section className={styles.block}>
			<h2 className={styles.blockTitle}>{title}</h2>

			{children}
		</section>
	);
};

/** A row of parts with a small caption saying what they are. */
const Row = ({ caption, children }: { caption: string; children: ReactNode }) => {
	return (
		<div className={styles.row}>
			<span className={styles.caption}>{caption}</span>

			<div className={styles.rowParts}>{children}</div>
		</div>
	);
};

const said = (what: string) => notify(what);

const ButtonsBlock = () => {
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

const MenusBlock = () => {
	const [showsGrid, setShowsGrid] = useState(true);
	const [showsRulers, setShowsRulers] = useState(false);
	const [snap, setSnap] = useState<TSnap>("grid");
	const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);

	return (
		<Block title="Menus">
			<Row caption="MenuBar">
				<div className={styles.bar}>
					<MenuBar>
						<MenuBarMenu label="File">
							<MenuItem label="New" icon="file" shortcut="Ctrl+N" onClick={() => said("New")} />

							<MenuItem
								label="Open…"
								icon="folder"
								shortcut="Ctrl+O"
								onClick={() => said("Open")}
							/>

							<MenuItem label="Save" icon="save" shortcut="Ctrl+S" onClick={() => said("Save")} />

							<MenuSeparator />

							<SubMenu label="Export" icon="download">
								<MenuItem label="PNG" icon="image" onClick={() => said("PNG")} />

								<MenuItem label="GIF" icon="film" onClick={() => said("GIF")} />

								<MenuItem
									label="SVG"
									description="Lines stay lines; glow is left out"
									onClick={() => said("SVG")}
								/>
							</SubMenu>
						</MenuBarMenu>

						<MenuBarMenu label="Edit">
							<MenuItem label="Undo" icon="undo" shortcut="Ctrl+Z" onClick={() => said("Undo")} />

							<MenuItem
								label="Redo"
								icon="redo"
								shortcut="Ctrl+Shift+Z"
								disabled
								onClick={() => {}}
							/>

							<MenuSeparator />

							<MenuItem label="Cut" icon="cut" shortcut="Ctrl+X" onClick={() => said("Cut")} />

							<MenuItem label="Copy" icon="copy" shortcut="Ctrl+C" onClick={() => said("Copy")} />

							<MenuItem
								label="Paste"
								icon="paste"
								shortcut="Ctrl+V"
								onClick={() => said("Paste")}
							/>

							<MenuSeparator />

							<MenuItem
								label="Delete"
								icon="trash"
								shortcut="Del"
								tone="danger"
								onClick={() => said("Delete")}
							/>
						</MenuBarMenu>

						<MenuBarMenu label="View">
							<MenuCheckboxItem
								label="Grid"
								shortcut="G"
								checked={showsGrid}
								onCheckedChange={setShowsGrid}
								keepOpen
							/>

							<MenuCheckboxItem
								label="Rulers"
								checked={showsRulers}
								onCheckedChange={setShowsRulers}
								keepOpen
							/>

							<MenuSeparator />

							<MenuGroupLabel>Snap to</MenuGroupLabel>

							<MenuRadioGroup value={snap} onValueChange={setSnap}>
								<MenuRadioItem value="grid" label="Grid" />

								<MenuRadioItem value="points" label="Points" />

								<MenuRadioItem value="off" label="Nothing" />
							</MenuRadioGroup>
						</MenuBarMenu>
					</MenuBar>
				</div>
			</Row>

			<Row caption="Menu">
				<Menu>
					<MenuTrigger>Arrange</MenuTrigger>

					<MenuPopup>
						<MenuItem
							label="Bring to front"
							icon="bringFront"
							shortcut="Ctrl+Shift+]"
							onClick={() => said("Bring to front")}
						/>

						<MenuItem
							label="Bring forward"
							icon="bringForward"
							shortcut="Ctrl+]"
							onClick={() => said("Bring forward")}
						/>

						<MenuItem
							label="Send backward"
							icon="sendBackward"
							shortcut="Ctrl+["
							onClick={() => said("Send backward")}
						/>

						<MenuItem
							label="Send to back"
							icon="sendBack"
							shortcut="Ctrl+Shift+["
							onClick={() => said("Send to back")}
						/>

						<MenuSeparator />

						<MenuLinkItem label="A link out" icon="coffee" href="/kit" tone="brand" />
					</MenuPopup>
				</Menu>

				<SplitButton
					icon="link"
					onClick={() => said("Copy link")}
					moreLabel="More ways to share"
					menu={<MenuItem label="Share this pattern…" onClick={() => said("Share this pattern")} />}
				>
					Copy link
				</SplitButton>

				<Menu>
					<MenuTrigger button={{ icon: "download" }}>Export</MenuTrigger>

					<MenuPopup>
						<MenuItem label="PNG" description="1920 × 1080 px" onClick={() => said("PNG")} />

						<MenuItem label="SVG" onClick={() => said("SVG")} />
					</MenuPopup>
				</Menu>

				<Menu>
					<MenuTrigger iconOnly label="More" tooltip="More">
						<Icon name="more" />
					</MenuTrigger>

					<MenuPopup align="end">
						<MenuCheckboxItem
							label="Grid"
							icon="grid"
							checked={showsGrid}
							onCheckedChange={setShowsGrid}
						/>

						<MenuItem label="Duplicate" icon="duplicate" onClick={() => said("Duplicate")} />

						<MenuItem label="Delete" icon="trash" tone="danger" onClick={() => said("Delete")} />
					</MenuPopup>
				</Menu>
			</Row>

			<Row caption="ContextMenu">
				<div
					className={styles.contextArea}
					onContextMenu={(event) => {
						event.preventDefault();
						setMenuAt({ x: event.clientX, y: event.clientY });
					}}
				>
					Right-click in here
				</div>

				<ContextMenu at={menuAt} onClose={() => setMenuAt(null)}>
					<MenuItem label="Copy" icon="copy" shortcut="Ctrl+C" onClick={() => said("Copy")} />

					<MenuItem label="Paste" icon="paste" shortcut="Ctrl+V" onClick={() => said("Paste")} />

					<MenuSeparator />

					<SubMenu label="Arrange" icon="layers">
						<MenuItem label="Bring to front" onClick={() => said("Bring to front")} />

						<MenuItem label="Send to back" onClick={() => said("Send to back")} />
					</SubMenu>

					<MenuItem label="Delete" icon="trash" tone="danger" onClick={() => said("Delete")} />
				</ContextMenu>
			</Row>
		</Block>
	);
};

const OverlaysBlock = () => {
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [isWideOpen, setIsWideOpen] = useState(false);
	const [isAsking, setIsAsking] = useState(false);
	const [isAskingDanger, setIsAskingDanger] = useState(false);
	const [fileName, setFileName] = useState("neon-fox");
	const [scale, setScale] = useState(2);
	const [popoverColor, setPopoverColor] = useState("#2ff0b4");
	const [isOn, setIsOn] = useState(true);

	return (
		<Block title="Dialogs, popovers, toasts">
			<Row caption="Dialog">
				<Button onClick={() => setIsDialogOpen(true)}>Open a dialog</Button>

				<Button onClick={() => setIsWideOpen(true)}>Open a wide dialog</Button>

				<Dialog
					open={isDialogOpen}
					onOpenChange={setIsDialogOpen}
					title="Export PNG"
					description="Drag the title bar to move it."
					confirm={{
						label: "Export",
						onConfirm: () => notify("Exported", `${fileName}.png`, "success"),
					}}
				>
					<TextField label="File name" value={fileName} onChange={setFileName} />

					<SliderField
						label="Scale"
						value={scale}
						onChange={setScale}
						min={1}
						max={8}
						step={1}
						suffix="×"
					/>
				</Dialog>

				<Dialog open={isWideOpen} onOpenChange={setIsWideOpen} title="Keys and mouse" wide>
					<p className={styles.prose}>
						A wide dialog has room for two columns. Without a main action its one button says Done.
					</p>
				</Dialog>
			</Row>

			<Row caption="ConfirmDialog">
				<Button onClick={() => setIsAsking(true)}>Ask a question</Button>

				<Button variant="danger" onClick={() => setIsAskingDanger(true)}>
					Ask before deleting
				</Button>

				<ConfirmDialog
					open={isAsking}
					onOpenChange={setIsAsking}
					title="Open a starter?"
					description="It replaces the drawing that's open now."
					confirmLabel="Open starter"
					cancelLabel="Not now"
					onConfirm={() => notify("Starter opened")}
				/>

				<ConfirmDialog
					open={isAskingDanger}
					onOpenChange={setIsAskingDanger}
					title="Delete 3 shapes?"
					confirmLabel="Delete"
					danger
					onConfirm={() => notify("3 shapes deleted", undefined, "success")}
				/>
			</Row>

			<Row caption="LabeledSwitch (bars)">
				<LabeledSwitch label="Auto-select" checked={isOn} onChange={setIsOn} />

				<LabeledSwitch
					label="Scale artwork"
					about="With a tooltip, on the words too."
					checked={isOn}
					onChange={setIsOn}
				/>

				<LabeledSwitch label="Disabled" checked={false} onChange={() => {}} disabled />
			</Row>

			<Row caption="Popover">
				<Popover trigger={<Button icon="settings">Grid settings</Button>}>
					<div className={styles.popoverBody}>
						<NumberField label="Cell size" value={scale} onChange={setScale} min={1} suffix="px" />

						<Hint>A popover holds a few fields or a picker.</Hint>
					</div>
				</Popover>

				<Popover
					side="right"
					align="start"
					label="Stroke colour"
					trigger={<IconButton icon="palette" label="Stroke colour" />}
				>
					<ColorPicker value={popoverColor} onChange={setPopoverColor} swatches={SWATCHES} />
				</Popover>
			</Row>

			<Row caption="Toasts">
				<Button onClick={() => notify("Copied 2 shapes")}>Info</Button>

				<Button onClick={() => notify("Saved", "neon-fox.json", "success")}>Success</Button>

				<Button
					onClick={() =>
						notify("Couldn't open the file", "It isn't a drawing this app can read.", "error")
					}
				>
					Error
				</Button>
			</Row>
		</Block>
	);
};

const InspectorBlock = () => {
	const [panel, setPanel] = useState<TPanel>("shape");
	const [name, setName] = useState("Fox outline");
	const [position, setPosition] = useState<[number, number]>([128, 96]);
	const [size, setSize] = useState<[number, number]>([240, 180]);
	const [rotation, setRotation] = useState(15);
	const [opacity, setOpacity] = useState(100);
	const [busyness, setBusyness] = useState(0.4);
	const [strokeEnabled, setStrokeEnabled] = useState(true);
	const [strokeColor, setStrokeColor] = useState("#2ff0b4");
	const [strokeWidth, setStrokeWidth] = useState(2.5);
	const [cap, setCap] = useState<TCap>("round");
	const [join, setJoin] = useState<TJoin>("round");
	const [picked, setPicked] = useState<string | null>("orbit-3");
	const [dashLength, setDashLength] = useState(0);
	const [dashGap, setDashGap] = useState(4);
	const [paintKind, setPaintKind] = useState<TPaintKind>("solid");
	const [fillColor, setFillColor] = useState("#ff4d3d80");
	const [anchor, setAnchor] = useState<[number, number]>([0.5, 0.5]);
	const [glowEnabled, setGlowEnabled] = useState(true);
	const [glowRadius, setGlowRadius] = useState(12);
	const [align, setAlign] = useState<TAlign>("center");
	const [loops, setLoops] = useState(true);
	const [isLocked, setIsLocked] = useState(false);
	const [hasWidthKey, setHasWidthKey] = useState(true);
	const [hasRotationKey, setHasRotationKey] = useState(false);

	return (
		<Block title="Inspector (320px): Tabs, Section and every field">
			<div className={styles.columns}>
				<div className={styles.panel}>
					<Tabs
						value={panel}
						onChange={setPanel}
						tabs={[
							{ value: "shape", label: "Shape", icon: "shapes" },
							{ value: "effects", label: "Effects", icon: "repeat" },
							{ value: "document", label: "Doc", icon: "file" },
						]}
					>
						<TabPanel value="shape">
							<Section title="Transform" icon="target" id="kit.transform">
								<TextField label="Name" value={name} onChange={setName} placeholder="Unnamed" />

								<VectorField label="Position" value={position} onChange={setPosition} suffix="px" />

								<VectorField
									label="Size"
									value={size}
									onChange={setSize}
									labels={["W", "H"]}
									min={0}
								/>

								<NumbersField
									label="Part"
									numbers={[
										{
											word: "From",
											name: "From",
											value: size[0],
											min: 0,
											step: 1,
											onChange: (from) => setSize([from, size[1]]),
										},
										{
											word: "To",
											name: "To",
											value: size[1],
											min: 0,
											step: 1,
											onChange: (to) => setSize([size[0], to]),
										},
									]}
								/>

								<AnchorField label="Anchor" value={anchor} onChange={setAnchor} />

								<NumberField
									label="Rotation"
									value={rotation}
									onChange={setRotation}
									suffix="°"
									action={
										<IconButton
											icon={hasRotationKey ? "keyframeFilled" : "keyframe"}
											label={hasRotationKey ? "Remove keyframe" : "Add keyframe"}
											size="sm"
											tone="amber"
											isActive={hasRotationKey}
											onClick={() => setHasRotationKey(!hasRotationKey)}
										/>
									}
								/>

								<SliderField
									label="Opacity"
									value={opacity}
									onChange={setOpacity}
									min={0}
									max={100}
									step={1}
									suffix="%"
								/>

								<BetweenField from="Calm" to="Busy" value={busyness} onChange={setBusyness} />

								<SegmentedField
									label="Align"
									value={align}
									onChange={setAlign}
									options={[
										{ value: "left", label: "Left", icon: "alignLeft" },
										{ value: "center", label: "Centre", icon: "alignCenterH" },
										{ value: "right", label: "Right", icon: "alignRight" },
									]}
								/>

								<SwitchField label="Locked" checked={isLocked} onChange={setIsLocked} />
							</Section>

							<Section
								title="Stroke"
								icon="pen"
								id="kit.stroke"
								action={
									<Switch label="Stroke" checked={strokeEnabled} onChange={setStrokeEnabled} />
								}
							>
								<ColorField
									label="Colour"
									value={strokeColor}
									onChange={setStrokeColor}
									swatches={SWATCHES}
									disabled={!strokeEnabled}
								/>

								<SliderField
									label="Width"
									value={strokeWidth}
									onChange={setStrokeWidth}
									min={0}
									max={24}
									step={0.5}
									suffix="px"
									disabled={!strokeEnabled}
									action={
										<IconButton
											icon={hasWidthKey ? "keyframeFilled" : "keyframe"}
											label={hasWidthKey ? "Remove keyframe" : "Add keyframe"}
											size="sm"
											tone="amber"
											isActive={hasWidthKey}
											onClick={() => setHasWidthKey(!hasWidthKey)}
										/>
									}
								/>

								<SegmentedField
									label="Cap"
									value={cap}
									onChange={setCap}
									disabled={!strokeEnabled}
									options={[
										{ value: "butt", label: "Butt" },
										{ value: "round", label: "Round" },
										{ value: "square", label: "Square" },
									]}
								/>

								<PickField
									label="Path"
									hint="A dropdown for a long list: type to narrow it by name."
									value={picked}
									onChange={setPicked}
									options={PICK_OPTIONS}
								/>

								<SelectField
									label="Join"
									value={join}
									onChange={setJoin}
									disabled={!strokeEnabled}
									options={[
										{ value: "miter", label: "Miter" },
										{ value: "round", label: "Round" },
										{ value: "bevel", label: "Bevel" },
									]}
								/>

								{/* A setting with settings of its own: they sit under it, a step in, along a rail. */}
								<OwnedFields
									name="Dash length"
									namePrefix="Dash"
									owner={
										<NumberField
											label="Dash length"
											value={dashLength}
											onChange={setDashLength}
											min={0}
											suffix="px"
											disabled={!strokeEnabled}
											hint="0 draws a solid line."
										/>
									}
								>
									<NumberField
										label="Gap"
										value={dashGap}
										onChange={setDashGap}
										min={0}
										suffix="px"
										disabled={!strokeEnabled}
									/>
								</OwnedFields>
							</Section>

							<Section title="Surface" icon="surface" id="kit.surface">
								<SelectField
									label="Paint"
									value={paintKind}
									onChange={setPaintKind}
									options={[
										{ value: "solid", label: "Solid" },
										{ value: "linear", label: "Linear gradient" },
										{ value: "radial", label: "Radial gradient" },
										{ value: "dots", label: "Dots" },
										{ value: "hatch", label: "Hatch", disabled: true },
									]}
								/>

								<ColorField
									label="Colour"
									value={fillColor}
									onChange={setFillColor}
									swatches={SWATCHES}
									hint="A see-through colour shows the checkerboard."
								/>

								<Field label="Palette">
									<div className={styles.swatchRow}>
										<ColorSwatch
											color={null}
											label="None"
											isSelected={fillColor === "#00000000"}
											onClick={() => setFillColor("#00000000")}
										/>

										{SWATCHES.slice(0, 6).map((swatch) => (
											<ColorSwatch
												key={swatch}
												color={swatch}
												label={swatch}
												isSelected={fillColor === swatch}
												onClick={() => setFillColor(swatch)}
											/>
										))}
									</div>
								</Field>

								<FieldRow>
									<Button size="sm" icon="eyedropper" onClick={() => said("Pick")}>
										Pick
									</Button>

									<Button size="sm" icon="reset" onClick={() => setFillColor("#ff4d3d80")}>
										Reset
									</Button>
								</FieldRow>

								<Hint
									tone="warning"
									actions={
										<Button size="sm" onClick={() => {}}>
											Close loop
										</Button>
									}
								>
									This surface is open: close the loop to fill it.
								</Hint>
							</Section>

							<Section
								title="Glow"
								icon="glow"
								id="kit.glow"
								defaultOpen={false}
								action={<Switch label="Glow" checked={glowEnabled} onChange={setGlowEnabled} />}
							>
								<SliderField
									label="Radius"
									value={glowRadius}
									onChange={setGlowRadius}
									min={0}
									max={64}
									step={1}
									suffix="px"
									disabled={!glowEnabled}
								/>
							</Section>
						</TabPanel>

						<TabPanel value="effects">
							<Section
								title="Pulse"
								icon="zap"
								action={<IconButton icon="trash" label="Remove effect" size="sm" />}
							>
								<SwitchField
									label="Loops"
									checked={loops}
									onChange={setLoops}
									hint="Off plays it once."
								/>

								<SwitchField label="Reversed" checked={false} onChange={() => {}} disabled />
							</Section>
						</TabPanel>

						<TabPanel value="document">
							<Section title="Artboard" icon="file">
								<VectorField
									label="Size"
									value={size}
									onChange={setSize}
									labels={["W", "H"]}
									min={1}
									suffix="px"
								/>
							</Section>
						</TabPanel>
					</Tabs>
				</div>

				<div className={styles.aside}>
					<h3 className={styles.asideTitle}>ColorPicker</h3>

					<div className={styles.card}>
						<ColorPicker value={strokeColor} onChange={setStrokeColor} swatches={SWATCHES} />
					</div>

					<p className={styles.readout}>Stroke colour: {strokeColor}</p>

					<h3 className={styles.asideTitle}>ColorSwatch</h3>

					<div className={styles.swatchRow}>
						<ColorSwatch color={null} label="None" size={24} />

						<ColorSwatch color="#2ff0b4" label="Mint" size={24} isSelected />

						<ColorSwatch color="#ff4d3d80" label="Coral, half see-through" size={24} />

						<ColorSwatch color="#ffb224" label="Amber" />

						<ColorSwatch color="#dbe6e3" label="Light" isSelected />
					</div>
				</div>
			</div>
		</Block>
	);
};

const IconsBlock = () => {
	return (
		<Block title={`Icons (${ICON_NAMES.length})`}>
			<div className={styles.icons}>
				{ICON_NAMES.map((name) => (
					<div key={name} className={styles.iconCell} data-icon-name={name}>
						<Icon name={name} />

						<span className={styles.iconName}>{name}</span>
					</div>
				))}
			</div>
		</Block>
	);
};

/**
 * Every part of the kit on one page, each with working state, to check a change to the kit
 * at a glance. Shown at /kit while developing.
 */
const RailTabsBlock = () => {
	const [tab, setTab] = useState("size");

	return (
		<Block title="RailTabs: a tab for each thing in groups of whose it is">
			<div style={{ width: 320, height: 200 }}>
				<RailTabs
					label="Sample settings"
					value={tab}
					onChange={setTab}
					groups={[
						{
							id: "whole",
							name: "Picture",
							tabs: [
								{ value: "size", label: "Size", icon: "artboard", about: "How large it is" },
								{ value: "light", label: "Light", icon: "sun", about: "What lights it" },
							],
						},
						{
							id: "selection",
							name: "Church",
							tabs: [
								{ value: "look", label: "Look", icon: "sliders", mark: "Changed" },
								{
									value: "lamp",
									label: "Own light",
									icon: "lamp",
									disabledReason: "It gives no light",
								},
							],
						},
					]}
				>
					<Hint>{`The ${tab} tab is open.`}</Hint>
				</RailTabs>
			</div>
		</Block>
	);
};

export const KitGallery = () => {
	return (
		<TooltipProvider>
			<main className={styles.page}>
				<h1 className={styles.pageTitle}>UI kit</h1>

				<ButtonsBlock />

				<MenusBlock />

				<OverlaysBlock />

				<RailTabsBlock />

				<InspectorBlock />

				<IconsBlock />
			</main>

			<Toaster />
		</TooltipProvider>
	);
};
