import { clearHandles } from "./fileHandles";
import { clearStored } from "./library";
import { PREFIX, saving } from "./saving";

/**
 * Deletes everything the app keeps in this browser.
 * Files on disk aren't touched.
 * Says whether it all went.
 */
export const deleteEverything = async () => {
	saving.isOff = true;

	if (saving.timer) {
		clearTimeout(saving.timer);
		saving.timer = null;
	}

	try {
		await Promise.all([clearStored(), clearHandles()]);

		for (const storage of [localStorage, sessionStorage]) {
			const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));

			for (const key of keys) {
				if (key?.startsWith(`${PREFIX}:`)) {
					storage.removeItem(key);
				}
			}
		}

		return true;
	} catch {
		saving.isOff = false;

		return false;
	}
};
