import { loopThrough } from "./loop";
import { type IReadyGradient, READY_GRADIENTS } from "./readyGradients";

interface IReadyLoop extends IReadyGradient {
	/** The ready-made gradients it goes through, by their ids. */
	through: string[];
}

const LOOPS = [
	["gymnastics", "Gymnastics", "curtain-call maypole kite-tail garden-hose"],
	["light-show", "Light show", "fun-fair electric-eel fire-eater gentian"],
	["day-at-sea", "Day at sea", "open-water hot-sand last-ferry violet-sky"],
	["flower-shop", "Flower shop", "pom-pom pinwheel succulent dahlia"],
	["night-drive", "Night drive", "neon-sign searchlights hot-wire fiber-optic"],
	["after-dark", "After dark", "squid blue-jay tree-frog hellebore"],
	["fairground", "Fairground", "carousel circus-tent gumball jester"],
	["deep-sea", "Deep sea", "rock-pool kelp-forest spiral-stairs glowworm"],
	["dressing-up", "Dressing up", "opera-curtain feather-boa champagne-foil swirling-skirt"],
	["northern-sky", "Northern sky", "green-lights golden-sky violet-sky night-wind"],
	["four-seasons", "Four seasons", "spring dahlia hot-toffee ice-river"],
	["city-break", "City break", "model-village canyon-road night-train picnic"],
	["slow-fire", "Slow fire", "lit-fuse camping-stove foundry sliver-of-sun"],
	["sweet-shop", "Sweet shop", "pavlova barley-sugar gumball candy-wrapper"],
	["tea-time", "Tea time", "green-tea tea-cup mocha cream-soda"],
];

/** Loops to start from, each through a few of the ready-made gradients. */
export const READY_LOOPS: IReadyLoop[] = LOOPS.map(([id, name, ids]) => {
	const through = ids.split(" ");
	const gradients = through.flatMap((one) =>
		READY_GRADIENTS.filter((ready) => ready.id === one).map(({ gradient }) => gradient),
	);

	return { id, name, through, gradient: loopThrough(gradients) };
});

/** The gradient or loop an address names after its `#`, as the links to them do. */
export const readyInHash = (hash: string) => {
	const wanted = hash.replace(/^#/, "");

	return [...READY_GRADIENTS, ...READY_LOOPS].find(({ id }) => id === wanted);
};
