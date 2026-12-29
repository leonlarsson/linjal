import { withVariant } from "#/doc/patterns/kinds/changeKind";
import { MARK_SHAPE_NAMES, markShapeOf, variantOf } from "#/doc/patterns/kinds/kinds";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { ownSettingsOf } from "#/doc/patterns/settings/ownSettings";
import { whyNoAngle } from "#/doc/patterns/settings/whyGreyed";
import { dealtAnew } from "#/doc/patterns/shared/dealt";
import { SIZE_LIMITS, sizeRangeIn } from "#/doc/patterns/sizes";
import { round } from "#/lib/math";
import { SelectField, SliderField, VectorField } from "#/ui/kit";

import { ChoiceField } from "../OwnField";
import { useSettingsPanel } from "../settingsPanel";

import { AmountTrack } from "./AmountTrack";
import { KindField, useOwnShown } from "./KindField";

/** Whether One line is drawn with a broad pen, which its angle then holds. */
export const isPenned = ({ kind, oneLine }: TPatternSettings) =>
	kind === "oneLine" && oneLine.nib > 0;

/** Where the middle of a pattern is. */
export const CenterField = () => {
	const { settings, change } = useSettingsPanel();

	return (
		<VectorField
			label="Center"
			hint="Where the middle is, across and down: 50% is the middle of the picture. Rays, rings and round gradients all start there."
			value={[Math.round(settings.center[0] * 100), Math.round(settings.center[1] * 100)]}
			labels={["X", "Y"]}
			min={0}
			max={100}
			step={1}
			suffix="%"
			onChange={([x, y]) => change({ center: [x / 100, y / 100] })}
		/>
	);
};

/** Which way a pattern and its colors run. */
export const AngleField = () => {
	const { settings, keyOf, change } = useSettingsPanel();

	return (
		<SliderField
			label="Angle"
			action={keyOf("angle", "angle")}
			hint={
				whyNoAngle(settings) ??
				(isPenned(settings)
					? "Which way the pen is held: along it the line is thinnest. Colors that go across the picture turn with it."
					: "Which way the pattern and its colors run.")
			}
			disabled={!!whyNoAngle(settings)}
			value={settings.angle}
			min={-180}
			max={180}
			step={1}
			suffix="°"
			onChange={(angle) => change({ angle })}
		/>
	);
};

/** The ways its kind can be drawn. */
export const StyleField = () => {
	const { settings, kind, change } = useSettingsPanel();

	return (
		kind.variants && (
			<ChoiceField
				label="Style"
				hint={`The ways ${kind.name} can be drawn.`}
				value={variantOf(settings)}
				// A style kept for old links shows only while it's the one in use.
				options={kind.variants.filter(
					(one) => !one.isForOldLinks || one.value === variantOf(settings),
				)}
				onChange={(variant) => change(withVariant(settings, variant))}
			/>
		)
	);
};

/** The outline each mark takes. */
export const MarkShapeField = () => {
	const { settings, kind, uses, change } = useSettingsPanel();

	return (
		uses("markShape") &&
		kind.markShapes && (
			<SelectField
				label={kind.markName ?? "Shape"}
				hint={kind.markHint ?? "The outline each one takes."}
				value={markShapeOf(settings)}
				options={kind.markShapes.map((value) => ({
					value,
					label: MARK_SHAPE_NAMES[value],
				}))}
				onChange={(markShape) => change({ markShape })}
			/>
		)
	);
};

/** How large a cell or a mark is. */
export const SizeField = () => {
	const { settings, kind, pictureSize, shows, keyOf, change } = useSettingsPanel();
	// Sizes a picture this large has no room for draw the same, so the slider doesn't offer them.
	const [leastSize, mostSize] = sizeRangeIn(settings, pictureSize);
	const sizeStep = kind.sizeStep ?? 1;
	const sizeHint = [
		kind.sizeHint ?? "How large a cell is.",
		...(leastSize > (kind.sizeRange ?? SIZE_LIMITS)[0]
			? [`In a picture this size it goes no finer than ${round(leastSize, 1)} px.`]
			: []),
	].join(" ");

	return (
		shows("size") && (
			<SliderField
				label={kind.sizeName ?? "Size"}
				action={keyOf("size", "size")}
				hint={sizeHint}
				value={Math.max(settings.size, leastSize)}
				min={leastSize}
				max={mostSize}
				step={sizeStep}
				suffix="px"
				track={
					<AmountTrack at={(size) => ({ size })} range={[leastSize, mostSize]} step={sizeStep} />
				}
				onChange={(size) => change({ size })}
			/>
		)
	);
};

