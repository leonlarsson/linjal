export const pick = <T>(random: () => number, list: readonly T[]) =>
	list[Math.min(Math.floor(random() * list.length), list.length - 1)];

export const WORDS = [
	"VENT",
	"LOCK",
	"INLET",
	"OUTLET",
	"VALVE",
	"PORT",
	"CORE",
	"CHECK",
	"HOLD",
	"SEAL",
	"INTAKE",
	"COOLANT",
	"UNIT",
	"SERVICE",
	"RELEASE",
	"STERILE",
	"FRAGILE",
	"PRESSURE",
	"HATCH",
	"RESET",
];

const LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";

export const digitsOf = (random: () => number, count: number) =>
	Array.from({ length: count }, () => Math.floor(random() * 10)).join("");

/** Numbers that say something else to some, never shown as a code. */
const isLoaded = (text: string) => /88|14|18|69|666|420/.test(text.replace(/\D/g, ""));

/** What's thrown until it's a code that says nothing. */
export const plainOf = (made: () => string) => {
	for (let tries = 0; tries < 12; tries++) {
		const text = made();

		if (!isLoaded(text)) {
			return text;
		}
	}

	return "07";
};

export const codeOf = (random: () => number) => plainOf(() => anyCodeOf(random));

const anyCodeOf = (random: () => number) => {
	const letter = pick(random, LETTERS.split(""));

	return pick(random, [
		`${letter}-${digitsOf(random, 2)}`,
		`${letter}${digitsOf(random, 1)}/${digitsOf(random, 2)}`,
		`${digitsOf(random, 2)}.${digitsOf(random, 1)}`,
		`${digitsOf(random, 3)}-${letter}`,
	]);
};
