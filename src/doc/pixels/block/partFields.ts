/** What each part must have, and what else it may. */
export const PART_FIELDS: Readonly<Record<string, { needs: string; may: string }>> = {
	box: { needs: "size", may: "at round isFlat" },
	ball: { needs: "size", may: "at keeps" },
	tube: { needs: "size", may: "at top bulge lean isOpen" },
	bar: { needs: "from to", may: "thick thin sag" },
	shape: { needs: "points", may: "" },
	ring: { needs: "size", may: "at thick from to" },
	crown: { needs: "size", may: "at leaf fruit tips" },
	fir: { needs: "size", may: "at tiers tips" },
	twigs: { needs: "height", may: "at spread forks thick leaves" },
	fronds: { needs: "count length", may: "at spread droop thick isFeathered" },
	rock: { needs: "size", may: "at moss" },
	puff: { needs: "size", may: "at" },
	flame: { needs: "size", may: "at" },
	pixels: { needs: "rows", may: "at key isFlipped" },
	block: { needs: "block", may: "at scale isFlipped version sets" },
	slot: { needs: "setting", may: "at scale isFlipped" },
};
/** What any part can have. */
export const COMMON_FIELDS =
	"part id when of shade texture faces glows chance repeat isMirrored throwsAlone".split(" ");

/** What a part keeps when it becomes another kind of part: the fields that kind has too. */
export const keptAs = (kind: string) => {
	const { needs = "", may = "" } = PART_FIELDS[kind] ?? {};

	return [...COMMON_FIELDS, ...`${needs} ${may}`.split(" ")];
};
