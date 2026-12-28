import { useState } from "react";

import { Hint } from "../fields";
import { RailTabs } from "../RailTabs";

import { Block } from "./GalleryParts";

export const RailTabsBlock = () => {
	const [tab, setTab] = useState("size");

	return (
		<Block title="RailTabs: a tab for each thing in groups of whose it is">
			<div style={{ width: 320, height: 200 }}>
				<RailTabs
					label="Sample settings"
					value={tab}
					onChange={setTab}
					groups={[
						{
							id: "whole",
							name: "Picture",
							tabs: [
								{ value: "size", label: "Size", icon: "artboard", about: "How large it is" },
								{ value: "light", label: "Light", icon: "sun", about: "What lights it" },
							],
						},
						{
							id: "selection",
							name: "Church",
							tabs: [
								{ value: "look", label: "Look", icon: "sliders", mark: "Changed" },
								{
									value: "lamp",
									label: "Own light",
									icon: "lamp",
									disabledReason: "It gives no light",
								},
							],
						},
					]}
				>
					<Hint>{`The ${tab} tab is open.`}</Hint>
				</RailTabs>
			</div>
		</Block>
	);
};
