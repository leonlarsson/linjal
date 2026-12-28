import type { ReactNode } from "react";

import { profileIdOf, type TWidthStop, WIDTH_PROFILES } from "#/doc/geometry/widthProfile";
import { mainColorOf } from "#/doc/look/paint";
import type { TKeyValue } from "#/doc/schema/animation";
import {
	MOST_PILL_STRETCH,
	PILL_STRETCH,
	type TDots,
	type TGlow,
	type TStroke,
} from "#/doc/schema/look";
import type { TPaint } from "#/doc/schema/paint";
import type { TStamps } from "#/doc/schema/shape";
import { hasOutline } from "#/doc/text/characters";
import { useEditor } from "#/editor/store/store";

import {
	ColorField,
	More,
	OwnedFields,
	Section,
	SegmentedField,
	SelectField,
	SliderField,
	TextField,
	VectorField,
} from "../kit";

import { KeyButton } from "./KeyButton";
import { PaintField } from "./PaintField";
import { WidthProfileField } from "./WidthProfileField";

/** The look being edited: a shape's (or several shapes'), or the brush new shapes are drawn with. */
export interface ILook {
	stroke: TStroke;
	fill: TPaint | null;
	glow: TGlow;
	dots: TDots;
	stamps: TStamps;
}

export interface ILookTarget {
	look: ILook;
	/** Changes the look in place. `coalesce` names the control, so one drag is one undo step. */
	change: (recipe: (look: ILook) => void, coalesce: string) => void;
	/**
	 * Sets a setting that can be keyframed, by its path (`stroke.dashLength`, see
	 * `doc/animation/animatable.ts`): as a keyframe where the shapes have keyframes for it. The brush has
	 * no keyframes and just changes.
	 */
	set: (property: string, value: TKeyValue) => void;
	/** Takes a property's keyframes away, as part of the change named by `coalesce`. */
	clearAnimatable: (property: string, coalesce: string) => void;
	/** The shapes whose look this is, for keyframe buttons; empty for the brush. */
	shapeIds: string[];
	swatches: string[];
	/** Tells the sections of one inspector from another's, for remembering which are folded. */
	idPrefix: string;
}

interface ILookSectionProps {
	target: ILookTarget;
}

/** The keyframe button beside a setting; the brush, which has no keyframes, gets none. */
export const keyButton = (target: ILookTarget, property: string | string[], name: string) =>
	target.shapeIds.length > 0 ? (
		<KeyButton shapeIds={target.shapeIds} property={property} name={name} />
	) : undefined;

interface ITrimFieldProps extends ILookSectionProps {
	hint: string;
	disabled: boolean;
}

/**
 * The part of the line that's drawn, as shares of its length: one setting of the line, shown
 * with its stroke and with its stamps, which it trims alike.
 */
export const TrimField = ({ target, hint, disabled }: ITrimFieldProps) => {
	const { stroke } = target.look;

	return (
		<VectorField
			label="Trim"
			labels={["S", "E"]}
			hint={hint}
			disabled={disabled}
			value={[Math.round(stroke.trimStart * 100), Math.round(stroke.trimEnd * 100)]}
			min={0}
			max={100}
			step={1}
			suffix="%"
			action={keyButton(target, ["stroke.trimStart", "stroke.trimEnd"], "trim")}
			onChange={([start, end]) => {
				if (start / 100 !== stroke.trimStart) {
					target.set("stroke.trimStart", start / 100);
				}

				if (end / 100 !== stroke.trimEnd) {
					target.set("stroke.trimEnd", end / 100);
				}
			}}
		/>
	);
};

