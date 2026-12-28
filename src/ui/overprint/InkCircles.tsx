import { pressOf, type TOverprint } from "#/doc/print/overprint";

import styles from "./InkCircles.module.css";

type TCircle = [x: number, y: number, r: number];

/** Where so many circles lie, in a square of a hundred, so each crosses its neighbors. */
const placesOf = (count: number): TCircle[] => {
	if (count < 2) {
		return [[50, 50, 32]];
	}

	if (count === 2) {
		return [
			[35, 50, 29],
			[65, 50, 29],
		];
	}

	const [r, far, from] = count === 3 ? [26, 16, -150] : [24, 19, -135];

	return Array.from({ length: count }, (_, at) => {
		const angle = ((from + (at * 360) / count) * Math.PI) / 180;

		return [50 + Math.cos(angle) * far, 50 + Math.sin(angle) * far, r];
	});
};

interface IInkCirclesProps {
	print: Pick<TOverprint, "inks" | "paper">;
	/** How many of the inks are down; all of them unless it says. */
	downCount?: number;
}

/** A print's inks as circles laid over one another on its paper, so what they make together is seen. */
export const InkCircles = ({
	print: { inks, paper },
	downCount = inks.length,
}: IInkCirclesProps) => {
	const places = placesOf(inks.length);

	return (
		<svg
			className={styles.circles}
			viewBox="0 0 100 100"
			style={{ background: paper.color }}
			aria-hidden
		>
			{inks.map(({ id, color }, at) => (
				<circle
					key={id}
					cx={places[at][0]}
					cy={places[at][1]}
					r={places[at][2]}
					fill={color}
					style={{ mixBlendMode: pressOf(paper.color).blend }}
					data-up={at >= downCount || undefined}
				/>
			))}
		</svg>
	);
};
