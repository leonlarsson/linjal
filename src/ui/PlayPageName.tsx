import { useNavigate } from "@tanstack/react-router";

import { Menu, MenuItem, MenuPopup, MenuTrigger } from "./kit";
import { GENERATOR_PAGE, PLAY_PAGES, type TPlayAddress } from "./playPages";

import styles from "./PlayPageName.module.css";

const PAGES = [GENERATOR_PAGE, ...PLAY_PAGES];

interface IPlayPageNameProps {
	current: TPlayAddress | typeof GENERATOR_PAGE.address;
	/** Goes to one of the pages to play on, for the generator, which hands it the pattern in hand. */
	onPlay?: (address: TPlayAddress) => void;
}

/**
 * The page's name in its top bar, after the switch, and from there the way to the ones like it: the
 * generator and the pages to play with patterns on.
 */
export const PlayPageName = ({ current, onPlay }: IPlayPageNameProps) => {
	const navigate = useNavigate();
	const goTo = (address: IPlayPageNameProps["current"]) => {
		if (address === current) {
			return;
		}
		if (onPlay && address !== GENERATOR_PAGE.address) {
			onPlay(address);
		} else {
			void navigate({ to: address });
		}
	};
	return (
		<Menu>
			<MenuTrigger>
				<h1 className={styles.name}>{PAGES.find(({ address }) => address === current)?.name}</h1>
			</MenuTrigger>

			<MenuPopup>
				{PAGES.map(({ id, name, icon, line, address }) => (
					<MenuItem
						key={id}
						label={name}
						icon={address === current ? "check" : icon}
						description={line}
						onClick={() => goTo(address)}
					/>
				))}
			</MenuPopup>
		</Menu>
	);
};
