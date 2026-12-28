/**
 * Whether the system asks for less motion.
 * What someone starts still plays.
 * What would start by itself (a dialog's preview) waits for them to press Play.
 */
export const prefersCalm = () =>
	typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
