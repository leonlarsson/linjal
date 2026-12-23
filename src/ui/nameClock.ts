/**
 * Where a word's picture is in its loop, kept outside React: it moves sixty times a second, and
 * only the picture and the play bar follow it.
 */
export const createNameClock = () => {
	let time = 0;
	const listeners = new Set<() => void>();
	return {
		time: () => time,
		set: (next: number) => {
			if (next !== time) {
				time = next;
				for (const listener of listeners) {
					listener();
				}
			}
		},
		onChange: (listener: () => void) => {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
	};
};

export type TNameClock = ReturnType<typeof createNameClock>;
