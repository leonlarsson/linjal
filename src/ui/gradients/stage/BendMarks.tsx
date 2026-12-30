import type { PointerEvent } from "react";

import type { TGradient, TGradientBend } from "#/doc/gradients/gradientSchema";
import { pixelsOf, unitsOf } from "#/doc/gradients/gradientUnits";
import { degToRad, type TVec } from "#/lib/math";

import { type IPictureBox, KNOB_FAR, type TBendPart } from "./useHands";

import styles from "./BendMarks.module.css";

interface IBendMarksProps {
	gradient: TGradient;
	box: IPictureBox;
	picked: string | null;
	isShown: boolean;
	onTake: (event: PointerEvent, part: TBendPart, id: string) => void;
	onPick: (id: string) => void;
}

const placed = ([x, y]: TVec) => ({ transform: `translate(${x}px, ${y}px)` });

/** Where a bend's marks are, in px from the picture's corner. */
const marksOf = (bend: TGradientBend, { width, height }: IPictureBox) => {
	const from = pixelsOf(width, height, [bend.x, bend.y]);
	const to = pixelsOf(width, height, [bend.toX, bend.toY]);
	const reach = bend.reach * unitsOf(width, height);
	const way = degToRad(bend.turn);
	const far = KNOB_FAR * Math.min(Math.max(bend.growth, 0.45), 3) ** 0.7;
	const knob: TVec = [to[0] + Math.cos(way) * far, to[1] - Math.sin(way) * far];
	const grip: TVec = [
		to[0] + Math.cos(degToRad(135)) * reach,
		to[1] + Math.sin(degToRad(135)) * reach,
	];

	return { from, to, reach, knob, grip };
};

/** What the hand has done to the picture, as marks to take hold of again. */
export const BendMarks = ({ gradient, box, picked, isShown, onTake, onPick }: IBendMarksProps) => {
	const all = gradient.bends.map((bend) => ({ bend, marks: marksOf(bend, box) }));
	const inHand = all.find(({ bend }) => bend.id === picked);

	return (
		<div
			className={styles.marks}
			style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
			data-shown={isShown || undefined}
		>
			<svg className={styles.lines} aria-hidden="true">
				{all.map(({ bend, marks: { from, to } }) => (
					<g key={bend.id} data-picked={bend.id === picked || undefined}>
						<path className={styles.under} d={`M${from.join()}L${to.join()}`} />

						<path className={styles.over} d={`M${from.join()}L${to.join()}`} />

						<circle className={styles.origin} cx={from[0]} cy={from[1]} r={3} />
					</g>
				))}

				{inHand && (
					<>
						<circle
							className={styles.under}
							cx={inHand.marks.to[0]}
							cy={inHand.marks.to[1]}
							r={inHand.marks.reach}
						/>

						<circle
							className={`${styles.over} ${styles.reach}`}
							cx={inHand.marks.to[0]}
							cy={inHand.marks.to[1]}
							r={inHand.marks.reach}
						/>

						<path
							className={styles.under}
							d={`M${inHand.marks.to.join()}L${inHand.marks.knob.join()}`}
						/>

						<path
							className={styles.over}
							d={`M${inHand.marks.to.join()}L${inHand.marks.knob.join()}`}
						/>
					</>
				)}
			</svg>

			{inHand && (
				<>
					<span
						className={styles.grip}
						style={placed(inHand.marks.grip)}
						data-part="reach"
						onPointerDown={(event) => onTake(event, "reach", inHand.bend.id)}
					/>

					<span
						className={styles.grip}
						style={placed(inHand.marks.knob)}
						data-part="knob"
						onPointerDown={(event) => onTake(event, "knob", inHand.bend.id)}
					/>
				</>
			)}

			{all.map(({ bend, marks }, i) => (
				<button
					key={bend.id}
					type="button"
					className={styles.place}
					style={placed(marks.to)}
					data-bend={bend.id}
					aria-label={`Bend ${i + 1} of ${all.length}`}
					aria-description="Arrow keys pull it, [ and ] change its reach, comma and period turn it, minus and equals size it, Delete takes it away."
					aria-pressed={bend.id === picked}
					onFocus={() => onPick(bend.id)}
					onPointerDown={(event) => onTake(event, "place", bend.id)}
				/>
			))}
		</div>
	);
};
