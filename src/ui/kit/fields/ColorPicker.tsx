import { Slider } from "@base-ui/react/slider";
import { type CSSProperties, type PointerEvent, useRef, useState } from "react";

import { contrastOn, hsvToRgb, type IHsv, parseColor, rgbToHsv, toHex } from "#/lib/color";
import { clamp } from "#/lib/math";

import { useArrows } from "../useArrows";

import { ColorSwatch } from "./ColorSwatch";
import { DraftInput } from "./DraftInput";
import { isSameColor, readHex } from "./hex";

import styles from "./Fields.module.css";

/** The picker's own idea of the colour: hue, saturation, value, and alpha from 0 to 1. */
interface IHsva extends IHsv {
	a: number;
}

/**
 * A colour string as the picker holds it. A grey has no hue of its own, so it keeps
 * `fallbackHue`: the hue strip stays where it was instead of jumping to red.
 */
const toHsva = (color: string, fallbackHue = 0): IHsva => {
	const rgba = parseColor(color);
	const hsv = rgbToHsv(rgba);

	return { h: hsv.s === 0 ? fallbackHue : hsv.h, s: hsv.s, v: hsv.v, a: rgba.a };
};

const fromHsva = (hsva: IHsva) => toHex(hsvToRgb(hsva, hsva.a));

/** The hue strip's colours, every 60°. These are what a hue is, not the app's look, so not tokens. */
const HUE_STRIP =
	"linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)";

/** Laid over the hue in the square: white in from the left (saturation), black up from the bottom (value). */
const SQUARE_SHADES =
	"linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)";

interface IColorPickerProps {
	/** "#rrggbb", or "#rrggbbaa" when see-through. */
	value: string;
	/** Called with every change, continuously while dragging. */
	onChange: (color: string) => void;
	/** Colours to pick with one click, shown as a grid under the picker. */
	swatches?: string[];
}

/**
 * A colour picker: a square for saturation and brightness, a hue strip, an opacity strip, a
 * hex box and optional swatches. About 220px wide; put it in a Popover (ColorField does).
 */
export const ColorPicker = ({ value, onChange, swatches }: IColorPickerProps) => {
	/*
	 * The picker keeps the colour as hue, saturation and value itself: a hex code can't hold a
	 * hue once the colour is grey or black, so reading it back from `value` on every change
	 * would make the hue jump mid-drag. It only takes `value` over when that changed to
	 * something the picker didn't just send out (`sent`).
	 */
	const [model, setModel] = useState(() => ({ hsva: toHsva(value), seen: value, sent: value }));
	let current = model;

	if (model.seen !== value) {
		current = isSameColor(value, model.sent)
			? { ...model, seen: value }
			: { hsva: toHsva(value, model.hsva.h), seen: value, sent: value };
		setModel(current);
	}

	const { hsva } = current;

	const change = (next: IHsva) => {
		const color = fromHsva(next);
		setModel({ hsva: next, seen: current.seen, sent: color });

		if (color !== current.sent) {
			onChange(color);
		}
	};

	const pickInSquare = (event: PointerEvent<HTMLDivElement>) => {
		const box = event.currentTarget.getBoundingClientRect();
		change({
			...hsva,
			s: clamp((event.clientX - box.left) / box.width, 0, 1),
			v: 1 - clamp((event.clientY - box.top) / box.height, 0, 1),
		});
	};

	const thumb = useRef<HTMLSpanElement>(null);
	useArrows(thumb, {
		name: "Move color",
		onMove: (dx, dy) =>
			change({
				...hsva,
				s: clamp(hsva.s + dx / 100, 0, 1),
				v: clamp(hsva.v - dy / 100, 0, 1),
			}),
	});
	const saturation = Math.round(hsva.s * 100);
	const brightness = Math.round(hsva.v * 100);

	const hex = fromHsva(hsva);
	const opaque = toHex(hsvToRgb(hsva));
	const pureHue = toHex(hsvToRgb({ h: hsva.h, s: 1, v: 1 }));

	return (
		<div className={styles.picker}>
			<div
				className={styles.pickerSquare}
				style={{ background: `${SQUARE_SHADES}, ${pureHue}` }}
				onPointerDown={(event) => {
					if (event.button !== 0) {
						return;
					}

					// Captured, so the drag keeps going when the pointer leaves the square.
					event.currentTarget.setPointerCapture(event.pointerId);
					pickInSquare(event);
				}}
				onPointerMove={(event) => {
					if (event.currentTarget.hasPointerCapture(event.pointerId)) {
						pickInSquare(event);
					}
				}}
			>
				{/* Two sliders in one: left and right for one, up and down for the other. */}
				<span
					ref={thumb}
					className={styles.pickerSquareThumb}
					role="slider"
					tabIndex={0}
					aria-label="Saturation and brightness"
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={saturation}
					aria-valuetext={`Saturation ${saturation}%, brightness ${brightness}%`}
					aria-description="Left and right change the saturation, up and down the brightness."
					style={{
						left: `${hsva.s * 100}%`,
						top: `${(1 - hsva.v) * 100}%`,
						background: opaque,
						borderColor: contrastOn(opaque),
					}}
				/>
			</div>

			<Slider.Root
				className={styles.pickerStrip}
				value={hsva.h}
				min={0}
				max={360}
				step={1}
				onValueChange={(next) => change({ ...hsva, h: next })}
			>
				<Slider.Control className={styles.pickerStripControl}>
					<Slider.Track className={styles.pickerStripTrack} style={{ backgroundImage: HUE_STRIP }}>
						<Slider.Thumb className={styles.pickerStripThumb} aria-label="Hue" />
					</Slider.Track>
				</Slider.Control>
			</Slider.Root>

			<Slider.Root
				className={styles.pickerStrip}
				value={Math.round(hsva.a * 100)}
				min={0}
				max={100}
				step={1}
				onValueChange={(next) => change({ ...hsva, a: next / 100 })}
			>
				<Slider.Control className={styles.pickerStripControl}>
					<Slider.Track className={styles.pickerStripTrack} data-checker="">
						<span
							className={styles.pickerStripFill}
							style={{ background: `linear-gradient(to right, transparent, ${opaque})` }}
						/>

						<Slider.Thumb className={styles.pickerStripThumb} aria-label="Opacity" />
					</Slider.Track>
				</Slider.Control>
			</Slider.Root>

			<div className={styles.pickerHexRow}>
				<span className={styles.pickerPreview} style={{ "--swatch-color": hex } as CSSProperties} />

				<div className={styles.well}>
					<DraftInput
						value={hex}
						onCommit={(color) => change(toHsva(color, hsva.h))}
						parse={readHex}
						ariaLabel="Hex color"
						isCode
						maxLength={9}
					/>
				</div>

				<span className={styles.pickerOpacity}>{Math.round(hsva.a * 100)}%</span>
			</div>

			{swatches && swatches.length > 0 && (
				<div className={styles.pickerSwatches}>
					{[...new Set(swatches)].map((swatch) => (
						<ColorSwatch
							key={swatch}
							color={swatch}
							label={swatch}
							isSelected={isSameColor(swatch, hex)}
							onClick={() => change(toHsva(swatch, hsva.h))}
						/>
					))}
				</div>
			)}
		</div>
	);
};
