import { useRef } from "react";

import { MOST_LAMPS, type TGradientLamp } from "#/doc/gradients/gradientSchema";
import { lampsOf, withAnotherLamp, withLamp, withoutLamp } from "#/editor/gradients/lamps";

import { Button, ColorField, ColorSwatch, IconButton, SliderField, useKeepsFocus } from "../../kit";

import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

const SLIDERS = [
	{ label: "Brightness", key: "brightness", min: 0, max: 100 },
	{ label: "Reach", key: "reach", min: 10, max: 300 },
	{ label: "Swing", key: "swing", min: 0, max: 100 },
] as const;

/** Each lamp a gradient is lit by, one in hand at a time, here as on the picture. */
export const LampSettings = ({
	gradient,
	onChange,
	lamp: wanted,
	onLamp = () => {},
}: IGradientShelfProps) => {
	const lamps = lampsOf(gradient);
	const lamp = lamps.find(({ id }) => id === wanted) ?? lamps.at(-1);
	const isFull = lamps.length >= MOST_LAMPS;
	const change = (patch: Partial<TGradientLamp>) =>
		lamp && onChange(withLamp(gradient, lamp.id, patch));

	const settings = useRef<HTMLFieldSetElement>(null);
	useKeepsFocus(settings, "button");

	return (
		<fieldset ref={settings} className={styles.settings} aria-label="Lamp">
			<div className={styles.settingsHead}>
				<div className={styles.lamps}>
					{lamps.map(({ id, color }, i) => (
						<ColorSwatch
							key={id}
							color={color}
							size={22}
							label={`Lamp ${i + 1}`}
							isSelected={id === lamp?.id}
							onClick={() => onLamp(id)}
						/>
					))}

					<IconButton
						icon="plus"
						label="Add a lamp"
						size="sm"
						disabled={isFull}
						about={isFull ? `There can be ${MOST_LAMPS}` : undefined}
						onClick={() => {
							const more = withAnotherLamp(gradient);

							if (more) {
								onChange(more.gradient);
								onLamp(more.id);
							}
						}}
					/>
				</div>

				{lamp && lamps.length > 1 && (
					<Button
						size="sm"
						variant="ghost"
						icon="trash"
						onClick={() => onChange(withoutLamp(gradient, lamp.id))}
					>
						Remove lamp
					</Button>
				)}
			</div>

			{lamp && (
				<>
					<ColorField
						label="Color"
						isOpaque
						value={lamp.color}
						onChange={(color) => change({ color: color.slice(0, 7) })}
					/>

					{SLIDERS.map(({ label, key, min, max }) => (
						<SliderField
							key={key}
							label={label}
							value={Math.round(lamp[key] * 100)}
							min={min}
							max={max}
							step={1}
							onChange={(value) => change({ [key]: value / 100 })}
						/>
					))}
				</>
			)}
		</fieldset>
	);
};
