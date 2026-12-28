import { PrintSettingsSchema, type TPrintSettings } from "#/doc/print/paper";
import { layOutPrint } from "#/doc/print/printLayout";
import type { TDoc } from "#/doc/schema";
import { APP_NAME } from "#/lib/app";

import { isRepeatingDoc } from "./printExport";

const KEY = `${APP_NAME.toLowerCase()}:print-settings`;

/** Where paper is measured in inches. */
const INCH_REGIONS = ["US", "CA", "MX", "PH", "CL", "CO"];

/** The paper most printers near whoever is reading this hold. */
const usualSettings = (): TPrintSettings => {
	const region = navigator.language.split("-")[1]?.toUpperCase();

	return PrintSettingsSchema.parse(
		region && INCH_REGIONS.includes(region)
			? { paper: "letter", unit: "in", poster: { margin: 6.35, overlap: 12.7 } }
			: {},
	);
};

const keptSettings = () => {
	try {
		const kept = PrintSettingsSchema.safeParse(JSON.parse(localStorage.getItem(KEY) ?? "null"));

		return kept.success ? kept.data : usualSettings();
	} catch {
		return usualSettings();
	}
};

/**
 * The paper last printed on in this browser, turned the way this document lies, and one sheet of
 * it: a poster's settings are kept, but nobody wants eight sheets for not looking. A pattern that
 * repeats starts by going on all over it, unless its tile is larger than the paper: that would
 * show less than was on the screen.
 */
export const startingPrintSettings = (doc: TDoc): TPrintSettings => {
	const last = keptSettings();
	const kept: TPrintSettings = {
		...last,
		orientation: null,
		poster: { ...last.poster, enabled: false },
	};
	const repeated: TPrintSettings = { ...kept, placement: "repeat" };
	const holdsTile = layOutPrint(doc, repeated, true).tiles?.every((count) => count >= 1);

	return holdsTile && isRepeatingDoc(doc) ? repeated : kept;
};

/** Keeps the paper a picture was just laid on, for the next one. */
export const rememberPrintSettings = (settings: TPrintSettings) => {
	try {
		// Repeat is for some patterns only, so the next picture is laid as the last other one was.
		const { placement } = settings.placement === "repeat" ? keptSettings() : settings;
		localStorage.setItem(KEY, JSON.stringify({ ...settings, placement }));
	} catch {
		// The next one starts on the usual paper.
	}
};