/** The settings of the kind's own that belong with its style and size. */
export const LayoutOwnFields = () => {
	const { kind } = useSettingsPanel();
	const isOwnShown = useOwnShown();

	return ownSettingsOf(kind.id)
		.filter((one) => kind.layoutOwn?.includes(one.path) && isOwnShown(one))
		.map((one) => <KindField key={one.path} setting={one} />);
};

/** The few settings of the kind's own that Simple shows too. */
export const SimpleOwnFields = () => {
	const { kind, isAll } = useSettingsPanel();
	const isOwnShown = useOwnShown();

	return (
		!isAll &&
		ownSettingsOf(kind.id)
			.filter((one) => kind.simpleOwn?.includes(one.path) && isOwnShown(one))
			.map((one) => <KindField key={one.path} setting={one} />)
	);
};

/** How many of something a pattern has. */
export const CountField = () => {
	const { settings, base, kind, shows, leftOut, isLeftOut, keyOf, change } = useSettingsPanel();
	const [fewest, most] = kind.countRange ?? [1, 16];

	return (
		shows("count") &&
		!isLeftOut("count") && (
			<SliderField
				label={kind.countName ?? "Count"}
				action={keyOf("count", "count")}
				hint={leftOut("count") ?? kind.countHint}
				value={settings.count}
				min={fewest}
				max={most}
				step={1}
				disabled={!!leftOut("count")}
				track={
					<AmountTrack
						at={(count) => ({ ...dealtAnew(base, "goesByCount"), count })}
						range={[fewest, most]}
					/>
				}
				onChange={(count) => change({ ...dealtAnew(settings, "goesByCount"), count })}
			/>
		)
	);
};

/** How far from even a pattern strays. */
export const StrayField = () => {
	const { settings, kind, shows, leftOut, isLeftOut, keyOf, change } = useSettingsPanel();

	return (
		shows("stray") &&
		!isLeftOut("stray") && (
			<SliderField
				label={kind.strayName ?? "Irregular"}
				action={keyOf("stray", "irregular")}
				hint={
					leftOut("stray") ?? kind.strayHint ?? "How far from even it strays: 0% is a strict grid."
				}
				disabled={!!leftOut("stray")}
				value={Math.round(settings.stray * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				onChange={(value) => change({ stray: value / 100 })}
			/>
		)
	);
};

/** How much of a pattern rises, by its kind. */
export const HeightField = () => {
	const { settings, kind, shows, isPictured, keyOf, change } = useSettingsPanel();

	return (
		shows("height") && (
			<SliderField
				label={kind.heightName ?? "Height"}
				action={keyOf("height", "height")}
				hint={kind.heightHint ?? "How much each layer rises and falls."}
				value={Math.round(settings.height * 100)}
				min={0}
				max={100}
				step={1}
				suffix="%"
				track={
					isPictured("height") && (
						<AmountTrack at={(value) => ({ height: value / 100 })} range={[0, 100]} />
					)
				}
				onChange={(value) => change({ height: value / 100 })}
			/>
		)
	);
};

/** How far rays curl on their way out. */
export const TwistField = () => {
	const { settings, shows, keyOf, change } = useSettingsPanel();

	return (
		shows("twist") && (
			<SliderField
				label="Twist"
				action={keyOf("twist", "twist")}
				hint="How far the rays curl on their way out to the corners: a whole turn is 360°, and below 0° they curl the other way."
				value={Math.round(settings.twist * 360)}
				min={-720}
				max={720}
				step={5}
				suffix="°"
				onChange={(value) => change({ twist: value / 360 })}
			/>
		)
	);
};

/** The room left between cells. */
export const GapField = () => {
	const { settings, kind, shows, keyOf, change } = useSettingsPanel();

	return (
		shows("cellGap") && (
			<SliderField
				label={kind.gapName ?? "Gap"}
				action={keyOf("cellGap", "gap")}
				hint={
					kind.gapHint ??
					"The room between neighbouring arches, as a share of a cell: at 0% they touch."
				}
				value={Math.round(settings.cellGap * 100)}
				min={0}
				max={40}
				step={1}
				suffix="%"
				onChange={(value) => change({ cellGap: value / 100 })}
			/>
		)
	);
};

/** How far a cube's faces are from their colors. */
export const ShadingField = () => {
	const { settings, shows, keyOf, change } = useSettingsPanel();

	return (
		shows("shading") && (
			<SliderField
				label="Shading"
				action={keyOf("shadeStrength", "shading")}
				hint="How much lighter each cube's top and darker its side are drawn than their colors: at 0% they're your colors exactly."
				value={Math.round(settings.shadeStrength * 100)}
				min={0}
				max={300}
				step={5}
				suffix="%"
				onChange={(value) => change({ shadeStrength: value / 100 })}
			/>
		)
	);
};
