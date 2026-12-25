import { leastPixelSize } from "#/doc/pixels/shape";
import type { IBrushTip, IToolOptions } from "#/doc/pixels/tools";
import { MOST_SIZE, pixelToolOf, setTip, tipOf, usePixelOptions } from "#/editor/pixels/options";
import { newPixelSizeOf } from "#/editor/pixels/pictures";
import { useEditor } from "#/editor/store";

import {
	InlineNumber,
	LabeledSwitch,
	Menu,
	MenuPopup,
	MenuRadioGroup,
	MenuRadioItem,
	MenuTrigger,
} from "../kit";

import { usePicture } from "./usePicture";

const MIRRORS: { value: IToolOptions["mirror"]; label: string; name: string }[] = [
	{ value: "none", label: "Off", name: "Mirror: off" },
	{ value: "sideways", label: "Left and right", name: "Mirror: left and right" },
	{ value: "both", label: "All four ways", name: "Mirror: all four ways" },
];

const TIPS: { value: IBrushTip["shape"]; label: string; name: string }[] = [
	{ value: "round", label: "Round", name: "Tip: round" },
	{ value: "square", label: "Square", name: "Tip: square" },
];

/** The settings of the pixel tool in hand, in the bar over the canvas. */
export const PixelOptions = () => {
	const options = usePixelOptions();
	const { set, isFilled, isLit, mirror, wraps, pixelSize, texture } = options;
	const doc = useEditor((s) => s.doc);
	const { shape } = usePicture();
	const tool = pixelToolOf(options);
	const takesInk = tool?.takes.includes("ink") ?? false;
	const tip = tool && tipOf(options, tool);
	const tipName = TIPS.find(({ value }) => value === tip?.shape)?.name ?? "Tip";
	const mirrorName = MIRRORS.find(({ value }) => value === mirror)?.name ?? "Mirror";
	return (
		<>
			{!shape && (
				<InlineNumber
					label="Pixel size"
					value={newPixelSizeOf(doc, pixelSize)}
					min={leastPixelSize(doc.width, doc.height)}
					max={128}
					suffix="px"
					width={124}
					onChange={(size) => set({ pixelSize: Math.round(size) })}
				/>
			)}

			{tool && tip && tool.takes.includes("size") && (
				<InlineNumber
					label="Size"
					value={tip.size}
					min={1}
					max={MOST_SIZE}
					width={84}
					onChange={(size) => setTip(tool, { size })}
				/>
			)}

			{tool && tip && tool.takes.includes("tip") && (
				<>
					<Menu>
						<MenuTrigger label={tipName}>{tipName}</MenuTrigger>

						<MenuPopup>
							<MenuRadioGroup value={tip.shape} onValueChange={(shape) => setTip(tool, { shape })}>
								{TIPS.map(({ value, label }) => (
									<MenuRadioItem key={value} value={value} label={label} />
								))}
							</MenuRadioGroup>
						</MenuPopup>
					</Menu>

					<InlineNumber
						label="Hardness"
						value={Math.round(tip.hardness * 100)}
						min={0}
						max={100}
						suffix="%"
						width={116}
						onChange={(hardness) => setTip(tool, { hardness: hardness / 100 })}
					/>
				</>
			)}

			{tool?.takes.includes("fill") && (
				<LabeledSwitch
					label="Filled"
					checked={isFilled}
					onChange={(next) => set({ isFilled: next })}
				/>
			)}

			{takesInk && (
				<LabeledSwitch
					label="Takes light"
					checked={isLit || texture !== null}
					disabled={texture !== null}
					about={
						texture
							? "A texture always takes the picture's light."
							: "The picture's light changes this color. Off, it stays exactly the one picked."
					}
					onChange={(next) => set({ isLit: next })}
				/>
			)}

			{tool && (
				<>
					<Menu>
						<MenuTrigger label={mirrorName}>{mirrorName}</MenuTrigger>

						<MenuPopup>
							<MenuRadioGroup value={mirror} onValueChange={(value) => set({ mirror: value })}>
								{MIRRORS.map(({ value, label }) => (
									<MenuRadioItem key={value} value={value} label={label} />
								))}
							</MenuRadioGroup>
						</MenuPopup>
					</Menu>

					<LabeledSwitch
						label="Wrap"
						checked={wraps}
						about="What goes off one side comes in at the other, for a tile that repeats."
						onChange={(next) => set({ wraps: next })}
					/>
				</>
			)}
		</>
	);
};