export const StrokeSection = ({ target }: ILookSectionProps) => {
	const { stroke } = target.look;

	return (
		<Section
			title="Stroke"
			icon="spline"
			id={`${target.idPrefix}-stroke`}
			toggle={{
				checked: stroke.enabled,
				onChange: (enabled) =>
					target.change((look) => {
						look.stroke.enabled = enabled;
					}, "stroke-enabled"),
			}}
		>
			<PaintField
				label="Paint"
				value={stroke.paint}
				isForStroke
				disabled={!stroke.enabled}
				swatches={target.swatches}
				action={keyButton(target, "stroke.paint", "stroke color")}
				onChange={(paint) => {
					if (
						!paint ||
						(paint.kind !== "solid" && paint.kind !== "linear" && paint.kind !== "radial")
					) {
						return;
					}

					target.set("stroke.paint", paint);
				}}
			/>

			<SliderField
				label="Width"
				disabled={!stroke.enabled}
				value={stroke.width}
				min={0}
				max={40}
				step={0.25}
				action={keyButton(target, "stroke.width", "stroke width")}
				onChange={(width) => target.set("stroke.width", width)}
			/>

			<OwnedFields
				name="Profile"
				namePrefix="Profile"
				keywords="shape"
				owner={
					<SelectField
						label="Profile"
						hint="How the width changes along each line, from its start to its end."
						disabled={!stroke.enabled}
						value={profileIdOf(stroke.widthProfile)}
						options={[
							...WIDTH_PROFILES.map((profile) => ({ value: profile.id, label: profile.label })),
							{ value: "custom", label: "Custom" },
						]}
						onChange={(id) => {
							const picked = WIDTH_PROFILES.find((profile) => profile.id === id);

							if (id === "custom") {
								// Starts from one width, with its two ends to drag.
								if (stroke.widthProfile.length === 0) {
									target.change((look) => {
										look.stroke.widthProfile = [
											[0, 1],
											[1, 1],
										];
									}, "stroke-profile-preset");
								}
							} else if (picked) {
								target.change((look) => {
									look.stroke.widthProfile = picked.stops.map((stop): TWidthStop => [...stop]);
								}, "stroke-profile-preset");
							}
						}}
					/>
				}
			>
				{stroke.widthProfile.length > 0 && (
					<WidthProfileField
						label="Shape"
						hint="Drag a handle to move a stop or change the width there. Click the shape to add a stop, double-click a handle to remove it."
						disabled={!stroke.enabled}
						value={stroke.widthProfile}
						onGrab={() => useEditor.getState().endCoalescing()}
						onChange={(stops) =>
							target.change((look) => {
								look.stroke.widthProfile = stops;
							}, "stroke-profile")
						}
					/>
				)}
			</OwnedFields>

			<OwnedFields
				name="Dash length"
				namePrefix="Dash"
				keywords="gap offset"
				owner={
					<SliderField
						label="Dash length"
						disabled={!stroke.enabled}
						value={stroke.dashLength}
						min={0}
						max={80}
						step={0.5}
						hint={stroke.dashLength === 0 ? "0 draws a solid line." : undefined}
						action={keyButton(target, "stroke.dashLength", "dash length")}
						onChange={(dashLength) => target.set("stroke.dashLength", dashLength)}
					/>
				}
			>
				{stroke.dashLength > 0 && (
					<>
						<SliderField
							label="Gap"
							disabled={!stroke.enabled}
							value={stroke.dashGap}
							min={0}
							max={80}
							step={0.5}
							hint={stroke.dashGap === 0 ? "0 matches the dash length." : undefined}
							action={keyButton(target, "stroke.dashGap", "dash gap")}
							onChange={(dashGap) => target.set("stroke.dashGap", dashGap)}
						/>

						<SliderField
							label="Offset"
							disabled={!stroke.enabled}
							value={stroke.dashOffset}
							min={-200}
							max={200}
							step={0.5}
							action={keyButton(target, "stroke.dashOffset", "dash offset")}
							onChange={(dashOffset) => target.set("stroke.dashOffset", dashOffset)}
						/>
					</>
				)}
			</OwnedFields>

			<TrimField
				target={target}
				hint="Only the stroke between the start and the end is drawn, as shares of its length."
				disabled={!stroke.enabled}
			/>

			<More id={`${target.idPrefix}-stroke-more`}>
				<SegmentedField
					label="Cap"
					disabled={!stroke.enabled}
					value={stroke.cap}
					options={[
						{ value: "butt", label: "Butt" },
						{ value: "round", label: "Round" },
						{ value: "square", label: "Square" },
					]}
					onChange={(cap) =>
						target.change((look) => {
							look.stroke.cap = cap;
						}, "stroke-cap")
					}
				/>

				<SegmentedField
					label="Join"
					disabled={!stroke.enabled}
					value={stroke.join}
					options={[
						{ value: "miter", label: "Miter" },
						{ value: "round", label: "Round" },
						{ value: "bevel", label: "Bevel" },
					]}
					onChange={(join) =>
						target.change((look) => {
							look.stroke.join = join;
						}, "stroke-join")
					}
				/>
			</More>
		</Section>
	);
};

interface IFillSectionProps extends ILookSectionProps {
	/** What a shape can be filled with besides a paint, under it. */
	after?: ReactNode;
}

export const FillSection = ({ target, after }: IFillSectionProps) => {
	const { fill } = target.look;

	return (
		<Section title="Fill" icon="surface" id={`${target.idPrefix}-fill`}>
			<PaintField
				label="Paint"
				isSectionsOwn
				value={fill}
				swatches={target.swatches}
				action={fill ? keyButton(target, "fill", "fill") : undefined}
				onChange={(paint) => {
					if (paint) {
						target.set("fill", paint);

						return;
					}

					// No fill has nothing to animate: its keyframes go with it.
					target.change((look) => {
						look.fill = null;
					}, "fill-paint");
					target.clearAnimatable("fill", "look-fill-paint");
				}}
			/>

			{after}
		</Section>
	);
};

