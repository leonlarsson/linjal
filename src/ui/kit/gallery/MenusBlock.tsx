import { useState } from "react";

import { Icon } from "../Icon";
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
} from "../Menu";
import { MenuBar, MenuBarMenu } from "../MenuBar";

import { Block, Row, said } from "./GalleryParts";

import styles from "../KitGallery.module.css";

type TSnap = "grid" | "points" | "off";

export const MenusBlock = () => {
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
