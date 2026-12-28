import { useState } from "react";

import { Button, IconButton } from "../Button";
import {
	AnchorField,
	BetweenField,
	ColorField,
	ColorPicker,
	ColorSwatch,
	Field,
	FieldRow,
	Hint,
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
} from "../fields";
import { type TAlign } from "../KitGallery";
import { Section } from "../Section";
import { TabPanel, Tabs } from "../Tabs";

import { Block, SWATCHES, said } from "./GalleryParts";

import styles from "../KitGallery.module.css";

type TCap = "butt" | "round" | "square";

type TJoin = "miter" | "round" | "bevel";

type TPaintKind = "solid" | "linear" | "radial" | "dots" | "hatch";

type TPanel = "shape" | "effects" | "document";

const PICK_OPTIONS = Array.from({ length: 24 }, (_, i) => ({
	value: `orbit-${i + 1}`,
	label: `Orbit ${i + 1}`,
}));

export const InspectorBlock = () => {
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
