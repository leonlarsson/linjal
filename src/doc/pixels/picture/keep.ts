/**
 * What was worked out lately for things that are never changed, the most recent `most` pixels of it.
 * Every step of undo keeps its own picture as text, and unpacked they'd fill the memory.
 */
export const keepLately = <K, V>(most: number) => {
	const kept = new Map<K, { value: V; size: number }>();
	let held = 0;

	return {
		get: (key: K) => {
			const one = kept.get(key);

			if (one) {
				kept.delete(key);
				kept.set(key, one);
			}

			return one?.value;
		},
		set: (key: K, value: V, size: number) => {
			held += size - (kept.get(key)?.size ?? 0);
			kept.delete(key);
			kept.set(key, { value, size });

			for (const [oldest, one] of kept) {
				if (held <= most || oldest === key) {
					break;
				}

				kept.delete(oldest);
				held -= one.size;
			}
		},
		clear: () => {
			kept.clear();
			held = 0;
		},
	};
};
