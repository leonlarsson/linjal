/** Colors side by side, as a chip or a button shows them: a `span` each, which its owner's styles lay out. */
export const ColorsInRow = ({ colors }: { colors: string[] }) =>
	colors.map((color, i) => (
		// biome-ignore lint/suspicious/noArrayIndexKey: a color is known by its place, as there may be two alike
		<span key={i} style={{ background: color }} />
	));
