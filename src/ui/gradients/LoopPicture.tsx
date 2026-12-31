import { pictureOfReady } from "./readyPicture";

import styles from "./LoopPicture.module.css";

/** A loop as a slice of each gradient it goes through, side by side. */
export const LoopPicture = ({ through }: { through: string[] }) => (
	<span className={styles.slices}>
		{through.map((id) => (
			<img
				key={id}
				className={styles.slice}
				src={pictureOfReady(id)}
				width={640}
				height={400}
				alt=""
				loading="lazy"
				decoding="async"
				draggable={false}
			/>
		))}
	</span>
);
