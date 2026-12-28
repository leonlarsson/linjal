import { useState } from "react";

import { notify } from "#/editor/asking/toasts";

import { Button, IconButton } from "../Button";
import { ConfirmDialog } from "../ConfirmDialog";
import { Dialog } from "../Dialog";
import { ColorPicker, Hint, LabeledSwitch, NumberField, SliderField, TextField } from "../fields";
import { Popover } from "../Popover";

import { Block, Row, SWATCHES } from "./GalleryParts";

import styles from "../KitGallery.module.css";

export const OverlaysBlock = () => {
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
