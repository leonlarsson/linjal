import type { IBlockImage } from "#/doc/pixels/blockKit";

/**
 * A built block's image as bytes and back, exactly as it was, so a picture drawn from a kept one has the
 * same pixels: the length of its head, its head as JSON, then its lists one after the other.
 */

const LISTS = ["of", "shade", "nx", "ny", "glows", "darkens", "lit"] as const;
const KINDS = { Int8Array, Int16Array, Uint8Array, Float32Array };

type TKind = keyof typeof KINDS;
interface IHead {
	about: Pick<IBlockImage, "width" | "height" | "footX" | "footY" | "lamps">;
	lists: { name: (typeof LISTS)[number]; kind: TKind; length: number }[];
}

/** Lists begin at a whole number of these, which the widest of their numbers needs. */
const STEP = 4;
const stepped = (size: number) => Math.ceil(size / STEP) * STEP;

export const bytesOfBuilt = (image: IBlockImage): Uint8Array<ArrayBuffer> => {
	const { width, height, footX, footY, lamps } = image;
	const lists = LISTS.flatMap((name) => {
		const list = image[name];

		return list ? [{ name, list }] : [];
	});
	const head: IHead = {
		about: { width, height, footX, footY, lamps },
		lists: lists.map(({ name, list }) => ({
			name,
			kind: list.constructor.name as TKind,
			length: list.length,
		})),
	};
	const words = new TextEncoder().encode(JSON.stringify(head));
	const start = stepped(STEP + words.length);
	const bytes = new Uint8Array(
		lists.reduce((size, { list }) => size + stepped(list.byteLength), start),
	);
	new DataView(bytes.buffer).setUint32(0, words.length);
	bytes.set(words, STEP);
	let at = start;

	for (const { list } of lists) {
		bytes.set(new Uint8Array(list.buffer, list.byteOffset, list.byteLength), at);
		at += stepped(list.byteLength);
	}

	return bytes;
};

export const builtOfBytes = (buffer: ArrayBuffer): IBlockImage => {
	const size = new DataView(buffer).getUint32(0);
	const { about, lists } = JSON.parse(
		new TextDecoder().decode(new Uint8Array(buffer, STEP, size)),
	) as IHead;
	let at = stepped(STEP + size);
	const read = lists.map(({ name, kind, length }) => {
		const list = new KINDS[kind](buffer, at, length);
		at += stepped(list.byteLength);

		return [name, list];
	});

	return { ...about, ...Object.fromEntries(read) };
};
