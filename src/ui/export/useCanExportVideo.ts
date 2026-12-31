import { useEffect, useState } from "react";

import { askForVideo, canExportVideo } from "#/render/exports/formats";

/** Whether this browser can make video: taken for granted until it has answered. */
export const useCanExportVideo = () => {
	const [canExport, setCanExport] = useState(canExportVideo);
	useEffect(() => {
		void askForVideo().then(setCanExport);
	}, []);

	return canExport;
};
