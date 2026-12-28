import { hundredths } from "#/lib/math";

import { rateLabel } from "./exportWords";
import type { TExportChoices } from "./useExportChoices";

const sizeFacts = ({
	doc,
	format,
	width,
	height,
	sheet,
	playsOnce,
	isRealPng,
	realSize: { unit, dotsPerInch },
	realWidth,
	realHeight,
	isPrint,
}: TExportChoices): string[] => {
	if (format.id === "spriteSheet") {
		return [
			`${width * sheet.columns} × ${height * sheet.rows} px`,
			`${sheet.count} frames at ${width} × ${height} px, ${sheet.columns} per row${playsOnce ? ", ends on the last" : ""}`,
		];
	}

	const real = `${realWidth?.length} × ${realHeight} ${unit}`;

	if (format.hasScale) {
		return [`${width} × ${height} px`, ...(isRealPng ? [`${real} at ${dotsPerInch} dpi`] : [])];
	}

	if (isPrint) {
		return [];
	}

	return format.id === "svg" && realWidth
		? [`${real}, scales to any size`]
		: [`${doc.width} × ${doc.height}, scales to any size`];
};

const lengthFacts = ({
	format,
	frameCount,
	rate,
	loops,
	loopSeconds,
	repeatsByItself,
	playsOnce,
	wantedLoops,
}: TExportChoices): string[] => {
	if (!format.isAnimated || format.id === "spriteSheet") {
		return [];
	}

	// An animated SVG moves between its frames, so how many there are says nothing of it.
	const frames =
		format.id === "animatedSvg" ? "" : `${frameCount * loops} frames at ${rateLabel(rate)} fps, `;
	const ending = repeatsByItself ? (playsOnce ? ", plays once" : ", repeats forever") : "";
	const total = `${frames}${hundredths(loopSeconds * loops)} s${ending}`;
	// A length that no number of whole loops comes to says so, rather than changing without a word.
	const wanted =
		format.canRepeat && !playsOnce && "seconds" in wantedLoops ? wantedLoops.seconds : null;
	const isOff = wanted !== null && Math.abs(wanted - loopSeconds * loops) > 0.05;

	if (loops === 1 && !isOff) {
		return [total];
	}

	const nearest = isOff ? `, the nearest to ${hundredths(wanted)} s` : "";

	return [
		total,
		`${loops} ${loops === 1 ? "loop" : "loops"} of ${hundredths(loopSeconds)} s${nearest}`,
	];
};

/** What the file will be, in words: its size, its frames and how long it plays. */
export const exportFactsOf = (choices: TExportChoices) => [
	...sizeFacts(choices),
	...lengthFacts(choices),
];
