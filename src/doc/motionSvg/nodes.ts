/** Pieces of an SVG as they're put together, so what several have in common is said once round them. */
export interface INode {
	tag: string;
	attributes: Map<string, string>;
	/** What moves it, written out: they come first inside it. */
	motions: string[];
	inside: INode[];
}

export const node = (
	tag: string,
	attributes: Iterable<[string, string]> = [],
	inside: INode[] = [],
	motions: string[] = [],
): INode => ({ tag, attributes: new Map(attributes), motions, inside });

/** What a thing takes from what it's in, unless it says otherwise itself. */
const HANDED_DOWN = new Set([
	"fill",
	"fill-opacity",
	"fill-rule",
	"stroke",
	"stroke-width",
	"stroke-linecap",
	"stroke-linejoin",
	"stroke-miterlimit",
	"stroke-dasharray",
	"stroke-dashoffset",
	"stroke-opacity",
	"color",
]);

const inCommon = (one: Map<string, string>, other: Map<string, string>) =>
	new Map([...one].filter(([name, value]) => other.get(name) === value));

const handedDown = ({ attributes }: INode) =>
	new Map([...attributes].filter(([name]) => HANDED_DOWN.has(name)));

/** Neighbors that say the same of themselves, in a group that says it for them. */
export const saidOnce = (nodes: INode[]): INode[] => {
	const out: INode[] = [];

	for (let at = 0; at < nodes.length; ) {
		let shared = handedDown(nodes[at]);
		let end = at + 1;

		while (end < nodes.length && shared.size > 0) {
			const next = inCommon(shared, nodes[end].attributes);

			// One more that shares less would take what's shared from those before it.
			if (next.size === 0 || (end - at > 1 && next.size < shared.size)) {
				break;
			}

			shared = next;
			end++;
		}

		const run = nodes.slice(at, end);
		const saved =
			(run.length - 1) *
			[...shared].reduce((sum, [name, value]) => sum + name.length + value.length + 4, 0);

		if (run.length < 2 || saved < 12) {
			out.push(nodes[at]);
			at++;
			continue;
		}

		const inside = run.map((one) => ({
			...one,
			attributes: new Map([...one.attributes].filter(([name]) => !shared.has(name))),
		}));
		out.push(node("g", shared, saidOnce(inside)));
		at = end;
	}

	return out;
};

const attributesText = (attributes: Map<string, string>) =>
	[...attributes].map(([name, value]) => ` ${name}="${value}"`).join("");

export const nodeText = ({ tag, attributes, motions, inside }: INode): string => {
	const within = motions.join("") + inside.map(nodeText).join("");

	return within
		? `<${tag}${attributesText(attributes)}>${within}</${tag}>`
		: `<${tag}${attributesText(attributes)}/>`;
};

const everyNode = (nodes: INode[], visit: (one: INode) => void) => {
	for (const one of nodes) {
		visit(one);
		everyNode(one.inside, visit);
	}
};

/** The definitions a thing refers to, by their ids: what it's painted, cut or filtered with, or shows. */
const referredBy = ({ attributes }: INode) =>
	[...attributes].flatMap(([name, value]) => {
		const id = name === "href" ? value.slice(1) : /^url\(#(.+)\)$/.exec(value)?.[1];

		return id ? [id] : [];
	});

/** Whether something in it moves, or in a definition it refers to. */
export const isMoving = (one: INode, moving: ReadonlySet<string>): boolean =>
	one.motions.length > 0 ||
	referredBy(one).some((id) => moving.has(id)) ||
	one.inside.some((within) => isMoving(within, moving));

/** The ids of the definitions with something moving in them, each after those it refers to. */
export const movingOnes = (definitions: INode[]) => {
	const moving = new Set<string>();

	for (const one of definitions) {
		if (isMoving(one, moving)) {
			moving.add(one.attributes.get("id") ?? "");
		}
	}

	return moving;
};

/**
 * Has all of a filter painted again wherever something in it moves, or the filter itself does.
 * Safari paints only where the thing itself is, not how far its glow reaches: bits of the glow
 * would stay behind it, and be cut off where it's gone to. What's filtered moves along with it, by
 * less than anyone can see, and is painted whole. Where nothing moves it's left alone, and costs
 * nothing to keep.
 */
export const filteredWhole = (nodes: INode[], timing: string, moving: ReadonlySet<string>) => {
	for (const one of nodes) {
		if (!one.attributes.has("filter")) {
			filteredWhole(one.inside, timing, moving);
		} else if (isMoving({ ...one, motions: [] }, moving)) {
			const isMovedToo =
				one.attributes.has("transform") ||
				one.motions.some((motion) => motion.startsWith("<animateTransform"));
			one.motions.push(
				`<animateTransform attributeName="transform" type="translate" values="0;.001"${isMovedToo ? ' additive="sum"' : ""}${timing}/>`,
			);
		}
	}
};

const DATA_MOTION = '<animate attributeName="d"';

/**
 * Paths that are the same, however they're painted and wherever they are, written once and used
 * by each. Gives back those paths, to be put where they can be used from.
 */
export const drawnOnce = (nodes: INode[], nextId: () => string): INode[] => {
	const users = new Map<string, INode[]>();
	everyNode(nodes, (one) => {
		const data = one.attributes.get("d");

		if (one.tag === "path" && data !== undefined) {
			const motion = one.motions.find((text) => text.startsWith(DATA_MOTION)) ?? "";
			const key = data + motion;
			const same = users.get(key);

			if (same) {
				same.push(one);
			} else {
				users.set(key, [one]);
			}
		}
	});
	const paths: INode[] = [];

	for (const [key, same] of users) {
		// What it takes to name it and use it: about this many letters each.
		if ((same.length - 1) * (key.length + 6) < 24 + same.length * 16) {
			continue;
		}

		const id = nextId();
		const data = same[0].attributes.get("d") ?? "";
		const isData = (text: string) => text.startsWith(DATA_MOTION);
		paths.push(
			node(
				"path",
				[
					["id", id],
					["d", data],
				],
				[],
				same[0].motions.filter(isData),
			),
		);

		for (const one of same) {
			one.tag = "use";
			one.attributes.delete("d");
			one.attributes = new Map([["href", `#${id}`], ...one.attributes]);
			one.motions = one.motions.filter((text) => !isData(text));
		}
	}

	return paths;
};
