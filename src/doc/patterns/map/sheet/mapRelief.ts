import { mixColors, withAlpha } from "#/lib/color";
import { round, type TVec } from "#/lib/math";

import { turnOf } from "../../coral/coralGrowth";
import type { IContourGrid } from "../../shared/contours";

import type { TMapBase } from "./mapBase";
import type { TMapPen } from "./mapPen";
import { type IRegions, regionsOf } from "./regions";

/** The lie of the land in color: tints by height, the sun's light and shade, the sea and the woods. */
export const mapReliefOf = (
	{ options, own, land, heightAt, sea, width, height, inks, places, share }: TMapBase,
	{ area }: TMapPen,
) => {
	const above = regionsOf(land.grid);
	const kept = new Map<number, IRegions>();
	const landAbove = (level: number) => {
		const key = Math.round(level * 1e6);
		const regions = kept.get(key) ?? above(level);
		kept.set(key, regions);

		return regions;
	};

	const fillAbove = (
		level: number,
		color: string,
		{
			name = "Height",
			line: round_,
		}: { name?: string; line?: { color: string; width: number } } = {},
	) => {
		const { outlines, holes } = landAbove(level);
		area(outlines, color, {
			name,
			holes,
			isSmooth: true,
			level: Math.max(level, sea),
			line: round_,
		});
	};

	const gridOf = (valueAt: (x: number, y: number) => number, apart = 9): IContourGrid => {
		const tall = height + (own.lift > 0 ? 640 : 0);
		const [columns, rows] = [Math.ceil((width * 1.02) / apart), Math.ceil((tall * 1.02) / apart)];
		const at = (c: number, r: number): TVec => [
			(c / columns - 0.5) * width * 1.02,
			(r / rows - 0.5) * tall * 1.02,
		];
		const values = new Float64Array((columns + 1) * (rows + 1));

		for (let r = 0; r <= rows; r++) {
			for (let c = 0; c <= columns; c++) {
				values[r * (columns + 1) + c] = valueAt(...at(c, r));
			}
		}

		return { columns, rows, values, at };
	};

	const fillWhere = (grid: IContourGrid, level: number, color: string, name: string) => {
		const { outlines, holes } = regionsOf(grid)(level, 0.7);
		area(outlines, color, { name, holes, isSmooth: true });
	};

	// The angle says where the sun is, from the top left at 0.
	const [sunX, sunY] = turnOf(0.625 + options.angle / 360);
	/** How steeply a place faces the sun, below 0 where it's turned away. */
	const lightAt = (x: number, y: number) => {
		const by = 5;
		const [dx, dy] = [
			heightAt(x + by, y) - heightAt(x - by, y),
			heightAt(x, y + by) - heightAt(x, y - by),
		];

		return -(dx * sunX + dy * sunY) * 14;
	};

	const slopeAt = (x: number, y: number): TVec => {
		const by = 5;

		return [
			(heightAt(x + by, y) - heightAt(x - by, y)) * 14,
			(heightAt(x, y + by) - heightAt(x, y - by)) * 14,
		];
	};

	const shade = (dark: string, light: string, strength = 1, steps = 5) => {
		const amount = share("shading") * strength;

		if (amount <= 0) {
			return;
		}

		const grid = gridOf((x, y) => (heightAt(x, y) > sea - 0.02 ? lightAt(x, y) : 0), 6.5);
		const away = { ...grid, values: grid.values.map((value) => -value) };

		for (let i = 0; i < steps; i++) {
			fillWhere(
				away,
				0.1 + (i * 0.85) / steps,
				withAlpha(dark, round((amount * 0.85) / steps)),
				"Shadow",
			);
		}

		const lit = Math.ceil(steps * 0.6);

		for (let i = 0; i < lit; i++) {
			fillWhere(
				grid,
				0.16 + (i * 0.72) / lit,
				withAlpha(light, round((amount * 0.51) / lit)),
				"Light",
			);
		}
	};

	const tint = (tints: { from: number; color: string }[], strength = 1) => {
		const amount = share("heightColors") * strength;

		for (const { from, color } of tints) {
			if (from > sea) {
				fillAbove(from, amount >= 1 ? color : mixColors(inks.paper, color, amount));
			}
		}
	};

	/** The sea over everything lower than it, in tints from the shore out to where it's deep. */
	const flood = (waters: string[], shore?: { color: string; width: number }) => {
		const grid = { ...land.grid, values: land.grid.values.map((value) => -value) };
		const regions = regionsOf(grid);
		waters.forEach((color, i) => {
			const { outlines, holes } = regions(-sea + i * 0.07);
			area(outlines, color, {
				name: "Water",
				holes,
				isSmooth: true,
				level: sea,
				line: i === 0 ? shore : undefined,
			});
		});
	};

	const woods = (color: string, level = 0.1) => {
		const amount = share("woods");

		if (amount <= 0) {
			return;
		}

		const { woodAt } = places();
		const grid = gridOf((x, y) => (heightAt(x, y) > sea + 0.006 ? woodAt(x, y) : -1), 7);
		fillWhere(grid, level + (0.6 - amount) * 0.9, color, "Woods");
	};

	return { gridOf, fillAbove, fillWhere, landAbove, lightAt, slopeAt, shade, tint, flood, woods };
};
