import { readFileSync } from "node:fs";
import { type Font, parse } from "opentype.js";
import { describe, expect, it } from "vitest";

import { filledShapeFromPathData } from "#/doc/svgPath";
import { paintOfSurface, topologyOf } from "#/doc/topology";

import { fontFilesFor, joinFonts } from "./fonts";
import { layoutText } from "./textLayout";

/** A font's file as it's packaged, by the end of its name. */
const fileOf = (name: string): Font => {
	const data = readFileSync(`node_modules/@fontsource/${name}-normal.woff`);
	return parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
};

const set = { size: 100, letterSpacing: 0, lineHeight: 1 };

describe("fontFilesFor", () => {
	it("needs the first file alone for plain Latin", () => {
		expect(fontFilesFor("inter", "Åsa, José & Zoë")).toHaveLength(1);
	});

	it("adds the file each other alphabet is in, once", () => {
		const names = (id: "inter" | "anton", text: string) =>
			fontFilesFor(id, text).map((url) => url.replace(/^.*(inter|anton)-|-\d+-normal.*$/g, ""));
		expect(names("inter", "Łukasz i Żaneta")).toEqual(["latin", "latin-ext"]);
		expect(names("inter", "Ольга Ελένη")).toEqual(["latin", "cyrillic", "greek"]);
		expect(names("anton", "Nguyễn")).toEqual(["latin", "vietnamese"]);
	});

	it("asks for no file a font doesn't have", () => {
		expect(fontFilesFor("anton", "Ольга")).toHaveLength(1);
		expect(fontFilesFor("inter", "美咲 ليلى 🎉")).toHaveLength(1);
	});
});

describe("joinFonts", () => {
	const latin = fileOf("anton/files/anton-latin-400");
	const extended = fileOf("anton/files/anton-latin-ext-400");

	it("takes each letter from the file that has it", () => {
		expect(layoutText(latin, { ...set, text: "ŁUKASZ" }).missing).toEqual(["Ł"]);
		const layout = layoutText(joinFonts([latin, extended]), { ...set, text: "ŁUKASZ" });
		expect(layout.missing).toEqual([]);
		expect(layout.letters.map((letter) => letter.character).join("")).toBe("ŁUKASZ");
	});

	it("sets what the first file has as it sets it alone", () => {
		const joined = joinFonts([latin, extended]);
		expect(layoutText(joined, { ...set, text: "AVATAR" })).toEqual(
			layoutText(latin, { ...set, text: "AVATAR" }),
		);
	});

	it("keeps the whole of a letter whose accent lies across it", () => {
		const [letter] = layoutText(joinFonts([latin, extended]), { ...set, text: "Ş" }).letters;
		const shape = filledShapeFromPathData(letter.d, "", { kind: "solid", color: "#000000" });
		const surfaces = shape ? topologyOf(shape).surfaces : [];
		const filled = surfaces.filter((surface) => shape && paintOfSurface(shape, surface.key));
		// The S and its cedilla are one: apart, only the cedilla would be left.
		expect(filled).toHaveLength(1);
		expect(letter.d.match(/M/g)).toHaveLength(1);
	});

	it("keeps every side of a letter, the one that closes it too", () => {
		// An L has six sides. One left out would show as a gap in a stroke round it.
		const [letter] = layoutText(latin, { ...set, text: "L" }).letters;
		const shape = filledShapeFromPathData(letter.d, "", { kind: "solid", color: "#000000" });
		expect(shape?.points).toHaveLength(6);
		expect(shape?.edges).toHaveLength(6);
	});
});
