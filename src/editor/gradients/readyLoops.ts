import { loopThrough } from "./loop";
import { type IReadyGradient, READY_GRADIENTS } from "./readyGradients";

export interface IReadyLoop extends IReadyGradient {
	/** The ready-made gradients it goes through, by their ids. */
	through: string[];
}

const LOOPS = [
	["northern-sky", "Northern sky", "green-lights golden-sky violet-sky red-sky"],
	["long-haul", "Long haul", "oyster-morning coral-fleece mango-fog window-seat evening-flight"],
	["after-dark", "After dark", "violet-thread club-night incense purple-planet"],
	["dressing-up", "Dressing up", "opera-curtain evening-dress champagne-foil swirling-skirt"],
	["day-at-sea", "Day at sea", "open-water hot-sand last-ferry violet-sky"],
	["slow-fire", "Slow fire", "lit-fuse camping-stove foundry sliver-of-sun"],
	["night-drive", "Night drive", "neon-sign searchlights red-river fiber-optic"],
	["deep-sea", "Deep sea", "rock-pool kelp-forest blue-flame glowworm"],
	["precious-metals", "Precious metals", "champagne-foil tin-foil foundry honey"],
	["light-show", "Light show", "jump-leads electric-eel fire-eater headlights"],
	["gymnastics", "Gymnastics", "curtain-call maypole kite-tail windsock"],
	["city-break", "City break", "model-village last-bus night-shift"],
	["flower-shop", "Flower shop", "pom-pom spring succulent dahlia"],
	["fairground", "Fairground", "carousel gumball custard grape-soda"],
	["four-seasons", "Four seasons", "spring dahlia hot-toffee big-wave"],
	["tea-time", "Tea time", "green-tea tea-cup fox-fur cream-soda"],
];

/** Loops to start from, each through a few of the ready-made gradients. */
export const READY_LOOPS: IReadyLoop[] = LOOPS.map(([id, name, ids]) => {
	const through = ids.split(" ");
	const ready = through.flatMap((one) => READY_GRADIENTS.filter((of) => of.id === one));

	return {
		id,
		name,
		through,
		isExtra: ready.some(({ isExtra }) => isExtra),
		gradient: loopThrough(ready.map(({ gradient }) => gradient)),
	};
});

/** Those through flowing color alone, which the start page shows. */
export const SMOOTH_LOOPS = READY_LOOPS.filter(({ isExtra }) => !isExtra);

/** The gradient or loop an address names after its `#`, as the links to them do. */
export const readyInHash = (hash: string) => {
	const wanted = hash.replace(/^#/, "");

	return [...READY_GRADIENTS, ...READY_LOOPS].find(({ id }) => id === wanted);
};
