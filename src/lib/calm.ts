/**
 * Whether the system asks for less motion. What someone starts still plays; what would start by
 * itself (a dialog's preview) waits for them to press Play. A component that has to follow
 * the setting as it changes asks `useMediaQuery()` instead.
 */
export const prefersCalm = () =>
	typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
