/**
 * An SVG file as shapes.
 * So what was a drawing elsewhere can be edited and animated here.
 * The file is only read, never put on the page, so nothing in it can run or load.
 */

export type TStyle = Record<string, string>;

const INHERITED = [
	"fill",
	"fill-opacity",
	"fill-rule",
	"stroke",
	"stroke-width",
	"stroke-opacity",
	"stroke-linecap",
	"stroke-linejoin",
	"stroke-dasharray",
	"stroke-dashoffset",
	"color",
	"visibility",
];

const OWN = ["opacity", "display"];

export interface IRule {
	tag: string | null;
	id: string | null;
	classes: string[];
	style: TStyle;
}

export const declarationsOf = (text: string): TStyle => {
	const style: TStyle = {};

	for (const part of text.split(";")) {
		const colon = part.indexOf(":");

		if (colon > 0) {
			style[part.slice(0, colon).trim().toLowerCase()] = part
				.slice(colon + 1)
				.replace(/!important/i, "")
				.trim();
		}
	}

	return style;
};

/** The rules of a `<style>` sheet, as far as drawings exported by other tools use them. */
export const rulesOf = (css: string): IRule[] => {
	const rules: IRule[] = [];

	for (const match of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		const style = declarationsOf(match[2]);

		for (const selector of match[1].split(",")) {
			// Of "g .a path.b", only the last part is looked at: what the rule lands on.
			const last =
				selector
					.trim()
					.split(/[\s>+~]+/)
					.pop() ?? "";
			const compound = last.match(/^([a-zA-Z][\w-]*)?((?:[#.][\w-]+)*)$/);

			if (!compound || last === "") {
				continue;
			}

			const marks = compound[2].match(/[#.][\w-]+/g) ?? [];
			rules.push({
				tag: compound[1]?.toLowerCase() ?? null,
				id: marks.find((mark) => mark.startsWith("#"))?.slice(1) ?? null,
				classes: marks.filter((mark) => mark.startsWith(".")).map((mark) => mark.slice(1)),
				style,
			});
		}
	}

	return rules;
};

export const styleOf = (element: Element, parent: TStyle, rules: IRule[]): TStyle => {
	const own: TStyle = {};

	for (const property of [...INHERITED, ...OWN]) {
		const value = element.getAttribute(property);

		if (value !== null) {
			own[property] = value.trim();
		}
	}

	const classes = (element.getAttribute("class") ?? "").split(/\s+/);

	for (const rule of rules) {
		if (
			(rule.tag === null || rule.tag === element.localName.toLowerCase()) &&
			(rule.id === null || rule.id === element.getAttribute("id")) &&
			rule.classes.every((name) => classes.includes(name))
		) {
			Object.assign(own, rule.style);
		}
	}

	Object.assign(own, declarationsOf(element.getAttribute("style") ?? ""));
	const style: TStyle = {};

	for (const property of INHERITED) {
		if (parent[property] !== undefined) {
			style[property] = parent[property];
		}
	}

	for (const [property, value] of Object.entries(own)) {
		if (value !== "inherit") {
			style[property] = value;
		}
	}

	return style;
};

export const lengthOf = (value: string | null | undefined, fallback = 0) => {
	const number = Number.parseFloat(value ?? "");

	return Number.isFinite(number) ? number : fallback;
};

/** A share written as "0.5" or "50%". */
export const shareOf = (value: string | null | undefined, fallback: number) => {
	if (value === null || value === undefined || value.trim() === "") {
		return fallback;
	}

	const number = Number.parseFloat(value);

	if (!Number.isFinite(number)) {
		return fallback;
	}

	return value.trim().endsWith("%") ? number / 100 : number;
};
