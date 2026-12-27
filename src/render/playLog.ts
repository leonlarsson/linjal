/**
 * What playing costs, noted while the speed test runs (`ui/SpeedTest.tsx`): what draws and what
 * makes the frames write here, and nothing else reads it.
 */
export type TPlayedBy = "canvas" | "card";

export interface IDrawnFrame {
	by: TPlayedBy;
	/** In ms: what the page itself spent on it. The card may still be at work after. */
	took: number;
	/** Of that, turning the list into what the card is told. */
	encoding: number;
}

export const playLog = {
	isOn: false,
	/** What's to draw, while the test asks for one of them. */
	wanted: null as TPlayedBy | null,
	drawn: [] as IDrawnFrame[],
	/** Why the last frame wasn't drawn by the card, if it wasn't. */
	whyNotCard: null as string | null,
	/** How long a worker takes over a frame, how many frames apart they're made, and what's kept. */
	making: { ms: 0, stride: 1, workers: 0, kept: 0, bytes: 0 },
};
