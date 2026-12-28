const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
	["week", 604_800_000],
	["day", 86_400_000],
	["hour", 3_600_000],
	["minute", 60_000],
];

/** "3 hours ago", "yesterday", "just now". */
export const timeSince = (then: number, now = Date.now()) => {
	const passed = now - then;
	const [unit, length] = UNITS.find(([, one]) => passed >= one) ?? [];

	return unit && length
		? new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
				-Math.floor(passed / length),
				unit,
			)
		: "just now";
};
