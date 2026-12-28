/**
 * Fetches a picture and makes it ready to be painted, so it's there the moment it's put on the page.
 * One that can't be had is as ready as it gets: the page then goes on without it.
 */
export const pictureReady = async (
	of: Partial<Pick<HTMLImageElement, "src" | "srcset" | "sizes">>,
) => {
	const image = Object.assign(new Image(), of);

	try {
		await image.decode();
	} catch {
		// It's fetched again where it's shown.
	}
};
