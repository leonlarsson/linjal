import { FinishesSchema, type TFinish } from "./finishSchema";

/**
 * Looks: a few finishes that go together, one click away.
 * What one gives is an ordinary list of finishes, to be changed from there.
 */
export interface IFinishLook {
	id: string;
	name: string;
	hint: string;
	finishes: TFinish[];
}

const look = (id: string, name: string, hint: string, finishes: object[]): IFinishLook => ({
	id,
	name,
	hint,
	finishes: FinishesSchema.parse(finishes),
});

export const FINISH_LOOKS: IFinishLook[] = [
	look("zine", "Zine print", "Printed a color at a time, no plate quite in its place.", [
		{ id: "misprint1", kind: "misprint", shift: 5 },
		{ id: "grain1", kind: "grain", strength: 0.36, size: 1.8, balance: 0.4 },
		{ id: "wear1", kind: "wear", amount: 0.1, size: 5, patchiness: 0.3, edges: 0 },
	]),
	look("halftone", "Halftone", "Shaded in printed dots, larger where it's darker.", [
		{ id: "misprint1", kind: "misprint", shift: 3, inks: "three" },
		{
			id: "light1",
			kind: "light",
			shade: 0.7,
			shadeColor: "#1c1230",
			texture: "dots",
			textureSize: 2.4,
			lamps: [{ id: "l1", x: 0.35, y: 0.3, reach: 0.75 }],
		},
	]),
	look("poster", "Old poster", "Folded, carried about and hung up again.", [
		{ id: "folds1", kind: "folds" },
		{ id: "wear1", kind: "wear", amount: 0.15, size: 7, patchiness: 0.8 },
		{ id: "grain1", kind: "grain", strength: 0.3 },
	]),
	look("matte", "Matte paper", "Soft light on a sheet with a fine grain.", [
		{
			id: "light1",
			kind: "light",
			shade: 0.18,
			shadeColor: "#4a3428",
			lamps: [{ id: "l1", x: 0.3, y: 0.2, reach: 0.95 }],
		},
		{ id: "grain1", kind: "grain", strength: 0.42 },
	]),
	look("window", "Window light", "Late sun through a window falls across it.", [
		{
			id: "light1",
			kind: "light",
			shade: 0.62,
			shadeColor: "#28306e",
			lamps: [
				{ id: "l1", shape: "window", x: 0.56, y: 0.48, reach: 0.44, turn: 8, color: "#ffe2b0" },
				{ id: "l2", x: 0.6, y: 0.62, reach: 0.95, strength: 0.32, color: "#ffc98a" },
			],
		},
		{ id: "grain1", kind: "grain", strength: 0.25 },
	]),
	look("night", "Night glow", "Light parts shine in the dark.", [
		{
			id: "light1",
			kind: "light",
			shade: 0.9,
			shadeColor: "#17125c",
			lamps: [{ id: "l1", x: 0.5, y: 0.45, reach: 0.8, strength: 0.42, color: "#b9c2ff" }],
		},
		{ id: "glow1", kind: "glow", strength: 0.85, reach: 70, from: 0.55 },
		{ id: "grain1", kind: "grain", strength: 0.2, size: 1.3, balance: 0.3 },
	]),
	look("stipple", "Stipple", "Shaded with specks of ink, thick in the corners.", [
		{
			id: "light1",
			kind: "light",
			shade: 0.85,
			shadeColor: "#150f24",
			texture: "specks",
			textureSize: 2.2,
			lamps: [{ id: "l1", x: 0.32, y: 0.28, reach: 0.72 }],
		},
	]),
	look("inks", "Slipped inks", "Three inks make every color, and none of them lined up.", [
		{ id: "misprint1", kind: "misprint", shift: 9, inks: "three" },
		{ id: "grain1", kind: "grain", strength: 0.2, size: 1.2 },
	]),
	look("ascii", "ASCII", "Typed in characters, each in the color of its place.", [
		{ id: "ascii1", kind: "ascii" },
	]),
	look("glass", "Ribbed glass", "Seen through the ribbed glass of a shower door.", [
		{ id: "glass1", kind: "glass" },
	]),
	look("glassWave", "Wavy glass", "Ribs that swing from side to side.", [
		{ id: "glass1", kind: "glass", size: 48, swing: 1.6, swingLength: 13 },
	]),
	look("glassRings", "Bullseye glass", "Rings of ribbed glass round a middle.", [
		{ id: "glass1", kind: "glass", glass: "rings", size: 60 },
	]),
	look("glassBlocks", "Glass blocks", "A wall of thick square blocks.", [
		{ id: "glass1", kind: "glass", glass: "blocks", size: 75, softness: 3 },
	]),
	look("glassHammered", "Hammered glass", "Uneven dimples, each a small lens.", [
		{ id: "glass1", kind: "glass", glass: "hammered", size: 72 },
	]),
	look("glassScales", "Fish scales", "Rows of scales with the light on their rims.", [
		{ id: "glass1", kind: "glass", glass: "scales", size: 96, softness: 3 },
	]),
	look("glassPrism", "Prism", "Cut in diamonds, each face looking another way.", [
		{ id: "glass1", kind: "glass", glass: "prism", size: 72, softness: 3 },
	]),
	look("glassCrackle", "Cracked glass", "Broken in pieces with bright cracks between.", [
		{ id: "glass1", kind: "glass", glass: "crackle", size: 80, softness: 3 },
	]),
	look("glassRain", "Rainy window", "Drops run down and draw the picture with them.", [
		{ id: "glass1", kind: "glass", glass: "rain", size: 80, shine: 0.6 },
	]),
	look("glassFrosted", "Frosted glass", "Soft shapes behind a rough face.", [
		{ id: "glass1", kind: "glass", glass: "frosted", softness: 6, frost: 0.15 },
	]),
	look("screen", "RGB screen", "Shown as a screen does from close by, in red, green and blue.", [
		{ id: "screen1", kind: "screen" },
		{
			id: "light1",
			kind: "light",
			shade: 0.5,
			shadeColor: "#05040c",
			lamps: [{ id: "l1", x: 0.5, y: 0.46, reach: 0.95, color: "#ffffff" }],
		},
	]),
	look("terminal", "Terminal", "Shown on a screen of one color, darker towards the corners.", [
		{
			id: "screen1",
			kind: "screen",
			tube: "mono",
			size: 12,
			cellWidth: 0.4,
			brightness: 0.25,
			contrast: 0.45,
		},
		{
			id: "light1",
			kind: "light",
			shade: 0.5,
			shadeColor: "#04080a",
			lamps: [{ id: "l1", x: 0.5, y: 0.46, reach: 0.95, color: "#ffffff" }],
		},
	]),
	look("split", "Split color", "Its red, green and blue come apart.", [
		{ id: "split1", kind: "split" },
	]),
	look("wireframe", "Wireframe", "The lines it's built of, with a point in every corner.", [
		{ id: "wireframe1", kind: "wireframe", pointSize: 6 },
	]),
	look("blueprint", "Blueprint", "White lines on blue that run on past every corner.", [
		{
			id: "wireframe1",
			kind: "wireframe",
			inks: "one",
			color: "#e6f0ff",
			paperColor: "#1b4a8f",
			lineWidth: 1.25,
			overshoot: 14,
		},
		{ id: "grain1", kind: "grain", strength: 0.25, size: 1.4 },
	]),
	look("dither", "Dither", "In fine specks of a few of its own colors.", [
		{ id: "dither1", kind: "dither" },
	]),
	look("ditherInk", "One-bit", "In one dark ink on pale paper, all the rest of it specks.", [
		{ id: "dither1", kind: "dither", palette: "inks" },
	]),
	look("pixels", "Pixel art", "In large pixels and few colors.", [
		{ id: "pixels1", kind: "pixels" },
	]),
];

