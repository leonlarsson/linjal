const TABLE = Uint32Array.from({ length: 256 }, (_, i) => {
	let value = i;

	for (let bit = 0; bit < 8; bit++) {
		value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
	}

	return value;
});

/** The sum PNG and ZIP files have their parts checked by. */
export const crc32 = (bytes: Uint8Array) => {
	let crc = 0xffffffff;

	for (const byte of bytes) {
		crc = TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
	}

	return (crc ^ 0xffffffff) >>> 0;
};
