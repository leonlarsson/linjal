import { useNavigate } from "@tanstack/react-router";

import { Menu, MenuItem, MenuPopup, MenuTrigger } from "./kit";
import { PLAY_PAGES, type TPlayAddress } from "./playPages";

import styles from "./PlayPageName.module.css";

/** The page's name in its top bar, after the switch, and from there the way to the ones like it. */
export const PlayPageName = ({ current }: { current: TPlayAddress }) => {
	const navigate = useNavigate();
	return (
		<Menu>
			<MenuTrigger>
				<h1 className={styles.name}>
					{PLAY_PAGES.find(({ address }) => address === current)?.name}
				</h1>
			</MenuTrigger>

			<MenuPopup>
				{PLAY_PAGES.map(({ id, name, icon, line, address }) => (
					<MenuItem
						key={id}
						label={name}
						icon={address === current ? "check" : icon}
						description={line}
						onClick={() => void navigate({ to: address })}
					/>
				))}
			</MenuPopup>
		</Menu>
	);
};