/** The look a picture's finishes are, or null when they're someone's own. */
export const lookOfFinishes = (finishes: TFinish[]) => {
	const given = JSON.stringify(finishes);

	return FINISH_LOOKS.find((one) => JSON.stringify(one.finishes) === given) ?? null;
};

const COARSER = {
	grain: 5,
	misprint: 4,
	wear: 3.5,
	light: 4,
	screen: 3,
	split: 3,
	pixels: 3,
	dither: 3,
	ascii: 4,
	glass: 3,
	wireframe: 3,
};

/** Finishes for a picture as small as a button: the same ones, coarse enough to be told apart. */
export const seenSmall = (finishes: TFinish[]): TFinish[] =>
	finishes.map((finish) => {
		switch (finish.kind) {
			case "grain":
				return { ...finish, size: finish.size * COARSER.grain, strength: finish.strength * 1.2 };
			case "misprint":
				return { ...finish, shift: finish.shift * COARSER.misprint };
			case "wear":
				return { ...finish, size: finish.size * COARSER.wear };
			case "light":
				return { ...finish, textureSize: finish.textureSize * COARSER.light };
			case "screen":
				return { ...finish, size: finish.size * COARSER.screen };
			case "split":
				return { ...finish, distance: finish.distance * COARSER.split };
			case "pixels":
				return { ...finish, size: finish.size * COARSER.pixels };
			case "dither":
				return { ...finish, size: finish.size * COARSER.dither };
			case "ascii":
				return { ...finish, size: finish.size * COARSER.ascii };
			case "glass":
				return { ...finish, size: finish.size * COARSER.glass };
			case "wireframe":
				return {
					...finish,
					lineWidth: finish.lineWidth * COARSER.wireframe,
					pointSize: finish.pointSize * COARSER.wireframe,
				};
			default:
				return finish;
		}
	});
