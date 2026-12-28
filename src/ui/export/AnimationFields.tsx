import { hundredths } from "#/lib/math";
import { mostLoopsOf } from "#/render/exports/exportLoops";
import { VIDEO_QUALITIES } from "#/render/exports/formats";

import { NumbersField, SegmentedField, SelectField } from "../kit";

import {
	FRAME_RATE_HINTS,
	LENGTH_HINTS,
	PLAYBACK_ABOUT,
	PLAYBACK_ABOUT_IN,
	PLAYBACKS,
	rateLabel,
	SPEEDS,
} from "./exportWords";
import type { TExportChoices } from "./useExportChoices";

/** How an animated file is made: its frames, its speed, which part of the loop, how often it plays. */
export const AnimationFields = ({ choices }: { choices: TExportChoices }) => {
	const {
		format,
		rate,
		rates,
		setRate,
		quality,
		setQuality,
		speedText,
		setSpeedText,
		clips,
		clipShown,
		duration,
		range,
		wantedPart,
		setWantedPart,
		playback,
		setPickedPlayback,
		playsOnce,
		loops,
		loopSeconds,
		setWantedLoops,
	} = choices;

	return (
		<>
			<SelectField
				label="Frame rate"
				value={String(rate)}
				disabled={rates.length === 0}
				options={(rates.length > 0 ? rates : [rate]).map((value) => ({
					value: String(value),
					label: `${rateLabel(value)} fps`,
				}))}
				onChange={(value) => setRate(Number.parseFloat(value))}
				hint={FRAME_RATE_HINTS[format.id]}
			/>

			{format.id === "video" && (
				<SelectField
					label="Quality"
					value={quality}
					options={VIDEO_QUALITIES.map(({ id, label }) => ({ value: id, label }))}
					onChange={setQuality}
					hint="Each step down makes the file about half as large. Fine lines, grain and soft glows lose detail first."
				/>
			)}

			<SelectField
				label="Speed"
				value={speedText}
				options={SPEEDS.map((value) => ({
					value,
					label: value === "1" ? "1× (as made)" : `${value}×`,
				}))}
				onChange={setSpeedText}
				hint="How fast the loop plays in the file. Slower makes it longer; the document isn't changed."
			/>

			{clips.length > 0 && (
				<SelectField
					label="Animation"
					value={clipShown}
					options={[
						...(clipShown === "part" ? [{ value: "part", label: "A part of its own" }] : []),
						{ value: "whole", label: "Whole loop" },
						...clips.map(({ id, name }) => ({ value: id, label: name })),
					]}
					onChange={(id) => {
						const clip = clips.find((one) => one.id === id);
						setWantedPart({
							start: clip?.start ?? 0,
							end: clip?.end ?? duration,
							last: "end",
						});
						// Each was drawn to go round by itself, whatever comes after it.
						setPickedPlayback(clip ? "loop" : undefined);
					}}
					hint="One of the animations named in the timeline or the frame strip, or the whole loop."
				/>
			)}

			<NumbersField
				label="Part"
				hint="Which part of the loop the file holds, in the document's own seconds. Only the whole loop is sure to end where it starts."
				numbers={[
					{
						word: "From",
						name: "From",
						value: range.start,
						min: 0,
						max: duration,
						step: 0.1,
						suffix: "s",
						settles: true,
						onChange: (start) => setWantedPart({ ...wantedPart, start, last: "start" }),
					},
					{
						word: "To",
						name: "To",
						value: range.end,
						min: 0,
						max: duration,
						step: 0.1,
						suffix: "s",
						settles: true,
						onChange: (end) => setWantedPart({ ...wantedPart, end, last: "end" }),
					},
				]}
			/>

			<SegmentedField
				label="Playback"
				value={playback}
				options={PLAYBACKS.map((each) => ({
					...each,
					about: (PLAYBACK_ABOUT_IN[format.id] ?? PLAYBACK_ABOUT)[each.value],
				}))}
				keepsLabelsWhole
				onChange={setPickedPlayback}
				hint={
					format.id === "spriteSheet"
						? "Which frames the sheet holds."
						: "What happens at the end of the part."
				}
			/>

			<NumbersField
				label="Length"
				disabled={!format.canRepeat || playsOnce}
				hint={
					playsOnce && format.id !== "spriteSheet"
						? "It plays once. Set Playback to Loop or Back and forth to repeat it."
						: LENGTH_HINTS[format.id]
				}
				numbers={[
					{
						word: "Loops",
						name: "Loops",
						value: loops,
						min: 1,
						max: mostLoopsOf(loopSeconds),
						step: 1,
						settles: true,
						onChange: (value) => setWantedLoops({ loops: value }),
					},
					{
						word: "Total",
						name: "Total length",
						value: hundredths(loopSeconds * loops),
						min: 0,
						step: loopSeconds,
						suffix: "s",
						settles: true,
						onChange: (value) => setWantedLoops({ seconds: value }),
					},
				]}
			/>
		</>
	);
};
