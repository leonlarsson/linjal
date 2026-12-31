import { clockTime } from "#/lib/clockTime";

/** How much of a song a film has: all of it, or so many seconds from where it was. */
const LENGTHS = ["60", "30", "15"] as const;

export type TSongPart = "whole" | (typeof LENGTHS)[number];

/** Which seconds of a song that is: near its end, the last ones. */
export const songPartOf = (part: TSongPart, from: number, whole: number) => {
	const seconds = part === "whole" ? whole : Math.min(Number(part), whole);

	return { start: part === "whole" ? 0 : Math.min(from, whole - seconds), seconds };
};

export const songPartsOf = (from: number, whole: number): { value: TSongPart; label: string }[] => [
	{ value: "whole", label: `All of it (${clockTime(whole)})` },
	...LENGTHS.filter((length) => Number(length) < whole).map((value) => {
		const { start } = songPartOf(value, from, whole);

		return { value, label: `${value} s from ${clockTime(start)}` };
	}),
];
