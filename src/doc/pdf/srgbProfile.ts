/**
 * What the colors of a drawing mean, as an ICC profile: sRGB, made from its own definition so no
 * file of anyone's has to come along. A PDF carries it, so a print shop's programs know exactly
 * which red a red is before they turn it into inks.
 */

const PROFILE_NAME = "sRGB IEC61966-2.1";

/** The white everything is measured against, and what red, green and blue come to in it (D50). */
const WHITE = [0.9642, 1, 0.8249];
const PRIMARIES = {
	rXYZ: [0.43607, 0.22249, 0.01392],
	gXYZ: [0.38515, 0.71687, 0.09708],
	bXYZ: [0.14307, 0.06061, 0.7141],
};

/** How many places of the tone curve are written down. */
const CURVE_STEPS = 1024;

/** How much light a value from 0 to 1 stands for. */
const lightOf = (value: number) =>
	value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

/** A tag's bytes: its kind's four letters, four empty bytes, then what `write` puts after them. */
const tag = (kind: string, length: number, write: (view: DataView) => void) => {
	// Every tag starts on a multiple of four bytes.
	const bytes = new Uint8Array(Math.ceil((8 + length) / 4) * 4);
	putText(bytes, 0, kind);
	write(new DataView(bytes.buffer, 8));

	return bytes;
};

const putText = (bytes: Uint8Array, at: number, text: string) => {
	for (let i = 0; i < text.length; i++) {
		bytes[at + i] = text.charCodeAt(i);
	}
};

/** Numbers as a profile holds them: 16 bits before the point and 16 after. */
const putNumbers = (view: DataView, at: number, numbers: number[]) => {
	numbers.forEach((number, i) => {
		view.setInt32(at + i * 4, Math.round(number * 65536));
	});
};

export const srgbProfile = (): Uint8Array => {
	const xyz = (numbers: number[]) => tag("XYZ ", 12, (view) => putNumbers(view, 0, numbers));
	const letters = (view: DataView, at: number, text: string) =>
		putText(new Uint8Array(view.buffer), 8 + at, text);
	const curve = tag("curv", 4 + CURVE_STEPS * 2, (view) => {
		view.setUint32(0, CURVE_STEPS);

		for (let i = 0; i < CURVE_STEPS; i++) {
			view.setUint16(4 + i * 2, Math.round(lightOf(i / (CURVE_STEPS - 1)) * 65535));
		}
	});
	const tags: [string, Uint8Array][] = [
		[
			"desc",
			// The name in plain letters, then the same in two more ways, both left empty.
			tag("desc", 4 + PROFILE_NAME.length + 1 + 78, (view) => {
				view.setUint32(0, PROFILE_NAME.length + 1);
				letters(view, 4, PROFILE_NAME);
			}),
		],
		["cprt", tag("text", 14, (view) => letters(view, 0, "Public domain"))],
		["wtpt", xyz(WHITE)],
		...Object.entries(PRIMARIES).map(([name, numbers]): [string, Uint8Array] => [
			name,
			xyz(numbers),
		]),
		["rTRC", curve],
		["gTRC", curve],
		["bTRC", curve],
	];
	const different = [...new Set(tags.map(([, bytes]) => bytes))];
	const placeOf = new Map<Uint8Array, number>();
	let length = 128 + 4 + tags.length * 12;

	for (const bytes of different) {
		placeOf.set(bytes, length);
		length += bytes.length;
	}

	const profile = new Uint8Array(length);
	const view = new DataView(profile.buffer);
	view.setUint32(0, length);
	view.setUint32(8, 0x02100000);
	putText(profile, 12, "mntrRGB XYZ ");
	// The date it's from, which has to be one: the year the standard was published.
	[1999, 1, 1].forEach((part, i) => {
		view.setUint16(24 + i * 2, part);
	});
	putText(profile, 36, "acsp");
	putNumbers(view, 68, WHITE);
	view.setUint32(128, tags.length);
	tags.forEach(([name, bytes], i) => {
		const at = 132 + i * 12;
		putText(profile, at, name);
		view.setUint32(at + 4, placeOf.get(bytes) ?? 0);
		view.setUint32(at + 8, bytes.length);
	});

	for (const [bytes, at] of placeOf) {
		profile.set(bytes, at);
	}

	return profile;
};
