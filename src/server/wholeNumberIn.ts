/** A whole number asked for in an address, from 1 to the most there can be; null where it's something else. */
export const wholeNumberIn = (
	params: URLSearchParams,
	name: string,
	usual: number,
	most: number,
): number | null => {
	const given = params.get(name);
	const number = given === null ? usual : Number(given);

	return given !== "" && Number.isInteger(number) && number >= 1 && number <= most ? number : null;
};
