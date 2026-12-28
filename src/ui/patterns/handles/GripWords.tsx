import { clamp, type TVec } from "#/lib/math";

import styles from "./PatternGrips.module.css";

/** How large the mark of a grip is, in px. */
const GRIP = 24;

interface IGripWordsProps {
	/** Where the grip is in the room, in px, and how wide that is. */
	at: TVec;
	roomWidth: number;
	/** Which way the arm it's on goes, to stand clear of it. */
	way: TVec | null;
	/** A finger hides more than the mouse does. */
	isUnderFinger: boolean;
	words: string;
}

/** What a grip says of itself while it's pointed at or held. */
export const GripWords = ({
	at: [x, y],
	roomWidth,
	way,
	isUnderFinger,
	words,
}: IGripWordsProps) => {
	const [toX, toY]: TVec = !way || isUnderFinger ? [0, y < 64 ? 1 : -1] : [way[1], -way[0]];
	const off = isUnderFinger ? 34 : GRIP / 2 + 4;
	// About as wide as the words are, which is near enough to keep them in sight.
	const half = Math.min(words.length * 6.5 + 14, 220) / 2;
	const middle = clamp(x + toX * (off + half), half + 4, Math.max(roomWidth - half - 4, half + 4));

	return (
		<span
			className={styles.words}
			style={{
				left: `calc(50% + ${middle - x}px)`,
				top: `calc(50% + ${toY * off}px)`,
				translate: `-50% ${(toY - 1) * 50}%`,
			}}
		>
			{words}
		</span>
	);
};
