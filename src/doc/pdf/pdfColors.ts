import { entryOf, type IPdfFile, numberOf, resolve } from "./pdfFile";
import { bytesOf, isDict, isName, type TPdf } from "./pdfValues";

export type TRgb = [number, number, number];

export type TColorSpace =
	| { kind: "gray" | "rgb" | "cmyk" | "lab" | "pattern" }
	| { kind: "tint"; alternate: TColorSpace; tintOf: (inputs: number[]) => number[]; count: number }
	| { kind: "indexed"; base: TColorSpace; table: Uint8Array; high: number };

export const GRAY: TColorSpace = { kind: "gray" };

const cmykToRgb = ([c, m, y, k]: number[]): TRgb => [
	(1 - c) * (1 - k),
	(1 - m) * (1 - k),
	(1 - y) * (1 - k),
];

const labToRgb = ([l, a, b]: number[]): TRgb => {
	const fy = (l + 16) / 116;
	const f = (t: number) => (t > 6 / 29 ? t ** 3 : 3 * (6 / 29) ** 2 * (t - 4 / 29));
	const [x, y, z] = [0.9505 * f(fy + a / 500), f(fy), 1.089 * f(fy - b / 200)];
	const gamma = (value: number) =>
		value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;

	return [
		gamma(3.2406 * x - 1.5372 * y - 0.4986 * z),
		gamma(-0.9689 * x + 1.8758 * y + 0.0415 * z),
		gamma(0.0557 * x - 0.204 * y + 1.057 * z),
	];
};

const componentsOf = (space: TColorSpace): number => {
	switch (space.kind) {
		case "gray":
		case "indexed":
			return 1;
		case "rgb":
		case "lab":
			return 3;
		case "cmyk":
			return 4;
		case "tint":
			return space.count;
		default:
			return 0;
	}
};

export const rgbIn = (space: TColorSpace, values: number[]): TRgb => {
	switch (space.kind) {
		case "gray":
			return [values[0] ?? 0, values[0] ?? 0, values[0] ?? 0];
		case "rgb":
			return [values[0] ?? 0, values[1] ?? 0, values[2] ?? 0];
		case "cmyk":
			return cmykToRgb([values[0] ?? 0, values[1] ?? 0, values[2] ?? 0, values[3] ?? 1]);
		case "lab":
			return labToRgb([values[0] ?? 0, values[1] ?? 0, values[2] ?? 0]);
		case "tint":
			return rgbIn(space.alternate, space.tintOf(values));
		case "indexed": {
			const size = componentsOf(space.base);
			const at = Math.min(Math.max(Math.round(values[0] ?? 0), 0), space.high) * size;

			return rgbIn(
				space.base,
				[...space.table.subarray(at, at + size)].map((byte) => byte / 255),
			);
		}
		default:
			return [0.5, 0.5, 0.5];
	}
};

const tintFunctionOf = (
	file: IPdfFile,
	value: TPdf,
	outputs: number,
): ((inputs: number[]) => number[]) => {
	const fn = resolve(file, value);

	if (isDict(fn) && numberOf(entryOf(file, fn, "FunctionType"), -1) === 2) {
		const c0 = entryOf(file, fn, "C0");
		const c1 = entryOf(file, fn, "C1");
		const from = Array.isArray(c0) ? c0.map((n) => numberOf(n, 0)) : [0];
		const to = Array.isArray(c1) ? c1.map((n) => numberOf(n, 1)) : [1];
		const exponent = numberOf(entryOf(file, fn, "N"), 1);

		return ([t = 1]) => from.map((start, i) => start + t ** exponent * ((to[i] ?? 1) - start));
	}

	return ([t = 1]) =>
		outputs === 4 ? [0, 0, 0, t] : outputs === 3 ? [1 - t, 1 - t, 1 - t] : [1 - t];
};

export const colorSpaceOf = (
	file: IPdfFile,
	value: TPdf,
	resources: TPdf,
	depth = 0,
): TColorSpace => {
	const space = resolve(file, value);

	if (depth > 8) {
		return GRAY;
	}

	if (isName(space)) {
		switch (space.value) {
			case "DeviceGray":
			case "G":
			case "CalGray":
				return GRAY;
			case "DeviceRGB":
			case "RGB":
			case "CalRGB":
				return { kind: "rgb" };
			case "DeviceCMYK":
			case "CMYK":
				return { kind: "cmyk" };
			case "Pattern":
				return { kind: "pattern" };
			default: {
				const named = entryOf(file, entryOf(file, resources, "ColorSpace"), space.value);

				return named === null ? GRAY : colorSpaceOf(file, named, resources, depth + 1);
			}
		}
	}

	if (!Array.isArray(space) || !isName(space[0])) {
		return GRAY;
	}

	const family = space[0].value;

	switch (family) {
		case "ICCBased": {
			const profile = resolve(file, space[1]);
			const count = numberOf(entryOf(file, profile, "N"), 3);

			return count === 1 ? GRAY : count === 4 ? { kind: "cmyk" } : { kind: "rgb" };
		}
		case "CalRGB":
			return { kind: "rgb" };
		case "CalGray":
			return GRAY;
		case "Lab":
			return { kind: "lab" };
		case "Pattern":
			return { kind: "pattern" };
		case "Separation":
		case "DeviceN": {
			const names = resolve(file, space[1]);
			const alternate = colorSpaceOf(file, space[2], resources, depth + 1);

			return {
				kind: "tint",
				alternate,
				count: Array.isArray(names) ? names.length : 1,
				tintOf: tintFunctionOf(file, space[3], componentsOf(alternate)),
			};
		}
		case "Indexed":
		case "I": {
			const base = colorSpaceOf(file, space[1], resources, depth + 1);
			const lookup = resolve(file, space[3]);
			const table =
				lookup !== null &&
				typeof lookup === "object" &&
				!Array.isArray(lookup) &&
				lookup.kind === "string"
					? bytesOf(lookup.value)
					: new Uint8Array();

			return { kind: "indexed", base, table, high: numberOf(resolve(file, space[2]), 0) };
		}
		default:
			return GRAY;
	}
};

export const hexOf = ([r, g, b]: TRgb) =>
	`#${[r, g, b]
		.map((part) =>
			Math.round(Math.min(Math.max(part, 0), 1) * 255)
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;
