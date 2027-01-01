import { describe, expect, it } from "vitest";

import type { TPatternSettings } from "../patternSchema";
import { ownPatch, ownSettingsOf, ownValueOf } from "../settings/ownSettings";
import { startingSettingsOf } from "../settings/simple";

import { metroDrawn } from "./metro";
import { METRO_STYLES, MetroSchema, type TMetro } from "./metroSchema";

const BOX = { minX: 0, minY: 0, maxX: 1200, maxY: 800 };

const STATES: Record<string, Partial<TMetro>> = {
	"as it starts": {},
	"with everything on": {
		rivers: [{ id: "r1", x: 0.5, y: 0.6, angle: 0, width: 0.05, bend: 0.5 }],
		zoneCount: 3,
		nameShare: 0.6,
		trainShare: 1,
		styledShare: 0.6,
		lineStyle: "hollow",
	},
	"with nothing side by side": { mostTogether: 1 },
	"with no marks": { stationShare: 0, interchangeSize: 0 },
	"half drawn": { drawn: 0.4, trainShare: 1 },
};

/** Everything that's drawn; a train that isn't there yet has a shape without points. */
const looks = (settings: TPatternSettings) =>
	JSON.stringify(
		metroDrawn({ ...settings, box: BOX }).shapes.filter(({ points }) => points.length > 0),
		(key, value) => (["id", "groupId", "a", "b"].includes(key) ? undefined : value),
	);

describe("the settings of a Metro", () => {
	it.each(Object.entries(STATES))(
		"change it, or say why they don't, %s",
		{ timeout: 60_000 },
		(_name, own) => {
			const start = startingSettingsOf("metro");
			const all = ownSettingsOf("metro");
			const bases = METRO_STYLES.slice(0, 3).map(
				(variant): TPatternSettings => ({
					...start,
					variant,
					size: 50,
					count: 7,
					seed: 3,
					metro: MetroSchema.parse(own),
				}),
			);
			const now = bases.map(looks);
			const bad: string[] = [];

			for (const one of all) {
				const has = ownValueOf(bases[0], one.path);
				const values =
					one.type === "number"
						? [one.min / (one.by ?? 1), one.max / (one.by ?? 1)]
						: one.type === "choice"
							? one.options.map(({ value }) => value)
							: [];
				const changes = bases.some((base, i) =>
					values
						.filter((value) => value !== has)
						.some((value) => looks({ ...base, ...ownPatch(base, one.path, value) }) !== now[i]),
				);
				const why = one.whyOff?.(bases[0]) ?? null;

				if (changes === (why !== null)) {
					bad.push(`${one.path}: ${why}`);
				}
			}

			expect(all.length).toBeGreaterThan(30);
			expect(bad.join(" | ")).toBe("");
		},
	);
});

describe("how wide a Metro's lines can be set", () => {
	const field = ownSettingsOf("metro").find(({ path }) => path === "metro.lineWidth");
	const widthAt = (metro: Partial<TMetro>, lineWidth: number) =>
		looks({
			...startingSettingsOf("metro"),
			metro: MetroSchema.parse({ stationShare: 0, ...metro, lineWidth }),
		});

	it.each([2, 3, 5, 6])("ends where they stop growing, with %i side by side", (mostTogether) => {
		const settings = {
			...startingSettingsOf("metro"),
			metro: MetroSchema.parse({ mostTogether }),
		};
		const most = (field?.type === "number" && field.mostNow?.(settings)) || 100;
		expect(most).toBeLessThan(100);
		expect(widthAt({ mostTogether }, most / 100)).not.toBe(
			widthAt({ mostTogether }, most / 100 - 0.02),
		);
		expect(widthAt({ mostTogether }, most / 100 + 0.02)).toBe(widthAt({ mostTogether }, 1));
	});
});