export const GlowSection = ({ target }: ILookSectionProps) => {
	const { glow } = target.look;

	return (
		<Section
			title="Glow"
			icon="glow"
			id={`${target.idPrefix}-glow`}
			toggle={{
				checked: glow.enabled,
				onChange: (enabled) =>
					target.change((look) => {
						look.glow.enabled = enabled;
					}, "glow-enabled"),
			}}
		>
			<SliderField
				label="Radius"
				value={glow.radius}
				min={0}
				max={80}
				step={0.5}
				disabled={!glow.enabled}
				action={keyButton(target, "glow.radius", "glow radius")}
				onChange={(radius) => target.set("glow.radius", radius)}
			/>

			<SliderField
				label="Strength"
				value={Math.round(glow.strength * 100)}
				min={0}
				max={300}
				step={5}
				suffix="%"
				disabled={!glow.enabled}
				action={keyButton(target, "glow.strength", "glow strength")}
				onChange={(value) => target.set("glow.strength", value / 100)}
			/>

			<ColorField
				label="Glow color"
				hint="Auto glows each part in its own color. Pick one to use it instead."
				value={glow.color ?? mainColorOf(target.look.stroke.paint)}
				isAuto={glow.color === null}
				onAuto={() => {
					target.change((look) => {
						look.glow.color = null;
					}, "glow-own");
					// Its keyframes would put a color back.
					target.clearAnimatable("glow.color", "look-glow-own");
				}}
				swatches={target.swatches}
				disabled={!glow.enabled}
				action={glow.color === null ? undefined : keyButton(target, "glow.color", "glow color")}
				onChange={(color) => target.set("glow.color", color)}
			/>
		</Section>
	);
};

export const DotsSection = ({ target }: ILookSectionProps) => {
	const { dots } = target.look;

	return (
		<Section
			title="Dots"
			icon="dot"
			id={`${target.idPrefix}-dots`}
			toggle={{
				checked: dots.enabled,
				onChange: (enabled) =>
					target.change((look) => {
						look.dots.enabled = enabled;
					}, "dots-enabled"),
			}}
		>
			<SelectField
				label="Placement"
				value={dots.placement}
				disabled={!dots.enabled}
				options={[
					{ value: "everyPoint", label: "Every point" },
					{ value: "lineEnds", label: "Line ends" },
					{ value: "markedPoints", label: "Marked points" },
				]}
				onChange={(placement) =>
					target.change((look) => {
						look.dots.placement = placement;
					}, "dots-placement")
				}
			/>

			<SelectField
				label="Shape"
				value={dots.shape}
				disabled={!dots.enabled}
				options={[
					{ value: "circle", label: "Circle" },
					{ value: "ring", label: "Ring" },
					{ value: "square", label: "Square" },
					{ value: "diamond", label: "Diamond" },
					{ value: "cross", label: "Cross" },
					{ value: "pill", label: "Pill" },
					{ value: "character", label: "Character" },
				]}
				onChange={(shape) =>
					target.change((look) => {
						look.dots.shape = shape;

						if (shape === "pill") {
							look.dots.stretch ??= PILL_STRETCH;
						} else {
							delete look.dots.stretch;
						}
					}, "dots-shape")
				}
			/>

			<TextField
				label="Character"
				hint={
					dots.shape === "character"
						? "One letter, number or sign to type at every point"
						: "Only dots in the shape of a character have one"
				}
				value={dots.character ?? "@"}
				disabled={!dots.enabled || dots.shape !== "character"}
				parse={(text) => {
					const [first] = text.trim();

					return first !== undefined && hasOutline(first) ? first : null;
				}}
				onChange={(character) =>
					target.change((look) => {
						look.dots.character = character;
					}, "dots-character")
				}
			/>

			<SliderField
				label="Size"
				value={dots.size}
				min={0.5}
				max={60}
				step={0.5}
				disabled={!dots.enabled}
				action={keyButton(target, "dots.size", "dot size")}
				onChange={(size) => target.set("dots.size", size)}
			/>

			<SliderField
				label="Length"
				hint={
					dots.shape === "pill" || dots.shape === "square"
						? "How many times as tall as wide each dot is"
						: "Only pills and squares can be taller than they're wide"
				}
				value={dots.stretch ?? (dots.shape === "square" ? 1 : PILL_STRETCH)}
				min={0.1}
				max={MOST_PILL_STRETCH}
				sliderMax={20}
				step={0.1}
				disabled={!dots.enabled || !["pill", "square"].includes(dots.shape)}
				action={keyButton(target, "dots.stretch", "dot length")}
				onChange={(stretch) => target.set("dots.stretch", stretch)}
			/>

			<ColorField
				label="Dot color"
				hint="Auto takes the color of the stroke. Pick one to use it instead."
				value={dots.color ?? mainColorOf(target.look.stroke.paint)}
				isAuto={dots.color === null}
				onAuto={() => {
					target.change((look) => {
						look.dots.color = null;
					}, "dots-own");
					// Its keyframes would put a color back.
					target.clearAnimatable("dots.color", "look-dots-own");
				}}
				swatches={target.swatches}
				disabled={!dots.enabled}
				action={dots.color === null ? undefined : keyButton(target, "dots.color", "dot color")}
				onChange={(color) => target.set("dots.color", color)}
			/>
		</Section>
	);
};
