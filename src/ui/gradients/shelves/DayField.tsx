import { useLayoutEffect, useRef, useState } from "react";

import { hourOf, skyAt } from "#/doc/gradients/gradientDay";
import { rampPixels } from "#/doc/gradients/gradientRamp";
import { inLightOf, throughDay } from "#/editor/gradients/daylight";

import { Button, LabeledSwitch, PlainSlider } from "../../kit";
import { useHour } from "../useGradientNow";

import type { IGradientShelfProps } from "./shelves";

import styles from "./DayField.module.css";

/** How many moments of the day its picture has, and how many of the colors at each. */
const MOMENTS = 192;
const TONES = 24;

/** How many steps an hour has: one every five minutes, which is about a pixel of the slider. */
const STEPS = 12;

const inWords = (hour: number) => {
	const minutes = Math.round(hour * 60) % 1440;

	return new Date(2000, 0, 1, 0, minutes).toLocaleTimeString([], {
		hour: "numeric",
		minute: "2-digit",
	});
};

/** The sky all day long: from midnight to midnight across, and at each hour from dark up to light. */
const DayPicture = () => {
	const canvas = useRef<HTMLCanvasElement>(null);
	useLayoutEffect(() => {
		const context = canvas.current?.getContext("2d", { willReadFrequently: true });
		const picture = new ImageData(MOMENTS, TONES);

		for (let x = 0; x < MOMENTS; x++) {
			const sky = rampPixels({ colors: skyAt((x / (MOMENTS - 1)) * 24), blend: "even" });

			for (let y = 0; y < TONES; y++) {
				const tone = Math.round((y / (TONES - 1)) * (sky.length / 4 - 1));
				picture.data.set(sky.subarray(tone * 4, tone * 4 + 4), (y * MOMENTS + x) * 4);
			}
		}

		context?.putImageData(picture, 0, 0);
	}, []);

	return (
		<canvas
			ref={canvas}
			className={styles.picture}
			data-pictured=""
			width={MOMENTS}
			height={TONES}
			aria-hidden
		/>
	);
};

/** The sky's colors at an hour of the day, or at the one it is, or all day long as a loop. */
export const DayField = ({ gradient, onChange }: IGradientShelfProps) => {
	const now = useHour(gradient.followsDay);
	const [picked, setPicked] = useState(() => Math.round(hourOf(new Date()) * STEPS) / STEPS);
	const hour = gradient.followsDay ? now : picked;

	return (
		<div className={styles.day}>
			<span className={styles.label}>Time of day</span>

			<div className={styles.slider}>
				<PlainSlider
					label="Time of day"
					value={hour}
					valueText={inWords(hour)}
					min={0}
					max={24}
					step={1 / STEPS}
					largeStep={1}
					track={<DayPicture />}
					onChange={(next) => {
						setPicked(next);
						onChange(inLightOf(gradient, next));
					}}
				/>
			</div>

			<span className={styles.hour} aria-hidden>
				{inWords(hour)}
			</span>

			<LabeledSwitch
				label="Follow the clock"
				checked={gradient.followsDay}
				onChange={(followsDay) => {
					setPicked(hour);
					onChange({ ...gradient, followsDay });
				}}
			/>

			<Button
				size="sm"
				variant="ghost"
				icon="repeat"
				onClick={() => onChange(throughDay(gradient))}
			>
				Loop the day
			</Button>
		</div>
	);
};
