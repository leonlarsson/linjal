import type { TWireShape, TWireThing } from "#/doc/patterns/wireframe/wireframeSchema";

import styles from "../PatternSettings.module.css";

const DRAWN: Record<TWireShape, string> = {
	cube: "M9 5L14 2.5L19 5V11L14 13.5L9 11ZM9 5L14 7.5L19 5M14 7.5V13.5",
	pyramid: "M14 2L21 11.5L13 14L7 10.5ZM14 2L13 14",
	octahedron: "M14 1.5L20 8L14 14.5L8 8ZM8 8L15 9.5L20 8M14 1.5L15 9.5L14 14.5",
	dodecahedron:
		"M14 1.5L20 4V11L14 14.5L8 11V4ZM14 5L17.5 7.2L16.2 11H11.8L10.5 7.2ZM14 5V1.5M17.5 7.2L20 4M10.5 7.2L8 4",
	icosahedron:
		"M14 1.5L20 4.8V11.2L14 14.5L8 11.2V4.8ZM14 4.5L18 11H10ZM14 4.5V1.5M20 4.8L14 4.5L8 4.8M18 11L20 4.8M10 11L8 4.8",
	crystal: "M14 1L18 5V11L14 15L10 11V5ZM10 5H18M10 11H18M14 1V15",
	globe:
		"M20.5 8A6.5 6.5 0 1 1 7.5 8A6.5 6.5 0 1 1 20.5 8ZM7.5 8H20.5M14 1.5C10 4 10 12 14 14.5M14 1.5C18 4 18 12 14 14.5",
	ring: "M23 8A9 5.5 0 1 1 5 8A9 5.5 0 1 1 23 8ZM18 7.5A4 1.8 0 1 1 10 7.5A4 1.8 0 1 1 18 7.5Z",
	knot: "M10 5C14 0 22 4 18 9C15 13 6 13 8 7C10 2 20 6 20 11C19 16 9 13 10 5Z",
	band: "M4 6C8 1 14 12 24 5M4 11C10 15 14 4 24 10M4 6V11M24 5V10",
	vase: "M9 2H19C19 6 15 7 15 10L18 14H10L13 10C13 7 9 6 9 2Z",
	shell:
		"M14 9C15.5 9 16 7 14 7C11 7 11 11 14.5 11C19 11 19 4 13.5 4C6 4 6 14 15 14C20 14 23 11 23 7",
	disc: "M24 8A10 4 0 1 1 4 8A10 4 0 1 1 24 8ZM19 8A5 1.8 0 1 1 9 8A5 1.8 0 1 1 19 8Z",
	spiral: "M8 3C12 0 20 1 20 4S8 7 8 9.5S20 13 20 15M8 3L20 4M8 9.5L20 8M9 6L19 6M10 12L19 12",
	funnel: "M23 4A9 2.5 0 1 1 5 4A9 2.5 0 1 1 23 4ZM5 4C12 6 13 9 13 15M23 4C16 6 15 9 15 15",
	tunnel:
		"M4 1H24V15H4ZM9 4.5H19V11.5H9ZM12 6.5H16V9.5H12ZM4 1L12 6.5M24 1L16 6.5M4 15L12 9.5M24 15L16 9.5",
	land: "M3 7L8 4L12 7H16L21 3L25 7M2 10.5H26M1 14H27M12 7L8 14M16 7L20 14",
	ripples:
		"M25 8A11 5 0 1 1 3 8A11 5 0 1 1 25 8ZM21 8A7 3 0 1 1 7 8A7 3 0 1 1 21 8ZM17 8A3 1.2 0 1 1 11 8A3 1.2 0 1 1 17 8Z",
	city: "M5 14V8H10V14M10 14V2H15V14M15 14V6H19V14M19 14V10H23V14M3 14H25",
	hypercube: "M7 1.5H21V14.5H7ZM11 5H17V11H11ZM7 1.5L11 5M21 1.5L17 5M7 14.5L11 11M21 14.5L17 11",
	sun: "M20.5 8A6.5 6.5 0 1 1 7.5 8A6.5 6.5 0 1 1 20.5 8ZM8 6.5H20M7.8 9H20.2M9 11.5H19",
};

/** A small drawing of what a thing is, in its own color. */
export const WireSample = ({ thing, colors }: { thing: TWireThing; colors: string[] }) => (
	<span className={styles.hotspotChip} style={{ background: colors[0] }}>
		<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
			<path
				d={DRAWN[thing.shape]}
				fill="none"
				stroke={
					colors[1 + (Math.max(thing.colorNumber - 2, 0) % Math.max(colors.length - 1, 1))] ??
					colors[0]
				}
				strokeLinejoin="round"
			/>
		</svg>
	</span>
);
