/** Keeps the screen from going dark, in a browser that can, and hands back what lets it again. */
export const keepScreenOn = () => {
	let isWanted = true;
	let lock: WakeLockSentinel | null = null;
	const ask = async () => {
		if (!isWanted || document.hidden || (lock && !lock.released)) {
			return;
		}

		// An older browser has none, and one that's low on power may say no.
		const got = await navigator.wakeLock?.request("screen").catch(() => null);

		if (isWanted) {
			lock = got ?? null;
		} else {
			void got?.release();
		}
	};
	// A page that's out of sight loses it, and has to ask again.
	document.addEventListener("visibilitychange", ask);
	void ask();

	return () => {
		isWanted = false;
		document.removeEventListener("visibilitychange", ask);
		void lock?.release();
	};
};
