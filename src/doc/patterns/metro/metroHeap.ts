/** Takes out the least first, and of two alike the one with the lower state. */
export const makeHeap = () => {
	const costs: number[] = [];
	const states: number[] = [];
	const isBefore = (a: number, b: number) =>
		costs[a] < costs[b] || (costs[a] === costs[b] && states[a] < states[b]);
	const swap = (a: number, b: number) => {
		[costs[a], costs[b]] = [costs[b], costs[a]];
		[states[a], states[b]] = [states[b], states[a]];
	};

	return {
		put: (cost: number, state: number) => {
			costs.push(cost);
			states.push(state);

			for (let i = costs.length - 1; i > 0; ) {
				const up = (i - 1) >> 1;

				if (!isBefore(i, up)) {
					break;
				}

				swap(i, up);
				i = up;
			}
		},
		take: (): { cost: number; state: number } | null => {
			if (states.length === 0) {
				return null;
			}

			swap(0, states.length - 1);
			const state = states.pop() as number;
			const cost = costs.pop() as number;

			for (let i = 0; ; ) {
				let least = i;

				for (const down of [i * 2 + 1, i * 2 + 2]) {
					if (down < costs.length && isBefore(down, least)) {
						least = down;
					}
				}

				if (least === i) {
					break;
				}

				swap(i, least);
				i = least;
			}

			return { cost, state };
		},
	};
};
