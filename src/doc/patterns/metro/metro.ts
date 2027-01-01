import { makeGroup } from "#/doc/makers";
import { contrastOf, mixColors } from "#/lib/color";
import { seededRandom, type TVec } from "#/lib/math";

import { clippedToBox } from "../frame";
import { backdropOf } from "../shared/outlinesShape";
import type { IPatternMade } from "../shared/patternMade";
import { makePen } from "../shared/pen";

import { metroInks, metroLineColors } from "./metroColors";
import { HAIR } from "./metroGrid";
import { groundInks, groundOf } from "./metroGround";
import { metroMarks } from "./metroMarks";
import { namesOf } from "./metroNames";
import { carriedBy } from "./metroOdd";
import { headingOn, metroPartsOf, movedBy } from "./metroParts";
import type { IMetroOptions, TMetroLineStyle } from "./metroSchema";
import { crossingsOf } from "./metroStations";
import { carriagesOf, drawingOf } from "./metroTrains";

/** A Metro: a map of lines that run together, part and meet, drawn as it's laid out. */

export const metroDrawn = (given: IMetroOptions): IPatternMade => {
	// Lines that never run side by side have no room between them to widen.
	const isApart = given.metro.mostTogether === 1;
	const options = isApart
		? { ...given, metro: { ...given.metro, bundleGap: 0, unravel: 0 } }
		: given;
	const { box, colors, metro, seed } = options;
	const group = makeGroup("Metro");
	const parts = metroPartsOf(options);
	const { layout, pitch, width, spots, stops } = parts;
	const { grid, lines, stations } = layout;
	const { step } = grid;
	const inks = metroInks(colors);
	const inkOf = metroLineColors(options, lines);
	const drawing = drawingOf(options, parts);
	const carried = carriedBy(
		options,
		step,
		stations.map(({ place }) => grid.placeAt(...place)),
	);
	const pen = makePen({
		groupId: group.id,
		origin: [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2],
		glow: { strength: metro.glow, radius: Math.max(width * 2.4 * metro.glow, 0.5) },
		slack: HAIR,
	});
	const room = width * 2;
	const window = {
		x: box.minX - room,
		y: box.minY - room,
		width: box.maxX - box.minX + room * 2,
		height: box.maxY - box.minY + room * 2,
	};
	const ground = groundOf(options, layout);
	const groundInk = groundInks(colors, metro);

	// The widest lies lowest, on a page that's the zone outside them all and is never bent.
	ground.zones.forEach((zone, i) => {
		pen.through(window, i === 0 ? null : (carried?.any ?? null));
		pen.area([zone], groundInk.zone(ground.zones.length - 1 - i), "Zone");
	});
	pen.through(window, carried?.any ?? null);

	for (const river of ground.rivers) {
		pen.area([river], groundInk.river, "River");
	}

	const widthOf = (line: number) =>
		width * (metro.lines.find(({ id }) => id === lines[line].route.plan.id)?.width ?? 1);
	const styleOf = (line: number): TMetroLineStyle => {
		const { id } = lines[line].route.plan;
		const own = metro.lines.find((one) => one.id === id)?.style ?? "auto";
		const isStyled = seededRandom(seed * 37 + line * 23 + 1)() < metro.styledShare;

		return own === "auto" ? (isStyled ? metro.lineStyle : "solid") : own;
	};
	/** Lines of a kind, with their shape there though there are none at the moment. */
	const stroke = (runs: TVec[][], like: Parameters<typeof pen.line>[1]) => {
		for (const run of runs.length > 0 ? runs : [[]]) {
			pen.line(run, like);
		}
	};
	/** One line, or pieces of it, with what its style has inside it. */
	const drawLine = (runs: TVec[][], line: number, name: string) => {
		const [thick, style] = [widthOf(line), styleOf(line)];
		pen.lift();
		stroke(runs, {
			name,
			color: inkOf[line],
			width: thick,
			glows: true,
			...(style === "dashed" && { dash: 1.6, gap: 0.7 }),
		});

		if (style === "hollow" || style === "striped") {
			pen.lift();
			stroke(runs, {
				name: `${name} inside`,
				color: style === "hollow" ? inks.ground : mixColors(inkOf[line], inks.ground, 0.6),
				width: thick * (style === "hollow" ? 0.44 : 0.3),
			});
		}
	};
	const shownLines = spots.map((_, line) => drawing.linePartsOf(line));

	if (metro.relief > 0) {
		const by = metro.relief * width * 0.9;
		pen.lift();
		shownLines.forEach((runs, line) => {
			stroke(
				runs.map((run) => run.map(([x, y]): TVec => [x + by * 0.7, y + by])),
				{ name: "Shadow", color: inks.shadow, width: widthOf(line) },
			);
		});
	}

	shownLines.forEach((runs, line) => {
		drawLine(runs, line, `Line ${line + 1}`);
		// Right over its own line, so that one which crosses later covers it too.
		const carriages = carriagesOf(options, parts, line);

		if (carriages) {
			pen.lift();
			stroke(metro.drawn < 1 ? [] : carriages, {
				name: `Train ${line + 1}`,
				color: contrastOf(inks.fill, inkOf[line]) > 2 ? inks.fill : inks.type,
				width: widthOf(line) * 0.56,
				glows: true,
			});
		}
	});
	const markers = new Set(
		stations.filter(({ kind }) => kind === "interchange").map(({ place }) => String(place)),
	);

	if (metro.crossings === "gap") {
		for (const { at, way, over, under } of crossingsOf(lines, grid)) {
			if (markers.has(String(at))) {
				continue;
			}

			const { on, right } = headingOn(grid, at, way);
			const middle = grid.placeAt(...at);
			const [first, last] = [over[0].slot - 0.5, over[over.length - 1].slot + 0.5];
			const long = Math.min((under + 0.5) * pitch * 1.45 + width * 0.35, step * 0.6);
			// It opens once every line that goes over has come by.
			const isOpen =
				drawing.shownAt(
					middle,
					over.map(({ line }) => line),
				) > 0;
			const stretch = (slot: number, by: number): TVec[] =>
				(isOpen ? [-by, by] : []).map((far) =>
					movedBy(movedBy(middle, right, slot * pitch), on, far),
				);
			pen.lift();
			pen.line(stretch((first + last) / 2, long), {
				name: "Gap",
				color: inks.ground,
				width: (last - first) * pitch + width * 0.5,
			});

			for (const { line, slot } of over) {
				drawLine([stretch(slot, long + 0.5)], line, `Over ${line + 1}`);
			}
		}
	}

	const marks = metroMarks(pen, options, parts, inks, inkOf);
	const markAt = (at: TVec) => pen.through(window, carried?.markAt(at) ?? null);
	pen.lift();

	if (marks.markSize > 0) {
		for (const stop of stops) {
			markAt(stop.at);
			marks.stop(
				stop,
				drawing.shownAt(
					stop.at,
					stop.slots.map(({ line }) => line),
				),
			);
		}

		for (const station of stations) {
			if (station.kind === "end") {
				const at = grid.placeAt(...station.place);
				markAt(at);
				marks.end(station, drawing.shownAt(at, station.lines));
			}
		}
	}

	for (const station of stations) {
		if (station.kind === "interchange") {
			markAt(grid.placeAt(...station.place));
			marks.interchange(station, drawing.interchangeShown);
		}
	}

	const names = namesOf(options);
	const type = { color: inks.type, halo: inks.ground, face: "plain" } as const;

	if (names.length > 0) {
		const [{ size, turn }] = names;
		pen.ready(
			{ ...type, size, turn },
			[...new Set(names.flatMap(({ text }) => [...text].filter((one) => one !== " ")))].join(""),
		);
	}

	for (const { text, middle, half, turn, size, at, on } of names) {
		const [cos, sin] = turn === 0 ? [1, 0] : [Math.SQRT1_2, -Math.SQRT1_2];
		const start = carried ? carried.markAt(at)(middle) : middle;
		// As the map is drawn they're written out, a letter at a time.
		pen.text(
			text.slice(0, Math.ceil(text.length * drawing.shownAt(at, on))),
			[start[0] - half[0] * cos, start[1] - half[0] * sin],
			{ ...type, size, turn },
		);
	}

	const inside = clippedToBox({ name: "Map", box }, group, [
		backdropOf(options, group.id),
		...pen.shapes(),
	]);

	return { shapes: inside.shapes, groups: [group, ...inside.groups] };
};
