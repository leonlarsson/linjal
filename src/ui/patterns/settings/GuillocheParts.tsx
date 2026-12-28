import type { CSSProperties } from "react";

import type { TBorder, TField, TRosette } from "#/doc/patterns/guilloche/guillocheParts";
import { freeIdIn } from "#/doc/patterns/settings/items";
import { markColorsOf, rampOf } from "#/doc/patterns/shared/parts";
import { Field } from "#/ui/kit";

import styles from "./GuillocheParts.module.css";

type TInk = TRosette["inks"][number];

interface IInkFieldProps {
	/** What it's the colors of, for screen readers. */
	name: string;
	/** The pattern's colors, the background first. */
	colors: string[];
	/** Those in use, in their order; empty is all of them. */
	inks: TInk[];
	onChange: (inks: TInk[]) => void;
}

/**
 * Which of the pattern's colors a part of a guilloche is drawn in, and in what order: a click
 * takes one out or puts it in as the last, and the last one left stays.
 */
export const InkField = ({ name, colors, inks, onChange }: IInkFieldProps) => {
	const marks = markColorsOf(colors);
	const last = Math.max(marks.length - 1, 1);
	const markAt = (tone: number) => Math.min(Math.round(tone * last), marks.length - 1);
	const used = inks.length === 0 ? marks.map((_, i) => i) : inks.map(({ tone }) => markAt(tone));
	const change = (mark: number) => {
		const next = used.includes(mark) ? used.filter((one) => one !== mark) : [...used, mark];

		if (next.length === 0) {
			return;
		}

		onChange(
			next.reduce<TInk[]>(
				(made, one) => [...made, { id: freeIdIn(made, "i"), tone: one / last }],
				[],
			),
		);
	};

	return (
		<Field
			label="Colors"
			hint="Which of the pattern's colors it's drawn in, numbered in their order. Click one to leave it out, and again to put it back as the last."
			disabled={marks.length < 2}
		>
			<div className={styles.inks}>
				{marks.map((color, i) => {
					const turn = used.indexOf(i) + 1;

					return (
						<button
							// biome-ignore lint/suspicious/noArrayIndexKey: a color is known by its place
							key={i}
							type="button"
							className={styles.ink}
							style={{ "--ink": color } as CSSProperties}
							aria-label={`Color ${i + 2} of ${name}`}
							aria-pressed={turn > 0}
							disabled={marks.length < 2}
							onClick={() => change(i)}
						>
							{turn > 0 && <span className={styles.turn}>{turn}</span>}
						</button>
					);
				})}
			</div>
		</Field>
	);
};

/** How many petals each design's small drawing has, how deep they are, and whether they're pointed. */
const ROSETTE_LINES: Record<TRosette["design"], [petals: number, depth: number, point: number]> = {
	lace: [10, 0.14, 1],
	petals: [6, 0.32, 1],
	star: [5, 0.42, 2.4],
	bloom: [5, 0.2, 1],
	loops: [14, 0.24, 1],
	wheel: [24, 0.05, 1],
};

/** A small drawing of a rosette's design: two outlines that cross. */
const rosettePath = (design: TRosette["design"]) => {
	const [petals, depth, point] = ROSETTE_LINES[design];
	const steps = petals * 8;

	return [
		[7, 0],
		[4.6, 0.5],
	]
		.map(([reach, shift]) => {
			const spots = Array.from({ length: steps }, (_, i) => {
				const wave = (1 + Math.cos(Math.PI * 2 * ((i / steps) * petals + shift))) / 2;
				const far = reach * (1 - depth * 2 * (1 - wave ** point));
				const turn = (Math.PI * 2 * i) / steps;

				return `${(14 + Math.sin(turn) * far).toFixed(2)} ${(8 - Math.cos(turn) * far).toFixed(2)}`;
			});

			return `M${spots.join("L")}Z`;
		})
		.join("");
};

const BAND_PATHS: Record<TBorder["design"], string> = {
	braid: "M0 4C4 4 4 12 9 12S14 4 19 4 24 12 28 12M0 12C4 12 4 4 9 4S14 12 19 12 24 4 28 4",
	scallops: "M0 12H28M0 9C3 9 3 3 7 3S11 9 14 9 17 3 21 3 25 9 28 9",
	chain: "M0 8C5 1 9 1 14 8S23 15 28 8M0 8C5 15 9 15 14 8S23 1 28 8M0 8H28",
	loops: "M0 11C8 11 10 4 7 4S6 11 14 11 17 4 14 4 13 11 21 11 24 4 21 4 20 11 28 11",
	lace: "M0 11C4 11 4 3 8 3S12 11 16 11 20 3 24 3 26 6 28 9M0 5C4 5 4 13 8 13S12 5 16 5 20 13 24 13 26 10 28 7M0 14H28",
	grain:
		"M0 3H28M0 13H28M1 8C4 4 6 4 9 8 6 12 4 12 1 8M10 8C13 4 15 4 18 8 15 12 13 12 10 8M19 8C22 4 24 4 27 8 24 12 22 12 19 8",
};

const FIELD_PATHS: Record<TField["design"], string> = {
	silk: "M0 3C10 3 12 9 28 3M0 6C10 6 12 10 28 7M0 9C10 9 12 11 28 11M0 12C10 12 12 12 28 14",
	waves: "M0 4C5 1 9 1 14 4S23 7 28 4M0 8C5 5 9 5 14 8S23 11 28 8M0 12C5 9 9 9 14 12S23 15 28 12",
	moire: "M0 3H28M0 6H28M0 9H28M0 12H28M0 2L28 6M0 5L28 9M0 8L28 12M0 11L28 15",
	net: "M0 5C5 0 9 0 14 5S23 10 28 5M0 5C5 10 9 10 14 5S23 0 28 5M0 11C5 6 9 6 14 11S23 16 28 11M0 11C5 16 9 16 14 11S23 6 28 11",
	grain:
		"M0 5C4 1 6 1 9 5S15 9 19 5 25 1 28 5M0 5C4 9 6 9 9 5S15 1 19 5 25 9 28 5M0 12C4 8 6 8 9 12S15 16 19 12 25 8 28 12",
	basket:
		"M1 3H9M1 6H9M12 2V7M15 2V7M18 2V7M20 3H27M20 6H27M3 9V14M6 9V14M10 10H18M10 13H18M21 9V14M24 9V14",
};

/** What a row of the lists shows of a part's design, small. */
export const partPathOf = {
	rosette: ({ design }: Pick<TRosette, "design">) => rosettePath(design),
	band: ({ design }: Pick<TBorder, "design">) => BAND_PATHS[design],
	field: ({ design }: Pick<TField, "design">) => FIELD_PATHS[design],
};

/** The colors a part is drawn in, by the pattern's: the first of them draws its sample. */
export const inkOfPart = ({ inks }: { inks: TInk[] }, colors: string[]) =>
	rampOf(markColorsOf(colors), inks[0]?.tone ?? 0);
