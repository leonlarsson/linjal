import type { TWarp } from "#/doc/patterns/opArt/opArt";
import { warpNameOf } from "#/doc/patterns/opArt/opArtLook";
import { TUNNEL_SETTINGS, WARP_SETTINGS } from "#/doc/patterns/opArt/opArtSettings";
import { markColorsOf, rampOf } from "#/doc/patterns/shared/parts";

import { PlacedRows } from "../Placing";
import { inPercent } from "../sharedWords";

import type { IOrbsProps } from "./RidgelineLists";

import styles from "../PatternSettings.module.css";

/** What each kind of warp does to straight lines, small. */
const WARP_LINES = {
	Bulge: "M0 2H28M0 6C8 6 9 4 14 4S20 6 28 6M0 10C8 10 9 12 14 12S20 10 28 10M0 14H28",
	Pinch:
		"M0 2C9 2 9 6 14 6S19 2 28 2M0 6C9 6 9 7.4 14 7.4S19 6 28 6M0 10C9 10 9 8.6 14 8.6S19 10 28 10M0 14C9 14 9 10 14 10S19 14 28 14",
	Twirl:
		"M2 13C10 15 9 1 14 8S18 1 26 3M2 8C8 10 9 5 14 8S20 6 26 8M2 3C10 1 10 15 14 8S18 15 26 13",
	Roll: "M3 1V15M5 1V15M9 1V15M14 1V15M19 1V15M23 1V15M25 1V15",
	Fold: "M2 1V15M8 1V15M12 1V15M14 1V15M16 1V15M20 1V15M26 1V15",
	Wave: "M0 5C4 1 6 1 9.3 5S15 9 18.6 5S25 1 28 5M0 11C4 7 6 7 9.3 11S15 15 18.6 11S25 7 28 11",
} satisfies Record<ReturnType<typeof warpNameOf>, string>;

const WarpSample = ({ warp, colors }: { warp: TWarp; colors: string[] }) => {
	const marks = markColorsOf(colors);

	return (
		<span className={styles.hotspotChip} style={{ background: colors[0] }}>
			<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
				<path
					d={WARP_LINES[warpNameOf(warp)]}
					fill="none"
					stroke={warp.accentStrength > 0 ? rampOf(marks, warp.tone) : marks[0]}
				/>
			</svg>
		</span>
	);
};

/** The places where Op art's figure is bent, as a list, and the settings of the one picked. */
export const Warps = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, opArt } = settings;

	return (
		<PlacedRows
			{...rest}
			items={opArt.warps}
			path="opArt.warps"
			itemSettings={WARP_SETTINGS}
			hint="Bends the figure in one more place. Where warps overlap they bend it together, whichever comes first."
			nameOf={warpNameOf}
			textOf={({ strength, size }) =>
				`${inPercent(Math.abs(strength))}% strong, ${inPercent(size)}% wide`
			}
			sampleOf={(warp) => <WarpSample warp={warp} colors={colors} />}
			whole={settings}
			onItemsChange={(warps) => rest.onChange({ opArt: { ...opArt, warps } })}
		/>
	);
};

/** Where Op art's tunnels end, as a list, and the place of the one picked. */
export const Tunnels = ({ settings, ...rest }: IOrbsProps) => {
	const { colors, opArt } = settings;

	return (
		<PlacedRows
			{...rest}
			items={opArt.tunnels}
			path="opArt.tunnels"
			itemSettings={TUNNEL_SETTINGS}
			hint="One more end for the squares to run into. They part between it and the others."
			nameOf={() => "Tunnel"}
			textOf={({ twist }) =>
				twist === 0 ? "straight in" : `twisted ${inPercent(Math.abs(twist))}%`
			}
			whole={settings}
			sampleOf={() => (
				<span className={styles.hotspotChip} style={{ background: colors[0] }}>
					<svg className={styles.orbSample} viewBox="0 0 28 16" aria-hidden="true">
						<path
							d="M13 8h2M11 8a3 3 0 0 1 6 0a3 3 0 0 1 -6 0M7.5 8a6.5 6.5 0 0 1 13 0a6.5 6.5 0 0 1 -13 0"
							fill="none"
							stroke={markColorsOf(colors)[0]}
						/>
					</svg>
				</span>
			)}
			onItemsChange={(tunnels) => rest.onChange({ opArt: { ...opArt, tunnels } })}
		/>
	);
};
