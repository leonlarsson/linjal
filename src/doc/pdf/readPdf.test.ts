import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

import { isPdf, pdfToSvg } from "./readPdf";

/** A one-page PDF around a page's content, with more objects after it (numbered from 5). */
const pdfOf = (
	content: string,
	{ compressed = false, resources = "", extra = [] as string[] } = {},
) => {
	const stream = compressed
		? deflateSync(Buffer.from(content, "latin1")).toString("latin1")
		: content;
	const objects = [
		"<< /Type /Catalog /Pages 2 0 R >>",
		"<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 200 100] >>",
		`<< /Type /Page /Parent 2 0 R /Contents 4 0 R /Resources << ${resources} >> >>`,
		`<< /Length ${stream.length}${compressed ? " /Filter /FlateDecode" : ""} >>\nstream\n${stream}\nendstream`,
		...extra,
	];
	const body = objects.map((object, i) => `${i + 1} 0 obj\n${object}\nendobj\n`).join("");

	return new Uint8Array(
		Buffer.from(
			`%PDF-1.5\n%\xe2\xe3\xcf\xd3\n${body}trailer\n<< /Root 1 0 R >>\n%%EOF\n`,
			"latin1",
		),
	);
};

const pathsOf = (svg: string) => svg.match(/<path [^>]*\/>/g) ?? [];

describe("PDF artwork", () => {
	it("knows a PDF from anything else", () => {
		expect(isPdf(pdfOf(""))).toBe(true);
		expect(isPdf(new TextEncoder().encode("<svg/>"))).toBe(false);
	});

	it("draws a filled rectangle with the page's y turned downward", async () => {
		const art = await pdfToSvg(pdfOf("1 0 0 rg 10 20 30 40 re f"));
		expect(art?.width).toBe(200);
		expect(art?.height).toBe(100);
		const [path] = pathsOf(art?.svg ?? "");
		// From y 20 to 60 up the page is from 80 to 40 down the SVG.
		expect(path).toContain('d="M10 80 L40 80 L40 40 L10 40 Z"');
		expect(path).toContain('fill="#ff0000"');
	});

	it("reads packed content, CMYK, holes and curves", async () => {
		const art = await pdfToSvg(
			pdfOf(
				"0 0 0 1 k 0 0 m 100 0 l 100 100 l h 20 20 m 50 20 l 50 50 l h f* 0 0 m 10 10 20 10 30 0 c f",
				{
					compressed: true,
				},
			),
		);
		const [ring, curve] = pathsOf(art?.svg ?? "");
		expect(ring).toContain('fill="#000000"');
		expect(ring).toContain('fill-rule="evenodd"');
		expect(curve).toContain("C10 90 20 90 30 100");
	});

	it("strokes through the transform, and puts the state back after Q", async () => {
		const art = await pdfToSvg(
			pdfOf("q 2 0 0 2 0 0 cm 0 0 1 RG 3 w 1 J [4 2] 0 d 0 0 m 10 0 l S Q 0 0 m 5 0 l S"),
		);
		const [wide, plain] = pathsOf(art?.svg ?? "");
		expect(wide).toContain('stroke="#0000ff"');
		expect(wide).toContain('stroke-width="6"');
		expect(wide).toContain('stroke-linecap="round"');
		expect(wide).toContain('stroke-dasharray="8 4"');
		expect(wide).toContain('d="M0 100 L20 100"');
		expect(plain).toContain('stroke="#000000"');
		expect(plain).toContain('stroke-width="1"');
	});

	it("draws what a page reuses, in its own place, and counts the text it leaves out", async () => {
		const form = "0 1 0 rg 0 0 10 10 re f";
		const art = await pdfToSvg(
			pdfOf("BT /F1 12 Tf (Hello) Tj ET q 1 0 0 1 50 0 cm /Fm0 Do Q", {
				resources: "/XObject << /Fm0 5 0 R >>",
				extra: [
					`<< /Type /XObject /Subtype /Form /Matrix [1 0 0 1 5 5] /Length ${form.length} >>\nstream\n${form}\nendstream`,
				],
			}),
		);
		const [square] = pathsOf(art?.svg ?? "");
		expect(square).toContain('d="M55 95 L65 95 L65 85 L55 85 Z"');
		expect(square).toContain('fill="#00ff00"');
		expect(art?.skippedCount).toBe(1);
	});

	it("reads a spot colour through its tint and fades by the graphics state", async () => {
		const art = await pdfToSvg(
			pdfOf("/CS0 cs /GS0 gs 0.5 scn 0 0 10 10 re f", {
				resources:
					"/ColorSpace << /CS0 [/Separation /Spot /DeviceRGB 5 0 R] >> /ExtGState << /GS0 << /ca 0.5 >> >>",
				extra: ["<< /FunctionType 2 /Domain [0 1] /C0 [1 1 1] /C1 [0 0 1] /N 1 >>"],
			}),
		);
		const [square] = pathsOf(art?.svg ?? "");
		expect(square).toContain('fill="#8080ff"');
		expect(square).toContain('fill-opacity="0.5"');
	});

	it("leaves out a path that only clips", async () => {
		const art = await pdfToSvg(pdfOf("0 0 200 100 re W n 0 0 10 10 re f"));
		expect(pathsOf(art?.svg ?? "")).toHaveLength(1);
	});

	it("says it can't read what isn't a PDF", async () => {
		expect(await pdfToSvg(new TextEncoder().encode("%!PS-Adobe-3.0 EPSF"))).toBeNull();
	});
});
