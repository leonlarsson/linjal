import type { IDrawGroup } from "#/doc/display/drawList";
import { type IPixelPicture, pictureNumber } from "#/doc/pixels/draw";

/** Hashes a value's numbers and words into `state` (two 32-bit FNV-1a hashes run apart). */
const numberBits = new Float64Array(1);

const numberWords = new Uint32Array(numberBits.buffer);

const glassNumbers = new WeakMap<object, number>();

/** The same for two panes that are alike. */
const numberOfGlass = (glass: object) => {
	let known = glassNumbers.get(glass);

	if (known === undefined) {
		const own = new Uint32Array([2166136261, 3335557567]);
		hashInto(own, Object.values(glass));
		known = own[0];
		glassNumbers.set(glass, known);
	}

	return known;
};

const hashInto = (state: Uint32Array, value: unknown) => {
	const mix = (word: number) => {
		state[0] = Math.imul(state[0] ^ word, 16777619);
		state[1] = Math.imul(state[1] ^ word, 2246822519) ^ (state[1] >>> 15);
	};

	if (typeof value === "number") {
		numberBits[0] = value;
		mix(numberWords[0]);
		mix(numberWords[1]);
	} else if (typeof value === "string") {
		mix(value.length + 0x9e37);

		for (let at = 0; at < value.length; at++) {
			mix(value.charCodeAt(at));
		}
	} else if (value instanceof Float64Array) {
		mix(value.length + 0x3c6e);

		for (const word of new Uint32Array(value.buffer, value.byteOffset, value.length * 2)) {
			mix(word);
		}
	} else if (value instanceof Float32Array) {
		mix(value.length + 0x7a4b);

		for (const word of new Uint32Array(value.buffer, value.byteOffset, value.length)) {
			mix(word);
		}
	} else if (Array.isArray(value)) {
		mix(value.length + 0x51ed);

		for (const one of value) {
			hashInto(state, one);
		}
	} else if (value && typeof value === "object") {
		if ("edges" in value && "bends" in value) {
			// Glass may have hundreds of ribs, and every shape behind it says so.
			mix(numberOfGlass(value));

			return;
		}

		if ("table" in value && "at" in value) {
			// A pixel picture: never the same number once it's another.
			mix(pictureNumber(value as IPixelPicture) + 0x2b91);

			return;
		}

		for (const [key, one] of Object.entries(value)) {
			if (one !== undefined) {
				hashInto(state, key);
				hashInto(state, one);
			}
		}
	} else {
		mix(value === true ? 1 : value === false ? 2 : 3);
	}
};

/** By group, what it draws onto its pieces: the same for two groups that make the same pieces. */
const looks = new WeakMap<IDrawGroup, string>();

export const lookOf = (group: IDrawGroup) => {
	const known = looks.get(group);

	if (known) {
		return known;
	}

	const state = new Uint32Array([2166136261, 3335557567]);
	hashInto(state, group.items);
	hashInto(state, group.glow ? [group.glow.color, group.glow.radius] : null);
	const look = `${state[0].toString(36)}.${state[1].toString(36)}.${group.items.length}`;
	looks.set(group, look);

	return look;
};

const wholeLooks = new WeakMap<IDrawGroup, string>();

/** All there is to a group, as `lookOf()`: how it's put on the canvas too. The same for two drawn alike. */
export const wholeLookOf = (group: IDrawGroup) => {
	let look = wholeLooks.get(group);

	if (!look) {
		const state = new Uint32Array([2166136261, 3335557567]);
		const { opacity, blend, glow, clips, layers } = group;
		hashInto(state, [opacity, blend, glow, clips ?? null, layers ?? null]);
		look = `${lookOf(group)}.${state[0].toString(36)}.${state[1].toString(36)}`;
		wholeLooks.set(group, look);
	}

	return look;
};
