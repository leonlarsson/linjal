import { ICON_GRIDS } from "./iconGrids";

/** The rows of an icon as one path, a run of pixels at a time. */
const pathOfRows = (rows: string, side: number) =>
	rows
		.split(" ")
		.flatMap((row, y) =>
			[...Number.parseInt(row, 32).toString(2).padStart(side, "0").matchAll(/1+/g)].map(
				({ index, 0: run }) => `M${index} ${y}h${run.length}v1h-${run.length}z`,
			),
		)
		.join("");

const paths = new Map<string, string>();

interface IPixelIconProps {
	drawings: readonly string[];
	size: number;
}

/**
 * An icon in whole pixels: the largest drawing that fits the size, and past the largest each of its
 * pixels a whole number of the page's.
 */
export const PixelIcon = ({ drawings, size }: IPixelIconProps) => {
	const place = Math.max(
		ICON_GRIDS.findIndex((side) => side <= size),
		size < (ICON_GRIDS.at(-1) ?? 0) ? ICON_GRIDS.length - 1 : 0,
	);
	const side = ICON_GRIDS[place] ?? ICON_GRIDS[0];
	const rows = drawings[place] ?? "";
	const scale = Math.max(1, Math.floor(size / side));
	const drawn = side * scale;
	let path = paths.get(rows);

	if (path === undefined) {
		path = pathOfRows(rows, side);
		paths.set(rows, path);
	}

	// The room of the size asked for, the drawing in its middle on a whole pixel.
	const inset = Math.max(0, Math.floor((size - drawn) / 2));
	const room = Math.max(size, drawn);

	return (
		<svg
			width={room}
			height={room}
			viewBox={`0 0 ${room} ${room}`}
			fill="currentColor"
			shapeRendering="crispEdges"
			aria-hidden="true"
		>
			<path d={path} transform={`translate(${inset} ${inset}) scale(${scale})`} />
		</svg>
	);
};
