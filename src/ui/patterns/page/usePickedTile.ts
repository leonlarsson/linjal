import { useState } from "react";

import type { TPatternSettings } from "#/doc/patterns/patternSchema";
import { type IPatternPicture, tileAloneOf, tileSettingsOf } from "#/editor/patterns/patternLink";

/** The tile of a grid that's worked on alone, while the grid shows and still has it. */
export const usePickedTile = (
	picture: IPatternPicture,
	setPicture: (picture: IPatternPicture) => void,
) => {
	const { grid } = picture;
	const [pickedTile, setPickedTile] = useState<number | null>(null);
	const isThere = grid.enabled && pickedTile !== null && pickedTile < grid.columns * grid.rows;
	const tile = isThere ? pickedTile : null;

	return {
		tile,
		tileSettings: tile === null ? null : tileSettingsOf(grid, tile),
		setPickedTile,
		/** Gives a tile a pattern of its own, or takes that back. */
		setTile: (index: number, own: TPatternSettings | null) => {
			const { [index]: _dropped, ...others } = grid.ownTiles;
			const ownTiles = own ? { ...others, [index]: own } : others;
			setPicture({ ...picture, grid: { ...grid, ownTiles } });
		},
		/** Makes a tile's pattern the one pattern, across the whole picture. */
		putAlone: (index: number) => {
			setPickedTile(null);
			setPicture({
				...picture,
				settings: tileAloneOf(picture, index),
				grid: { ...grid, enabled: false },
			});
		},
	};
};
