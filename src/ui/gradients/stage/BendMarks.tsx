import { type CSSProperties, type PointerEvent, useState } from "react";

import { wayOf } from "#/doc/gradients/gradientBends";
import { colorAt } from "#/doc/gradients/gradientRamp";
import type { TGradient, TGradientBend } from "#/doc/gradients/gradientSchema";
import { pixelsOf, unitsOf } from "#/doc/gradients/gradientUnits";
import { add, angleOf, degToRad, lerpVec, sub, type TVec } from "#/lib/math";

import { type IPictureBox, KNOB_FAR, type TBendPart } from "./useHands";

import styles from "./Marks.module.css";

interface IBendMarksProps {
	gradient: TGradient;
	/** What each of them is called. */
	name: string;
	box: IPictureBox;
	picked: string | null;
	isShown: boolean;
	onTake: (event: PointerEvent, part: TBendPart, id: string) => void;
	onPick: (id: string) => void;
}

const placed = ([x, y]: TVec) => ({ transform: `translate(${x}px, ${y}px)` });

/** A line that rounds each of its corners, from the middle of one piece to the middle of the next. */
const smoothLine = (places: TVec[]) =>
	places
		.map((place, i) => {
			const next = places[i + 1];

			if (i === 0 || !next) {
				return `${i === 0 ? "M" : "L"}${place.join()}`;
			}

			return `Q${place.join()} ${lerpVec(place, next, 0.5).join()}`;
		})
		.join("");

/** Where a bend's marks are, in px from the picture's corner. */
const marksOf = (bend: TGradientBend, { width, height }: IPictureBox) => {
	const from = pixelsOf(width, height, [bend.x, bend.y]);
	const to = pixelsOf(width, height, [bend.toX, bend.toY]);
	const reach = bend.reach * unitsOf(width, height);
	const way = degToRad(bend.kind === "drop" ? bend.tone * 360 : bend.turn);
	const far = KNOB_FAR * Math.min(Math.max(bend.growth, 0.45), 3) ** 0.7;
	const knob: TVec = [to[0] + Math.cos(way) * far, to[1] - Math.sin(way) * far];
	// A comb's is out to the side, at the next tooth, and a drop's away from its knob.
	const side = {
		comb: angleOf(sub(to, from)) + Math.PI / 2,
		drop: Math.PI - way,
		pull: degToRad(135),
		stir: degToRad(135),
	}[bend.kind];
	const grip: TVec = [to[0] + Math.cos(side) * reach, to[1] + Math.sin(side) * reach];
	const line = smoothLine(wayOf(bend).map((place) => pixelsOf(width, height, place)));

	return { from, to, reach, knob, grip, line };
};

/** A pull is turned and sized by its knob, and a drop goes round its colors. */
const hasKnob = ({ kind }: TGradientBend) => kind === "pull" || kind === "drop";

/** The teeth of a comb on both sides of the one in hand, in px. */
const teethOf = ({ from, to, reach }: ReturnType<typeof marksOf>) => {
	const way = angleOf(sub(to, from)) + Math.PI / 2;

	return [-3, -2, -1, 1, 2, 3].map((tooth) => {
		const by: TVec = [Math.cos(way) * reach * tooth, Math.sin(way) * reach * tooth];

		return `M${add(from, by).join()}L${add(to, by).join()}`;
	});
};

const Ring = ({ at: [x, y], radius }: { at: TVec; radius: number }) => (
	<>
		<circle className={styles.under} cx={x} cy={y} r={radius} />

		<circle className={`${styles.over} ${styles.reach}`} cx={x} cy={y} r={radius} />
	</>
);

/** What the hand has done to the picture, as marks to take hold of again. */
export const BendMarks = ({
	gradient,
	name,
	box,
	picked,
	isShown,
	onTake,
	onPick,
}: IBendMarksProps) => {
	/** The one the pointer is on, which shows its reach before it's picked. */
	const [pointedAt, setPointedAt] = useState<string | null>(null);
	const all = gradient.bends.map((bend) => ({ bend, marks: marksOf(bend, box) }));
	const inHand = all.find(({ bend }) => bend.id === picked);
	const pointed = all.find(({ bend }) => bend.id === pointedAt && bend.id !== picked);

	return (
		<div
			className={styles.marks}
			style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
			data-shown={isShown || undefined}
		>
			<svg className={styles.lines} aria-hidden="true">
				{all.map(({ bend, marks: { from, line } }) => (
					<g key={bend.id}>
						<path className={styles.under} d={line} />

						<path className={styles.over} d={line} />

						<circle className={styles.origin} cx={from[0]} cy={from[1]} r={3} />
					</g>
				))}

				{inHand?.bend.kind === "comb" &&
					teethOf(inHand.marks).map((tooth) => (
						<g key={tooth}>
							<path className={styles.under} d={tooth} />

							<path className={`${styles.over} ${styles.reach}`} d={tooth} />
						</g>
					))}

				{inHand && inHand.bend.kind !== "comb" && (
					<Ring at={inHand.marks.to} radius={inHand.marks.reach} />
				)}

				{pointed && pointed.bend.kind !== "comb" && (
					<Ring at={pointed.marks.to} radius={pointed.marks.reach} />
				)}

				{inHand && hasKnob(inHand.bend) && (
					<>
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

					{hasKnob(inHand.bend) && (
						<span
							className={styles.grip}
							style={placed(inHand.marks.knob)}
							data-part="knob"
							onPointerDown={(event) => onTake(event, "knob", inHand.bend.id)}
						/>
					)}
				</>
			)}

			{all.map(({ bend, marks }, i) => (
				<button
					key={bend.id}
					type="button"
					className={styles.place}
					style={
						{
							...placed(marks.to),
							"--own": bend.kind === "drop" ? colorAt(gradient, bend.tone) : undefined,
						} as CSSProperties
					}
					data-bend={bend.id}
					aria-label={`${name} ${i + 1} of ${all.length}`}
					aria-description="Arrow keys pull it, [ and ] change its reach, comma and period turn it, minus and equals size it, Delete removes it."
					aria-pressed={bend.id === picked}
					onFocus={() => onPick(bend.id)}
					onPointerEnter={() => setPointedAt(bend.id)}
					onPointerLeave={() => setPointedAt(null)}
					onPointerDown={(event) => onTake(event, "place", bend.id)}
				/>
			))}
		</div>
	);
};
