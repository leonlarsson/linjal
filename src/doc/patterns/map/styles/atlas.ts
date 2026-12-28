import { mixColors, withAlpha } from "#/lib/color";

import { alongLine, blobOf, ringOf } from "../mapLines";
import { type TMapSheet } from "../mapSheet";
import { drawRailways, drawRoads } from "../signs/built";
import { drawTops } from "../signs/heights";
import { drawGrid } from "../signs/mapFrame";
import { drawTravelers } from "../signs/travelers";

import { nameTowns, trailsOver } from "./styleParts";

export const drawAtlas = (sheet: TMapSheet) => {
	const { inks } = sheet;
	sheet.tint(
		[0.35, 0.6].map((from, i) => ({
			from,
			color: mixColors(inks.paper, inks.relief, 0.08 + i * 0.1),
		})),
	);
	sheet.woods(mixColors(inks.paper, inks.green, 0.8));
	sheet.shade(mixColors(inks.relief, "#000000", 0.5), "#ffffff", 0.75);
	sheet.contours(inks.relief, { opacity: 0.5 });
	sheet.rivers(inks.water, 1.4);
	sheet.flood([mixColors(inks.paper, inks.water, 0.62), mixColors(inks.paper, inks.water, 0.78)], {
		color: inks.water,
		width: 1.4,
	});
	drawGrid(sheet, { color: inks.water, apart: 160, width: 0.8, hasNumbers: true });
	drawRailways(sheet, mixColors(inks.ink, inks.paper, 0.25), { light: inks.paper, width: 1.2 });
	const built = sheet
		.towns()
		.map(({ at, rank }, i) =>
			blobOf(at, [5, 13, 25][rank], sheet.random(800 + i), { unevenness: 0.38 }),
		);
	sheet.area(built, mixColors(inks.paper, inks.accent, 0.3), {
		name: "Built up",
		line: { color: mixColors(inks.paper, inks.accent, 0.5), width: 0.8 },
	});
	const roads = drawRoads(sheet, {
		casing: mixColors(inks.accent, inks.ink, 0.35),
		fill: inks.accent,
		minor: mixColors(inks.field, inks.ink, 0.45),
		minorFill: inks.field,
		width: 4.2,
	});

	for (const { spots, isMain } of roads) {
		if (isMain) {
			sheet.line(spots, { color: mixColors(inks.accent, "#ffffff", 0.75), width: 0.9 });
		}
	}

	const towns = sheet.towns();
	sheet.pen.lift();
	sheet.area(
		towns.map(({ at, rank }) => ringOf(at, [3, 4, 5.4][rank], 22)),
		"#ffffff",
		{ name: "Towns", line: { color: inks.ink, width: 1.3 } },
	);

	for (const { at, rank } of towns) {
		sheet.keep(at, 5 + rank * 2);
	}

	nameTowns(sheet, inks.ink, { sizes: [9.5, 13, 21], gap: 7, face: "plain" });
	roads
		.filter(({ spots }) => spots.length > 5)
		.slice(0, Math.round(26 * sheet.share("symbols")))
		.forEach(({ spots, isMain }, i) => {
			const { at } = alongLine(spots, 0.45);

			if (sheet.hasRoom(at, 12, 8)) {
				const color =
					i % 4 === 0
						? mixColors(inks.green, "#04331f", 0.6)
						: isMain
							? mixColors(inks.water, "#0b2c66", 0.6)
							: inks.ink;
				const box = isMain || i % 4 === 0 ? color : inks.field;
				sheet.label(at, [i % 4 === 0 ? `E${4 + i * 3}` : String(6 + ((i * 13) % 90))], {
					color: isMain || i % 4 === 0 ? "#ffffff" : inks.ink,
					box,
					size: 8.5,
					isCentered: true,
					face: "plain",
				});
			}
		});
	const trips = trailsOver(sheet, 3).slice(0, Math.round(3 * sheet.share("overprint")));

	for (const trip of trips) {
		sheet.line(trip, { color: withAlpha(inks.water, 0.45), width: 7, isRound: true });
	}

	drawTops(sheet, mixColors(inks.relief, inks.ink, 0.5), { size: 7.5 });
	drawTravelers(
		sheet,
		roads.filter(({ isMain }) => isMain).map(({ spots }) => spots),
		{ kind: "train", color: inks.ink, size: 5, each: 1.4, line: "#ffffff" },
	);
};
