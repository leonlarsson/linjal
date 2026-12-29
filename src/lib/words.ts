/** "red, green and blue". */
export const listed = (names: string[]) =>
	names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

export const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "a globe", "an orb". */
export const withArticle = (name: string) => `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;

/** A share as a whole number of percent. */
export const percentOf = (share: number) => Math.round(share * 100);

/** A share as it's written: "50%". */
export const inPercent = (share: number) => `${percentOf(share)}%`;

/** Text as XML and SVG write it. */
export const escapeText = (text: string) =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
