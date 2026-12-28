import { type IPatternPicture, tileSettingsOf } from "#/editor/patterns/patternLink";

const isCropTrack = ({ property }: { property: string }) => property.startsWith("crop.");

/** A picture with its pattern (or a tile's) in it as another had it, whatever else has changed since. */
export const withCropOf = (
	from: IPatternPicture,
	picture: IPatternPicture,
	tile: number | null,
): IPatternPicture => {
	const { settings, grid, motion } = picture;

	if (tile !== null) {
		const was = tileSettingsOf(from.grid, tile);
		const own = { ...tileSettingsOf(grid, tile), crop: was.crop };
		const { [tile]: _own, ...others } = grid.ownTiles;
		// One that was the grid's own throw is that again.
		const isThrown = !from.grid.ownTiles[tile] && JSON.stringify(own) === JSON.stringify(was);

		return {
			...picture,
			grid: { ...grid, ownTiles: isThrown ? others : { ...others, [tile]: own } },
		};
	}

	return {
		...picture,
		settings: { ...settings, crop: from.settings.crop },
		...(motion && {
			motion: {
				...motion,
				tracks: [
					...motion.tracks.filter((track) => !isCropTrack(track)),
					...(from.motion?.tracks.filter(isCropTrack) ?? []),
				],
			},
		}),
	};
};
