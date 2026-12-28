import { ICON_NAMES, Icon } from "../Icon";

import { Block } from "./GalleryParts";

import styles from "../KitGallery.module.css";

export const IconsBlock = () => {
	return (
		<Block title={`Icons (${ICON_NAMES.length})`}>
			<div className={styles.icons}>
				{ICON_NAMES.map((name) => (
					<div key={name} className={styles.iconCell} data-icon-name={name}>
						<Icon name={name} />

						<span className={styles.iconName}>{name}</span>
					</div>
				))}
			</div>
		</Block>
	);
};
