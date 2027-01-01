import { SPEEDS } from "#/doc/animation/speed";

import { Menu, MenuPopup, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "../kit";

import styles from "./SpeedMenu.module.css";

interface ISpeedMenuProps {
	speed: number;
	onChange: (speed: number) => void;
	side?: "top" | "bottom";
}

/** How fast it plays, beside Play: the same for everything that moves. */
export const SpeedMenu = ({ speed, onChange, side = "top" }: ISpeedMenuProps) => (
	<Menu>
		<MenuTrigger label={`Speed, ${speed}×`} tooltip="Speed" chevron={false}>
			<span className={styles.speed}>{speed}×</span>
		</MenuTrigger>

		<MenuPopup side={side}>
			<MenuRadioGroup value={`${speed}`} onValueChange={(picked) => onChange(Number(picked))}>
				{SPEEDS.map((one) => (
					<MenuRadioItem key={one} value={`${one}`} label={`${one}×`} />
				))}
			</MenuRadioGroup>
		</MenuPopup>
	</Menu>
);
