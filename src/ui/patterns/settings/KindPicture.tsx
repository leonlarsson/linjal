import { useEffect, useRef } from "react";

import { colorsFor } from "#/doc/patterns/colors";
import { DEFAULT_PATTERN } from "#/doc/patterns/defaults";
import { patternKindOf } from "#/doc/patterns/kinds/kinds";
import type { TPatternKind } from "#/doc/patterns/kinds/kindTypes";
import type { TPattern, TPatternSettings } from "#/doc/patterns/patternSchema";
import { withOwnScaled } from "#/doc/patterns/settings/ownSettings";
import { WHOLE_PATTERN } from "#/doc/patterns/shared/crop";
import { WireThingSchema } from "#/doc/patterns/wireframe/wireframeSchema";
import { drawKindSoon } from "#/render/pictures/drawKindSoon";

import styles from "./PatternSettings.module.css";

const PICTURE = { width: 128, height: 80, scale: 2 };

/** A kind of pattern as a small picture, in the colours and coloring chosen. */
export const KindPicture = ({
	kind,
	settings,
}: {
	kind: TPatternKind;
	settings: TPatternSettings;
}) => {
	const canvas = useRef<HTMLCanvasElement>(null);
	const { colors, coloring, gradientShape, hasLines, lineColor, lineStyle, angle } = settings;
	useEffect(() => {
		const shown = canvas.current;

		if (!shown) {
			return;
		}

		return drawKindSoon(shown, {
			options: kindPictureOptions(kind, settings),
			scale: PICTURE.scale,
		});
	}, [kind, colors, coloring, gradientShape, hasLines, lineColor, lineStyle, angle]);

	return <canvas ref={canvas} className={styles.picture} />;
};

const OWN_IN_PICTURE = 0.35;

/** The place of a kind whose picture can't be made with these settings: the page goes on without it. */
export const EmptyPicture = () => <span className={styles.picture} />;

const kindPictureOptions = (kind: TPatternKind, settings: TPatternSettings): TPattern => {
	const { hasLines } = settings;
	const { picture, startsWith } = patternKindOf(kind);

	return {
		...withOwnScaled(
			{
				...settings,
				kind,
				colors: colorsFor(kind, settings.colors),
				// Its glow as it's set, since light can't shine on paper.
				heat: { ...DEFAULT_PATTERN.heat, glowStrength: settings.heat.glowStrength },
				dither: DEFAULT_PATTERN.dither,
				nuIndustrial: DEFAULT_PATTERN.nuIndustrial,
				truchet: DEFAULT_PATTERN.truchet,
				sashiko: DEFAULT_PATTERN.sashiko,
				ridgelines: DEFAULT_PATTERN.ridgelines,
				city: DEFAULT_PATTERN.city,
				weave: DEFAULT_PATTERN.weave,
				oneLine: DEFAULT_PATTERN.oneLine,
				opArt: DEFAULT_PATTERN.opArt,
				pixelLand: DEFAULT_PATTERN.pixelLand,
				guilloche: DEFAULT_PATTERN.guilloche,
				botanical: DEFAULT_PATTERN.botanical,
				engraving: picture.engraving ?? DEFAULT_PATTERN.engraving,
				spectrogram: picture.spectrogram ?? DEFAULT_PATTERN.spectrogram,
				scanlines: picture.scanlines ?? DEFAULT_PATTERN.scanlines,
				growth: DEFAULT_PATTERN.growth,
				split: DEFAULT_PATTERN.split,
				lightBars: DEFAULT_PATTERN.lightBars,
				glassLights: DEFAULT_PATTERN.glassLights,
				ascii: DEFAULT_PATTERN.ascii,
				coral: DEFAULT_PATTERN.coral,
				flux: picture.flux ?? DEFAULT_PATTERN.flux,
				carved: DEFAULT_PATTERN.carved,
				blackHole: DEFAULT_PATTERN.blackHole,
				folded: DEFAULT_PATTERN.folded,
				midCentury: DEFAULT_PATTERN.midCentury,
				wireframe: {
					...DEFAULT_PATTERN.wireframe,
					wear: 0,
					fade: 0.35,
					lineWidth: 2.6,
					dealsThings: false,
					things: [
						WireThingSchema.parse({
							id: "t1",
							shape: "globe",
							size: 0.84,
							tilt: 24,
							lineCount: 16,
						}),
						WireThingSchema.parse({
							id: "t2",
							shape: "disc",
							size: 1.56,
							tilt: 24,
							roll: -14,
							form: 0.66,
							lineCount: 14,
						}),
					],
				},
				marbling: DEFAULT_PATTERN.marbling,
				map: DEFAULT_PATTERN.map,
				metro: DEFAULT_PATTERN.metro,
				circuitBoard: DEFAULT_PATTERN.circuitBoard,
				turing: DEFAULT_PATTERN.turing,
				petals: DEFAULT_PATTERN.petals,
				figures: {
					...DEFAULT_PATTERN.figures,
					captions: 0,
					word: "none",
					gap: 0,
					density: 0.3,
					weight: 2.2,
				},
				readouts: {
					...DEFAULT_PATTERN.readouts,
					captions: 0,
					gap: 0.06,
					lineWeight: 2.2,
					detail: 0.2,
				},
			},
			OWN_IN_PICTURE,
		),
		size: picture.size,
		stray: 0.5,
		height: 0.5,
		count: picture.count ?? 4,
		variant: "",
		markShape: "mixed",
		center: [0.5, 0.5],
		twist: 0,
		cellGap: picture.cellGap ?? 0,
		shadeStrength: 1,
		// A picture shows the kind itself, whole, not the frame round it, and not as a tile.
		repeats: false,
		crop: WHOLE_PATTERN,
		finishes: [],
		margin: 0,
		marginPaint: null,
		borders: [],
		hasLines: patternKindOf(kind).family === "mesh" && hasLines,
		seed: picture.seed ?? 3,
		// The picture is a quarter of an artboard's size: its lines are kept thin.
		lineWidth: picture.lineWidth ?? Math.min(settings.lineWidth, 1),
		angle: startsWith?.angle ?? settings.angle,
		lineStyle: startsWith?.lineStyle ?? settings.lineStyle,
		box: { minX: 0, minY: 0, maxX: PICTURE.width, maxY: PICTURE.height },
	};
};
