import { drawsOwnLines, lineSwitchNameOf, linesAreOn, linesOf } from "#/doc/patterns/lines";
import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import {
	whyLinePositionIsOff,
	whyLineStyleIsOff,
	whyNoLineWidth,
} from "#/doc/patterns/settings/whyGreyed";
import { ColorField, OwnedFields, SegmentedField, SliderField, SwitchField } from "#/ui/kit";

import {
	AUTO_LINE_COLOR,
	autoLineColorOf,
	LINE_ENDS,
	LINE_POSITIONS,
	LINE_STYLES,
	LINE_SWITCH_HINTS,
} from "../lineChoices";
import { Group } from "../SettingsGroup";
import { useSettingsPanel } from "../settingsPanel";
import { linesInWords } from "../sharedWords";

/** Why its lines' settings are greyed while they're off, and the switch that turns them on. */
const lineSwitchOf = (settings: TPatternSettings) => {
	const lines = linesOf(settings);
	const label = lineSwitchNameOf(lines);
	const lineSwitch = label ? { label, hint: LINE_SWITCH_HINTS[lines] } : null;
	const isOff = !drawsOwnLines(settings) && !settings.hasLines;

	return {
		lines,
		lineSwitch,
		linesOff: isOff && lineSwitch ? `Turn on ${lineSwitch.label} first.` : null,
	};
};

/** Whether a line setting shows: always, but on a kind that leaves out what has nothing to do. */
const useShowsLine = () => {
	const { kind } = useSettingsPanel();

	return (off: string | boolean | null) => !kind.leavesOutUnused || !off;
};

/** How wide a pattern's lines are. */
export const LineWidthField = () => {
	const { settings, keyOf, change } = useSettingsPanel();
	const showsLine = useShowsLine();
	const { lines, linesOff } = lineSwitchOf(settings);
	const noLineWidth = whyNoLineWidth(settings);

	return (
		showsLine(noLineWidth) && (
			<SliderField
				label="Line width"
				action={keyOf("lineWidth", "line width")}
				hint={linesOff ?? noLineWidth ?? "How wide its lines are."}
				value={settings.lineWidth}
				min={0.5}
				max={["cells", "outlines", "leaves"].includes(lines) ? 12 : 24}
				step={0.5}
				suffix="px"
				disabled={!!(linesOff ?? noLineWidth)}
				onChange={(lineWidth) => change({ lineWidth })}
			/>
		)
	);
};

