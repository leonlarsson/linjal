import { mixColors } from "#/lib/color";
import { lerp, round, type TVec } from "#/lib/math";

import type { TPattern } from "../../patternSchema";
import { makePen } from "../../shared/pen";
import { markColorsOf } from "../../shared/shares";
import type { IMapLand } from "../landRaised";
import { LAND_PIECES, landOf } from "../mapLand";
import { type IMapInks, type IMapLook, isDarkColor } from "../mapLook";
import { type IMapPlaces, placesOn } from "../mapPlaces";
import type { TMap } from "../mapSchema";

/** What everything on a map goes by: its land, its colors, and how much of each part there is. */
export const mapBaseOf = (options: TPattern, look: IMapLook, groupId: string) => {
	const { box, seed, colors } = options;
	const own: TMap = options.map;
	const unit = Math.max(options.size, 8) / 100;
	const [width, height] = [(box.maxX - box.minX) / unit, (box.maxY - box.minY) / unit];
	const origin: TVec = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
	const pen = makePen({ groupId, origin, glow: { strength: 0, radius: 0 } });

	const marks = markColorsOf(colors);
	const paper = colors[0];
	const isDark = isDarkColor(paper);
	const inks: IMapInks = {
		paper,
		relief: marks[0],
		water: marks[1 % marks.length],
		green: marks[2 % marks.length],
		accent: marks[3 % marks.length],
		ink: marks[Math.min(marks.length - 1, 4)],
		field: marks[5] ?? mixColors(marks[0], paper, 0.55),
		all: marks,
		isDark,
	};

	/** How much of a part there is: 1 is the style's own, and past that it goes on to all of it. */
	const share = (part: keyof IMapLook["shares"]) => {
		const [set, base] = [own[part], look.shares[part]];

		return set <= 1 ? base * set : lerp(base, 1, set - 1);
	};

	const shapes = own.pieces.filter(({ kind }) => LAND_PIECES.has(kind));
	const land: IMapLand = landOf({
		width: round(width, 2),
		height: round(height, 2),
		seed,
		land: own.land === "auto" ? look.land : own.land,
		rain: own.rain,
		roughness: own.roughness,
		swirl: own.swirl,
		terraces: own.terraces,
		mirror: own.mirror,
		past: own.lift > 0 ? 330 : 0,
		pieces: shapes,
	});
	const placeOf = ({ x, y }: { x: number; y: number }): TVec => [
		(x - 0.5) * width,
		(y - 0.5) * height,
	];
	let known: IMapPlaces | null = null;
	const places = () => {
		known ??= placesOn(land, {
			width: round(width, 2),
			height: round(height, 2),
			seed,
			own: own.pieces.filter(({ kind }) => kind === "town").map(placeOf),
		});

		return known;
	};

	const sea = own.seaLevel;
	const { heightAt } = land;
	const isDry = ([x, y]: TVec) => heightAt(x, y) > sea + 0.004;

	return {
		options,
		own,
		look,
		pen,
		inks,
		marks,
		unit,
		width,
		height,
		origin,
		land,
		heightAt,
		places,
		placeOf,
		sea,
		isDry,
		share,
	};
};

export type TMapBase = ReturnType<typeof mapBaseOf>;
