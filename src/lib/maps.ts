/** Adds a value to the list a map keeps under a key, starting the list if there's none. */
export const addTo = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
	const list = map.get(key);

	if (list) {
		list.push(value);
	} else {
		map.set(key, [value]);
	}
};

/**
 * A number kept for each pair of whole numbers (a place on a grid, two points an edge joins).
 * For where a map is asked tens of thousands of times: a pair as one key is a word to put
 * together, or a number too large for the engine to look up quickly, and each is garbage after.
 */
export const pairTable = () => {
	let size = 1024;
	// Two numbers of the pair and what's kept for it, one place after another; -1 is an empty one.
	let table = new Int32Array(size * 3).fill(-1);
	let count = 0;
	/** Where a pair is, or the empty place it would go. */
	const placeOf = (a: number, b: number) => {
		let hash = Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b);
		hash ^= hash >>> 15;
		let at = (hash & (size - 1)) * 3;

		while (table[at + 2] !== -1 && (table[at] !== a || table[at + 1] !== b)) {
			at = at + 3 === table.length ? 0 : at + 3;
		}

		return at;
	};
	const put = (a: number, b: number, value: number) => {
		const at = placeOf(a, b);

		if (table[at + 2] === -1) {
			count += 1;
		}

		table[at] = a;
		table[at + 1] = b;
		table[at + 2] = value;
	};

	return {
		/** What's kept for a pair, or -1. */
		get: (a: number, b: number) => table[placeOf(a, b) + 2],
		/** Keeps a number, 0 or more, for a pair. */
		set: (a: number, b: number, value: number) => {
			put(a, b, value);

			// Half empty, so a pair is found at once or nearly.
			if (count * 2 > size) {
				const full = table;
				size *= 2;
				table = new Int32Array(size * 3).fill(-1);
				count = 0;

				for (let at = 0; at < full.length; at += 3) {
					if (full[at + 2] !== -1) {
						put(full[at], full[at + 1], full[at + 2]);
					}
				}
			}
		},
	};
};

/**
 * Keeps what was last made, by what it was made from, so that what stands still in a picture that
 * moves is made once. Of more than `most` the one that's gone unasked longest is let go of.
 */
export const keptByKey = <T>(most: number) => {
	const kept = new Map<string, T>();

	return (key: string, make: () => T): T => {
		const known = kept.has(key) ? (kept.get(key) as T) : make();
		kept.delete(key);
		kept.set(key, known);

		if (kept.size > most) {
			kept.delete(kept.keys().next().value as string);
		}

		return known;
	};
};
