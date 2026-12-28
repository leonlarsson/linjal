import type { TMapStyle } from "#/doc/patterns/map/mapSchema";

import { drawFlight } from "./mapFlight";
import { drawAtlas } from "./styles/atlas";
import { drawCutPaper } from "./styles/cutPaper";
import { drawMilitary, drawRecon } from "./styles/military";
import { drawOldWorld } from "./styles/oldWorld";
import { drawHiking, drawOrienteering, drawSki } from "./styles/outdoors";
import { drawGeology, drawLaserScan, drawMoon, drawRelief, drawSurvey } from "./styles/science";
import { drawSea } from "./styles/sea";
import { type IMapStyle, lookOf } from "./styles/styleParts";
import { drawWeather } from "./styles/weather";

const PLACES = { rivers: 0.6, towns: 0.6, roads: 0.7, names: 1, symbols: 0.7, travelers: 0.5 };

export const MAP_LOOKS: Record<TMapStyle, IMapStyle> = {
	hiking: {
		name: "Hiking",
		colorSets: [
			{
				name: "Trail map",
				colors: ["#f7efd9", "#b8693a", "#3f8cc0", "#a5cc86", "#d8343a", "#2f2a24"],
			},
			{
				name: "Trail by night",
				colors: ["#15212a", "#b98a5a", "#4d9cc8", "#24493c", "#ff7a4a", "#efe6d2"],
			},
		],
		count: 22,
		lineWidth: 0.8,
		heavyLineEvery: 5,
		look: lookOf("hills", "serif", {
			...PLACES,
			shading: 0.6,
			heightColors: 0.7,
			woods: 0.55,
			overprint: 0.5,
			grid: 0.4,
		}),
		draw: drawHiking,
	},
	military: {
		name: "Military",
		colorSets: [
			{
				name: "Field issue",
				colors: ["#dad4b0", "#8a5a38", "#2f6ea6", "#98a262", "#c6281e", "#1c1b18"],
			},
		],
		count: 22,
		lineWidth: 0.8,
		heavyLineEvery: 5,
		look: lookOf("hills", "plain", {
			...PLACES,
			railways: 0.5,
			shading: 0.55,
			woods: 0.55,
			overprint: 0.6,
			grid: 0.75,
			symbols: 0.6,
		}),
		draw: drawMilitary,
	},
	flight: {
		name: "Flight",
		colorSets: [
			{
				name: "Flight chart",
				colors: ["#cfe2b8", "#a5683a", "#1b4a9c", "#8cba78", "#a8246b", "#1c1c1c", "#fff04a"],
			},
			{
				name: "Night flight",
				colors: ["#1a2230", "#6d5a48", "#7ab4ff", "#24463c", "#ff8ac6", "#e8edf2", "#ffd84a"],
			},
		],
		count: 18,
		lineWidth: 0.7,
		heavyLineEvery: 5,
		look: lookOf("hills", "plain", {
			rivers: 0.55,
			towns: 0.65,
			roads: 0.6,
			railways: 0.5,
			names: 1,
			symbols: 0.8,
			overprint: 0.85,
			grid: 0.65,
			shading: 0.5,
			heightColors: 1,
			travelers: 0.5,
		}),
		draw: drawFlight,
	},
	sea: {
		name: "Sea chart",
		colorSets: [
			{
				name: "Sea chart",
				colors: ["#f2e2b2", "#a88c4e", "#94cadd", "#c9d99a", "#b0308c", "#26282c"],
			},
			{
				name: "Night watch",
				colors: ["#3a3220", "#8a7848", "#0e2a3c", "#4a5530", "#ff6a8a", "#cfe4ea"],
			},
		],
		count: 14,
		lineWidth: 0.7,
		heavyLineEvery: 5,
		look: lookOf("islands", "italic", {
			rivers: 0.4,
			towns: 0.3,
			names: 1,
			symbols: 0.8,
			overprint: 0.7,
			grid: 0.5,
			shading: 0.5,
			heightColors: 0.8,
			travelers: 0.6,
		}),
		draw: drawSea,
	},
	orienteering: {
		name: "Orienteering",
		colorSets: [
			{
				name: "Forest run",
				colors: ["#fffefa", "#c8763a", "#22a6e0", "#2fa05a", "#c2188f", "#1c1c1c", "#fdc24a"],
			},
		],
		count: 26,
		lineWidth: 0.9,
		heavyLineEvery: 5,
		look: lookOf("hills", "plain", {
			rivers: 0.6,
			towns: 0.2,
			roads: 0.35,
			names: 0.8,
			symbols: 0.6,
			overprint: 0.7,
			grid: 0.4,
			woods: 0.55,
			travelers: 0.5,
		}),
		draw: drawOrienteering,
	},
	atlas: {
		name: "Road atlas",
		colorSets: [
			{
				name: "Road atlas",
				colors: ["#fbf8ec", "#b59f86", "#7cbde0", "#b7d896", "#ea5a30", "#26262a", "#f7d35a"],
			},
			{
				name: "Night drive",
				colors: ["#1b1f2b", "#3a3f52", "#264a6b", "#24382f", "#ff8a4a", "#e9ecf4", "#c9a24a"],
			},
		],
		count: 10,
		lineWidth: 0.6,
		heavyLineEvery: 5,
		hasLines: false,
		look: lookOf("hills", "plain", {
			rivers: 0.55,
			towns: 0.85,
			roads: 0.95,
			railways: 0.5,
			names: 1,
			symbols: 0.7,
			shading: 0.5,
			heightColors: 0.6,
			woods: 0.55,
			travelers: 0.6,
		}),
		draw: drawAtlas,
	},
	geology: {
		name: "Geology",
		colorSets: [
			{
				name: "Bedrock",
				colors: [
					"#f6e58d",
					"#f0a37a",
					"#e2705c",
					"#f2a7c3",
					"#a58ad6",
					"#5a9fd8",
					"#7cc79a",
					"#241c22",
				],
			},
			{
				name: "Sandstone",
				colors: [
					"#f3e6c8",
					"#e0b184",
					"#c97f55",
					"#a3553f",
					"#d8c49a",
					"#8fa08a",
					"#5f7a78",
					"#2a1d18",
				],
			},
		],
		count: 18,
		lineWidth: 0.6,
		heavyLineEvery: 5,
		climb: 1,
		look: lookOf("mountains", "serif", {
			rivers: 0.5,
			names: 1,
			symbols: 0.7,
			overprint: 0.5,
			shading: 0.6,
			heightColors: 1,
			travelers: 0,
		}),
		draw: drawGeology,
	},
	ski: {
		name: "Ski map",
		colorSets: [
			{
				name: "Fresh snow",
				colors: ["#f4f9fd", "#7ca5cc", "#1f74c4", "#5e9a83", "#d62f2f", "#16324a"],
			},
			{
				name: "Last run",
				colors: ["#fbe6df", "#9a86b8", "#3f6fc4", "#5a6f8a", "#e2443f", "#2a2348"],
			},
		],
		count: 20,
		lineWidth: 0.7,
		heavyLineEvery: 5,
		look: lookOf("mountains", "plain", {
			rivers: 0.35,
			towns: 0.35,
			roads: 0.2,
			names: 1,
			symbols: 0.5,
			overprint: 0.65,
			shading: 0.75,
			heightColors: 1,
			woods: 0.6,
			travelers: 0.6,
		}),
		draw: drawSki,
	},
	oldWorld: {
		name: "Old world",
		colorSets: [
			{
				name: "Vellum",
				colors: ["#efdcae", "#8a5a2c", "#cfb27a", "#a98a4c", "#a83a24", "#2e180a"],
			},
			{
				name: "Inkwell",
				colors: ["#e8ead9", "#5f7a80", "#9fbcc0", "#8fa88a", "#c4502e", "#12303c"],
			},
		],
		count: 10,
		lineWidth: 0.7,
		heavyLineEvery: 5,
		hasLines: false,
		look: lookOf("islands", "italic", {
			rivers: 0.5,
			towns: 0.45,
			names: 1,
			symbols: 0.8,
			overprint: 0.6,
			shading: 0.8,
			heightColors: 0.6,
			woods: 0.3,
			travelers: 0.5,
		}),
		draw: drawOldWorld,
	},
	weather: {
		name: "Weather",
		colorSets: [
			{
				name: "Forecast",
				colors: ["#eef1dd", "#7d8894", "#b9d9ea", "#c4d9a6", "#d6342f", "#22303a", "#1f66c0"],
			},
			{
				name: "Storm watch",
				colors: ["#26323c", "#93a4b4", "#0f1a26", "#33493f", "#ff5a4a", "#e6eef4", "#4aa8ff"],
			},
		],
		count: 18,
		lineWidth: 1.1,
		heavyLineEvery: 4,
		look: lookOf("coast", "plain", {
			rivers: 0.2,
			names: 0.7,
			symbols: 0.6,
			overprint: 0.7,
			grid: 0.35,
			shading: 0.35,
			heightColors: 0.8,
			travelers: 0.6,
		}),
		draw: drawWeather,
	},
	survey: {
		name: "Survey",
		colorSets: [
			{
				name: "Survey",
				colors: ["#f4efe4", "#24506b", "#8fb7c9", "#dfe3cf", "#e2552f", "#1d2a33"],
			},
			{
				name: "Night survey",
				colors: ["#0d1826", "#6fc4d8", "#2c5f7a", "#16302f", "#ffb35a", "#dcecf0"],
			},
			{
				name: "Clay survey",
				colors: ["#c9583a", "#fbe4d0", "#f0a987", "#b84a30", "#2a1418", "#fff6ea"],
			},
		],
		count: 34,
		lineWidth: 1,
		heavyLineEvery: 5,
		climb: 1,
		look: lookOf("mountains", "plain", { names: 0.6, symbols: 0.6, grid: 0.35, travelers: 0 }),
		draw: drawSurvey,
	},
	relief: {
		name: "Relief",
		colorSets: [
			{
				name: "Painted relief",
				colors: ["#123f55", "#2f7a5c", "#a9c46c", "#f0d98a", "#d98a4c", "#f7efe2"],
			},
			{
				name: "First light",
				colors: ["#1e2a4a", "#4a4a7e", "#a05c8a", "#ec8a72", "#f8c98a", "#fff4dc"],
			},
			{
				name: "Ice field",
				colors: ["#0a2438", "#1f5674", "#5c9cb4", "#a9d0d8", "#e2f0ee", "#ffffff"],
			},
		],
		count: 16,
		lineWidth: 0.6,
		heavyLineEvery: 5,
		hasLines: false,
		climb: 1,
		look: lookOf("islands", "serif", { rivers: 0.45, shading: 1, heightColors: 1, travelers: 0 }),
		draw: drawRelief,
	},
	cutPaper: {
		name: "Cut paper",
		colorSets: [
			{
				name: "Paper lagoon",
				colors: ["#0f2d44", "#1c5872", "#4f9a94", "#e8c46a", "#e2733f", "#b23a2e"],
			},
			{
				name: "Paper canyon",
				colors: ["#3a1a30", "#7a2f48", "#c4545a", "#f0946c", "#fbd3a0", "#fff2dc"],
			},
			{
				name: "Paper woods",
				colors: ["#13281f", "#24493a", "#4c7a55", "#93ad6c", "#dcd49a", "#f6f0dc"],
			},
		],
		count: 11,
		lineWidth: 0.8,
		heavyLineEvery: 0,
		climb: 1,
		look: lookOf("islands", "serif", { shading: 0.85, heightColors: 1, travelers: 0 }),
		draw: drawCutPaper,
	},
	laserScan: {
		name: "Laser scan",
		colorSets: [
			{
				name: "Point cloud",
				colors: ["#07041a", "#2a1560", "#7b2482", "#d94a5e", "#fca65a", "#fdf0a0"],
			},
			{ name: "Echo", colors: ["#03101a", "#0b3a50", "#12707e", "#2fb59a", "#a4e8a0", "#f6ffd8"] },
		],
		count: 12,
		lineWidth: 0.7,
		heavyLineEvery: 4,
		hasLines: false,
		look: lookOf("canyon", "typewriter", {
			rivers: 0.45,
			names: 0.8,
			shading: 1,
			heightColors: 1,
			overprint: 0.3,
			symbols: 0.3,
			travelers: 0,
		}),
		draw: drawLaserScan,
	},
	recon: {
		name: "Recon",
		colorSets: [
			{ name: "Recon", colors: ["#04100f", "#1f6f66", "#2a8aa0", "#0d2b28", "#ffb547", "#5cf2d6"] },
			{
				name: "Red alert",
				colors: ["#120506", "#7a2626", "#a04a2a", "#2b1010", "#ffd24a", "#ff6a5a"],
			},
		],
		count: 26,
		lineWidth: 0.8,
		heavyLineEvery: 5,
		look: lookOf("coast", "typewriter", {
			rivers: 0.5,
			names: 1,
			symbols: 0.6,
			overprint: 0.8,
			grid: 0.6,
			shading: 0.6,
			heightColors: 1,
			travelers: 0.8,
		}),
		draw: drawRecon,
	},
	moon: {
		name: "Moon",
		colorSets: [
			{
				name: "Near side",
				colors: ["#a39e97", "#f6f0e4", "#5c5752", "#d8d2c6", "#ff6a3a", "#1e1b1a"],
			},
			{
				name: "Red planet",
				colors: ["#c4683f", "#ffe2c0", "#7a3626", "#eaa878", "#2fd0c4", "#2a100c"],
			},
		],
		count: 14,
		lineWidth: 0.8,
		heavyLineEvery: 5,
		look: lookOf("craters", "serif", {
			names: 0.8,
			symbols: 0.4,
			overprint: 0.4,
			grid: 0.25,
			shading: 0.9,
			heightColors: 1,
			travelers: 0.5,
		}),
		draw: drawMoon,
	},
};
