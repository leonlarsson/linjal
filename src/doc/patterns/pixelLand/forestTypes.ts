/** Puts down a pixel of bark, in tones from 0 in a crack to 4 in the light. */
export type TBark = (x: number, y: number, tone: number) => void;

export interface INearPlant {
	x: number;
	y: number;
	tall: number;
	seed: number;
	light: number;
}

export type TSpot = [number, number];
