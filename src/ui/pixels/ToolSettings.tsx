import { amountIn, type IPixelTool, isOnIn } from "#/doc/pixels/tools";
import { resetToolSettings, setToolSetting, usePixelOptions } from "#/editor/pixels/options";

import { IconButton, InlineNumber, LabeledSwitch, Tooltip } from "../kit";

import styles from "./Pixels.module.css";

/** The settings only the tool in hand has, as the tool lists them. */
export const ToolSettings = ({ tool }: { tool: IPixelTool }) => {
	const sets = usePixelOptions((s) => s.toolSets[tool.id]) ?? {};
	const isFilled = usePixelOptions((s) => s.isFilled);
	const { settings = [] } = tool;

	return (
		<>
			{settings.map((setting) => {
				const why = setting.whyOff?.({ isFilled }) ?? null;

				if (setting.kind === "switch") {
					return (
						<LabeledSwitch
							key={setting.id}
							label={setting.name}
							about={why ?? setting.about}
							disabled={why !== null}
							checked={isOnIn(sets, setting)}
							onChange={(next) => setToolSetting(tool, setting, next)}
						/>
					);
				}

				const scale = setting.isShare ? 100 : 1;

				return (
					<Tooltip key={setting.id} label={setting.name} about={why ?? setting.about}>
						<div className={styles.toolSetting}>
							<InlineNumber
								label={setting.name}
								value={Math.round(amountIn(sets, setting) * scale)}
								min={Math.round(setting.least * scale)}
								max={Math.round(setting.most * scale)}
								suffix={setting.isShare ? "%" : undefined}
								disabled={why !== null}
								width={setting.isShare ? 122 : 108}
								onChange={(value) => setToolSetting(tool, setting, Math.round(value) / scale)}
							/>
						</div>
					</Tooltip>
				);
			})}

			{settings.length > 0 && (
				<IconButton
					icon="reset"
					label={`Reset ${tool.name}'s settings`}
					disabled={Object.keys(sets).length === 0}
					onClick={() => resetToolSettings(tool)}
				/>
			)}
		</>
	);
};
