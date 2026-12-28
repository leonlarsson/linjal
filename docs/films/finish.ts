import breakingWave from "../../examples/patterns/breaking-wave.json";
import glassblower from "../../examples/patterns/glassblower.json";
import map from "../../examples/patterns/here-be-serpents.json";
import bloom from "../../examples/patterns/night-bloom.json";
import rooftops from "../../examples/patterns/rooftops.json";
import soundcheck from "../../examples/patterns/soundcheck.json";
import violetHour from "../../examples/patterns/violet-hour.json";
import { easeInOut, easeOut, type IFilm } from "../../scripts/film/film";

/** Sizes the pixels go through: up until nothing can be made out, and down to where they stay. */
const PIXEL_SIZES = [8, 14, 24, 40, 64, 90, 64, 40, 24, 16, 12];

/** How much of Terminal's change goes on putting the light out, before it comes on again. */
const DARK_BY = 0.38;

/** Seven patterns, each given a finish: `pnpm film docs/films/finish.ts finish.mp4`. */
export const film: IFilm = {
	width: 1080,
	height: 1350,
	framesPerSecond: 60,
	plainSeconds: 1.4,
	finishedSeconds: 1.9,
	slideSeconds: 0.45,
	shots: [
		{
			picture: breakingWave,
			names: ["Light bars", "Ribbed glass"],
			startsAt: 1,
			speed: 1.6,
			changeSeconds: 0.9,
			finishes: (share) => [
				{
					id: "glass1",
					kind: "glass",
					size: 72,
					bend: 0.9,
					paneEnd: Math.max(easeInOut(share), 0.004),
				},
			],
		},
		{
			picture: map,
			names: ["Map", "Old poster"],
			changeSeconds: 1.1,
			finishes: (share) => {
				const worn = easeInOut(share);

				return [
					{ id: "folds1", kind: "folds", strength: 0.85 * worn, wear: 0.6 * worn },
					{ id: "wear1", kind: "wear", amount: 0.16 * worn, size: 7, patchiness: 0.8 },
					{ id: "grain1", kind: "grain", strength: 0.3 * worn },
				];
			},
		},
		{
			picture: glassblower,
			names: ["Glass lights", "Pixel art"],
			startsAt: 1,
			speed: 1.8,
			changeSeconds: 0.8,
			finishes: (share) => [
				{
					id: "pixels1",
					kind: "pixels",
					size: PIXEL_SIZES[
						Math.min(Math.floor(share * PIXEL_SIZES.length), PIXEL_SIZES.length - 1)
					],
				},
			],
		},
		{
			picture: bloom,
			names: ["Light bars", "ASCII"],
			startsAt: 1,
			speed: 1.4,
			changeSeconds: 0.9,
			finishes: (share, seconds) => [
				{
					id: "ascii1",
					kind: "ascii",
					size: 22,
					characterScale: 0.3 + 0.8 * easeInOut(share),
					backlight: 1 - 0.88 * easeInOut(share),
					shift: seconds / 2,
				},
			],
		},
		{
			// It has no motion of its own: this is the generator's Flow.
			picture: {
				...rooftops,
				motion: {
					duration: 20,
					tracks: [
						{
							property: "flowShift",
							keys: [
								{ id: "a", time: 0, value: 0, ease: "linear" },
								{ id: "b", time: 20, value: 1, ease: "linear" },
							],
						},
					],
				} as { duration: number },
			},
			names: ["Isometric city", "Window light"],
			startsAt: 1,
			speed: 1.5,
			changeSeconds: 1.1,
			finishes: (share, seconds) => {
				const come = easeOut(share);

				return [
					{
						id: "light1",
						kind: "light",
						shade: 0.62 * come,
						shadeColor: "#28306e",
						lamps: [
							{
								id: "l1",
								shape: "window",
								x: 0.18 + 0.36 * come + 0.004 * seconds,
								y: 0.36 + 0.12 * come,
								reach: 0.44,
								turn: 8,
								color: "#ffe2b0",
								strength: Math.min(share * 1.5, 1),
							},
							{ id: "l2", x: 0.6, y: 0.62, reach: 0.95, strength: 0.32 * come, color: "#ffc98a" },
						],
					},
					{ id: "grain1", kind: "grain", strength: 0.25 * come },
				];
			},
		},
		{
			picture: violetHour,
			names: ["Glass lights", "Split color"],
			startsAt: 1,
			speed: 1.6,
			changeSeconds: 0.9,
			finishes: (share, seconds) => {
				// A little past where it stays, and back.
				const parted = 1 + 2.2 * (share - 1) ** 3 + 1.2 * (share - 1) ** 2;

				return [
					{
						id: "split1",
						kind: "split",
						distance: Math.max(26 * parted, 0),
						shift: Math.max(seconds - 1.4, 0) * 0.28,
					},
				];
			},
		},
		{
			picture: soundcheck,
			names: ["Ridgelines", "Terminal"],
			startsAt: 1,
			speed: 1.8,
			changeSeconds: 0.7,
			finishes: (share) =>
				share < DARK_BY
					? [
							{
								id: "light1",
								kind: "light",
								shade: easeInOut(share / DARK_BY),
								shadeColor: "#020403",
								lamps: [],
							},
						]
					: [
							{
								id: "screen1",
								kind: "screen",
								tube: "mono",
								size: 12,
								cellWidth: 0.4,
								brightness: -1 + 1.25 * easeOut((share - DARK_BY) / (1 - DARK_BY)),
								contrast: 0.45,
							},
							{
								id: "light1",
								kind: "light",
								shade: 0.5,
								shadeColor: "#04080a",
								lamps: [{ id: "l1", x: 0.5, y: 0.46, reach: 0.95, color: "#ffffff" }],
							},
						],
		},
	],
};