/** A pattern's lines, the same settings on every kind. */
export const LinesSection = () => {
	const { settings, isAll, swatches, uses, keyOf, change } = useSettingsPanel();
	const showsLine = useShowsLine();
	const { lines, lineSwitch, linesOff } = lineSwitchOf(settings);
	const isDrawn = drawsOwnLines(settings);
	const linesToggle =
		lineSwitch && !isDrawn
			? {
					checked: settings.hasLines,
					onChange: (hasLines: boolean) => change({ hasLines }),
					hint: lineSwitch.hint,
					keepsArrow: true,
				}
			: undefined;
	const styleOff = whyLineStyleIsOff(settings);
	// An old Map's Line color was its outlines' alone, so it waits for them like the rest.
	const colorOff = linesAreOn(settings)
		? null
		: lineSwitch
			? `Turn on ${lineSwitch.label} first.`
			: null;

	if (isAll ? lines === "none" : !isDrawn || whyNoLineWidth(settings)) {
		return null;
	}

	return (
		<Group
			title={(linesToggle && lineSwitch?.label) ?? "Lines"}
			foldId="lines"
			isFolding={isAll}
			toggle={linesToggle}
			summary={linesOff ? "Off" : linesInWords(settings)}
			keywords="lines stroke outline dashes"
		>
			{/* Lines of its own are drawn whether or not it's on: a setting among theirs. */}
			{isAll && lineSwitch && !linesToggle && (
				<SwitchField
					label={lineSwitch.label}
					hint={lineSwitch.hint}
					checked={settings.hasLines}
					onChange={(hasLines) => change({ hasLines })}
				/>
			)}

			<LineWidthField />

			{isAll && (
				<OwnedFields
					name="Line style"
					owner={
						<SegmentedField
							label="Line style"
							hint={linesOff ?? styleOff ?? "Drawn through, in dashes or in dots."}
							value={settings.lineStyle}
							options={LINE_STYLES}
							disabled={!!linesOff || !!styleOff}
							onChange={(lineStyle) => change({ lineStyle })}
						/>
					}
				>
					{showsLine(settings.lineStyle === "solid") && (
						<SliderField
							label="Gap"
							action={keyOf("lineGapScale", "line gap")}
							hint={
								linesOff ??
								styleOff ??
								(settings.lineStyle === "solid"
									? "Solid lines have no gaps. Choose Dashed or Dotted."
									: "How far apart the dashes or dots are: 100% as the style spaces them, growing with the width.")
							}
							value={Math.round(settings.lineGapScale * 100)}
							min={25}
							max={400}
							step={5}
							suffix="%"
							disabled={!!linesOff || !!styleOff || settings.lineStyle === "solid"}
							onChange={(value) => change({ lineGapScale: value / 100 })}
						/>
					)}

					{showsLine(settings.lineStyle !== "dashed") && (
						<SliderField
							label="Dash length"
							action={keyOf("lineDashScale", "dash length")}
							hint={
								linesOff ??
								styleOff ??
								(settings.lineStyle === "dashed"
									? "How long each dash is: 100% as the style draws it, growing with the width."
									: "Only dashed lines have dashes. Choose Dashed.")
							}
							value={Math.round(settings.lineDashScale * 100)}
							min={25}
							max={400}
							step={5}
							suffix="%"
							disabled={!!linesOff || !!styleOff || settings.lineStyle !== "dashed"}
							onChange={(value) => change({ lineDashScale: value / 100 })}
						/>
					)}
				</OwnedFields>
			)}

			{isAll && showsLine(settings.lineStyle === "dotted") && (
				<SegmentedField
					label="Line ends"
					hint={
						linesOff ??
						(settings.lineStyle === "dotted"
							? "Dots are always round. Choose Solid or Dashed to change how lines end."
							: "How its lines and dashes end: Auto as each style draws them.")
					}
					value={settings.lineEnds}
					options={LINE_ENDS}
					disabled={!!linesOff || settings.lineStyle === "dotted"}
					onChange={(lineEnds) => change({ lineEnds })}
				/>
			)}

			{isAll && showsLine(whyLinePositionIsOff(settings)) && (
				<SegmentedField
					label="Line position"
					hint={
						whyLinePositionIsOff(settings) ??
						linesOff ??
						(lines === "contours"
							? "Where each contour line lies on its edge: centered, uphill (Inside) or downhill (Outside)."
							: "Where each outline lies on its shape's edge: centered, inside it or outside it.")
					}
					value={settings.linePosition}
					options={LINE_POSITIONS}
					disabled={!!whyLinePositionIsOff(settings) || !!linesOff}
					onChange={(linePosition) => change({ linePosition })}
				/>
			)}

			{isAll && (
				<ColorField
					label="Line color"
					hint={colorOff ?? `${AUTO_LINE_COLOR[lines]} Pick one to draw them all in it.`}
					value={settings.lineColor ?? autoLineColorOf(settings, lines)}
					isAuto={settings.lineColor === null}
					onAuto={() => change({ lineColor: null })}
					swatches={swatches}
					disabled={!!colorOff}
					onChange={(lineColor) => change({ lineColor })}
				/>
			)}

			{isAll && (
				<SliderField
					label="Line opacity"
					action={keyOf("lineOpacity", "line opacity")}
					hint={colorOff ?? "How see-through its lines are, whatever their color."}
					value={Math.round(settings.lineOpacity * 100)}
					min={0}
					max={100}
					step={1}
					suffix="%"
					disabled={!!colorOff}
					onChange={(value) => change({ lineOpacity: value / 100 })}
				/>
			)}

			{isAll && uses("heavyLines") && (
				<SliderField
					label="Heavier every"
					hint={
						linesOff ??
						"Every how many lines one is drawn heavier, as a map's index contours are. 0 is never."
					}
					value={settings.heavyLineEvery}
					min={0}
					max={10}
					step={1}
					disabled={!!linesOff}
					onChange={(heavyLineEvery) => change({ heavyLineEvery })}
				/>
			)}
		</Group>
	);
};
