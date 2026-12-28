/** What an example is called: as its file says, or by the file's own name, "night-tide" is "Night tide". */
export const nameOfExample = (id: string, given?: string) => {
	const words = id.replace(/-/g, " ");

	return given ?? words.charAt(0).toUpperCase() + words.slice(1);
};
