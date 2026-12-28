import type { ISize } from "#/doc/artboard";

import styles from "./SizeGlyph.module.css";

interface ISizeGlyphProps {
	size: ISize;
	/** How long the longer side of a large artboard is drawn, in px. */
	side?: number;
	/** Takes no more width than it's drawn with, instead of a square that lines names up. */
	isHugged?: boolean;
}

/** An artboard's proportions, drawn small; a small one smaller, so it doesn't pass for a large one. */
export const SizeGlyph = ({ size, side = 16, isHugged = false }: ISizeGlyphProps) => {
	const longest = Math.max(size.width, size.height);
	const share = longest < 256 ? 0.4 : longest < 1000 ? 0.7 : 1;

	return (
		<span className={styles.glyph} style={{ width: isHugged ? undefined : side, height: side }}>
			<span
				className={styles.shape}
				style={{
					width: (size.width / longest) * side * share,
					height: (size.height / longest) * side * share,
				}}
			/>
		</span>
	);
};
