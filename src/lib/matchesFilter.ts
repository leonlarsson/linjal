/** Whether a text is what's searched for: every word typed (lower-cased) is somewhere in it. */
export const matchesFilter = (text: string, query: string) => {
	const lowered = text.toLowerCase();

	return query.split(/\s+/).every((word) => lowered.includes(word));
};
