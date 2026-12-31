/** A length of time as a player shows it: 3:07. */
export const clockTime = (seconds: number) => {
	const whole = Math.floor(seconds);

	return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};
