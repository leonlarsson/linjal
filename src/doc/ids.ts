/** The letters an id is made of: 64 that are safe in an address. */
const LETTERS = "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict";

/** Random bytes drawn many at a time: asking for 8 at a time costs more than the ids themselves. */
const pool = { bytes: new Uint8Array(0), at: 0 };

/** A short id for a point, an edge, a shape, a keyframe: unique within a document. */
export const newId = () => {
	if (pool.at + 8 > pool.bytes.length) {
		pool.bytes = crypto.getRandomValues(new Uint8Array(8192));
		pool.at = 0;
	}

	let id = "";

	for (let i = 0; i < 8; i++) {
		id += LETTERS[pool.bytes[pool.at++] & 63];
	}

	return id;
};
