import { useRef } from "react";

import { GRADIENT_PALETTES, spreadOut } from "#/doc/gradients/gradientColors";
import type { TGradient } from "#/doc/gradients/gradientSchema";
import { notify } from "#/editor/asking/toasts";
import { colorsOfPicture } from "#/editor/gradients/colorsOfPicture";
import { colorsInOrder, evenlySpread, turnedRound } from "#/editor/gradients/gradientStops";

import { Button, PictureTile, Segmented } from "../../kit";
import { SmallGradient } from "../SmallGradient";

import type { IGradientShelfProps } from "./shelves";

import styles from "./Shelves.module.css";

const BLENDS: { value: TGradient["blend"]; label: string; about: string }[] = [
	{ value: "even", label: "Even", about: "Each color goes evenly into the next." },
	{ value: "light", label: "Light", about: "They mix as light does: brighter in between." },
	{ value: "crisp", label: "Crisp", about: "Hardly a blend: bands with clear edges." },
];

/** Sets of colors, each as this gradient in them, and what else there is to do with those in hand. */
export const ColorShelf = ({ gradient, onChange }: IGradientShelfProps) => {
	const file = useRef<HTMLInputElement>(null);
	const inHand = colorsInOrder(gradient).join();
	const takeFrom = async (picture: File) => {
		const colors = await colorsOfPicture(picture);

		if (colors) {
			onChange({ ...gradient, colors });
		} else {
			notify("No colors found in that file", "Try a PNG, a JPEG or a WebP picture.", "error");
		}
	};

	return (
		<>
			<div className={styles.head}>
				<div className={styles.blends}>
					<Segmented
						label="Blend"
						value={gradient.blend}
						options={BLENDS}
						onChange={(blend) => onChange({ ...gradient, blend })}
					/>
				</div>

				<Button
					size="sm"
					variant="ghost"
					icon="flipH"
					onClick={() => onChange(turnedRound(gradient))}
				>
					Reverse
				</Button>

				<Button
					size="sm"
					variant="ghost"
					icon="distributeH"
					onClick={() => onChange(evenlySpread(gradient))}
				>
					Space evenly
				</Button>

				<Button size="sm" variant="ghost" icon="image" onClick={() => file.current?.click()}>
					From a picture…
				</Button>

				<input
					ref={file}
					type="file"
					accept="image/*"
					hidden
					onChange={(event) => {
						const [picture] = event.target.files ?? [];
						event.target.value = "";

						if (picture) {
							void takeFrom(picture);
						}
					}}
				/>
			</div>

			<fieldset className={styles.tiles} aria-label="Color sets">
				{GRADIENT_PALETTES.map(({ id, name, colors }) => (
					<PictureTile
						key={id}
						name={name}
						isPicked={colors.join() === inHand}
						onPick={() => onChange({ ...gradient, colors: spreadOut(colors) })}
					>
						<SmallGradient gradient={{ ...gradient, colors: spreadOut(colors) }} />
					</PictureTile>
				))}
			</fieldset>
		</>
	);
};
