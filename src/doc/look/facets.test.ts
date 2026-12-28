import { describe, expect, it } from "vitest";

import { parseColor } from "#/lib/color";

import { buildDisplayList } from "../display/buildDisplayList";
import { sceneOf } from "../display/scene";
import { indexShape, polygonsOfSurface } from "../geometry/topology";
import { ellipseShape, makeEdge, newDoc, polylineShape, rectShape } from "../makers";
import { FacetsSchema, LightSchema } from "../schema/look";

import { facetColorsOf } from "./facets";

describe("facets lit by other shapes", () => {
	it("a faded light gives that much less of its light", () => {
		const lamp = ellipseShape(10, 10, 4, 4, {
			opacity: 0.5,
			light: LightSchema.parse({ source: "middle", strength: 0.5 }),
		});
		const lit = rectShape(0, 0, 100, 100, {
			fill: { kind: "solid", color: "#808080" },
			facets: FacetsSchema.parse({ enabled: true, lightIds: [lamp.id] }),
		});
		const scene = sceneOf(newDoc({ shapes: [lit, lamp] }), 0);
		expect(scene.byId.get(lit.id)?.facetLights).toMatchObject([
			{
				lines: [
					[
						[10, 10],
						[10, 10],
					],
				],
				strength: 0.25,
			},
		]);
	});

	it("a light shines from the whole of its shape: a surface under it is fully lit, one beside it by how near its edge is", () => {
		// Two squares side by side, lit by a wide bar lying over the first.
		const lit = polylineShape(
			[
				[0, 0],
				[100, 0],
				[200, 0],
				[200, 100],
				[100, 100],
				[0, 100],
			],
			true,
			{ fill: { kind: "solid", color: "#808080" } },
		);
		lit.edges.push(makeEdge(lit.points[1].id, lit.points[4].id));
		const shadesBy = (source: "area" | "middle") => {
			const bar = rectShape(0, 40, 100, 20, { light: LightSchema.parse({ source }) });
			lit.facets = FacetsSchema.parse({
				enabled: true,
				lightIds: [bar.id],
				lightReach: 100,
				variation: 0,
			});
			const scene = sceneOf(newDoc({ shapes: [lit, bar] }), 0);
			const posed = scene.byId.get(lit.id);
			const colors = facetColorsOf(
				"#808080",
				posed?.topology.surfaces ?? [],
				posed?.index ?? indexShape(lit),
				{ minX: 0, minY: 0, maxX: 200, maxY: 100 },
				lit.facets,
				posed?.facetLights,
			);
			const lightnessAt = (x: number) => {
				const surface = posed?.topology.surfaces.find((one) => {
					const xs = polygonsOfSurface(one, posed.index)[0].map((point) => point[0]);

					return Math.min(...xs) <= x && x <= Math.max(...xs);
				});

				return parseColor(colors.get(surface?.key ?? "") ?? "#000000").r;
			};

			return [lightnessAt(50), lightnessAt(150)];
		};
		const [underBar, besideBar] = shadesBy("area");
		const [underMiddle, besideMiddle] = shadesBy("middle");
		// Under the bar is as lit as can be, and the square beside it is lit from the bar's
		// end, 50 away, not from its middle, 100 away, which reaches nothing there.
		expect(underBar).toBeGreaterThan(besideBar);
		expect(besideBar).toBeGreaterThan(besideMiddle);
		expect(underBar).toBeGreaterThanOrEqual(underMiddle);
	});

	it("a spotlight lights only what lies within its cone, and turns with its shape", () => {
		// Two squares side by side, with a lamp between them pointing at the right one.
		const lit = polylineShape(
			[
				[0, 0],
				[100, 0],
				[200, 0],
				[200, 100],
				[100, 100],
				[0, 100],
			],
			true,
			{ fill: { kind: "solid", color: "#808080" } },
		);
		lit.edges.push(makeEdge(lit.points[1].id, lit.points[4].id));
		const sharesWhenTurned = (rotation: number) => {
			const lamp = ellipseShape(100, 50, 2, 2, {
				light: LightSchema.parse({ source: "middle", cone: { enabled: true, width: 60 } }),
			});
			lamp.transform.rotation = rotation;
			lit.facets = FacetsSchema.parse({ enabled: true, lightIds: [lamp.id], lightReach: 200 });
			const posed = sceneOf(newDoc({ shapes: [lit, lamp] }), 0).byId.get(lit.id);
			const colors = facetColorsOf(
				"#808080",
				posed?.topology.surfaces ?? [],
				posed?.index ?? indexShape(lit),
				{ minX: 0, minY: 0, maxX: 200, maxY: 100 },
				{ ...lit.facets, variation: 0 },
				posed?.facetLights,
			);
			const lightnessAt = (x: number) => {
				const surface = posed?.topology.surfaces.find((one) => {
					const xs = polygonsOfSurface(one, posed.index)[0].map((point) => point[0]);

					return Math.min(...xs) <= x && x <= Math.max(...xs);
				});

				return parseColor(colors.get(surface?.key ?? "") ?? "#000000").r;
			};

			return [lightnessAt(50), lightnessAt(150)];
		};
		const [leftWhenRight, rightWhenRight] = sharesWhenTurned(0);
		const [leftWhenLeft, rightWhenLeft] = sharesWhenTurned(180);
		expect(rightWhenRight).toBeGreaterThan(leftWhenRight);
		expect(leftWhenLeft).toBeGreaterThan(rightWhenLeft);
		expect(leftWhenRight).toBeCloseTo(rightWhenLeft, 0);
	});

	it("a light with a reach of its own goes by that, not by the lit shape's", () => {
		const lit = rectShape(0, 0, 100, 100, { fill: { kind: "solid", color: "#808080" } });
		const lightnessWith = (reach: number | null) => {
			const lamp = ellipseShape(200, 50, 2, 2, {
				light: LightSchema.parse({ source: "middle", reach }),
			});
			lit.facets = FacetsSchema.parse({ enabled: true, lightIds: [lamp.id], lightReach: 100 });
			const posed = sceneOf(newDoc({ shapes: [lit, lamp] }), 0).byId.get(lit.id);

			return posed?.facetLights?.[0]?.reach;
		};
		expect(lightnessWith(null)).toBe(100);
		expect(lightnessWith(400)).toBe(400);
	});

	it("a spotlight draws its beam under itself, unless the beam is set to nothing", () => {
		const groupsWith = (beam: number) => {
			const lamp = ellipseShape(50, 50, 4, 4, {
				fill: { kind: "solid", color: "#ff0000" },
				light: LightSchema.parse({ cone: { enabled: true, beam } }),
			});

			return buildDisplayList(newDoc({ shapes: [lamp] }), 0).groups.map((group) => group.shapeId);
		};
		const [beam, lamp] = groupsWith(0.25);
		expect(beam).toBe(`${lamp}:beam`);
		expect(groupsWith(0)).toHaveLength(1);
	});

	it("detail shades a lit surface in finer pieces, and leaves one no light reaches as it is", () => {
		// Two squares side by side; the lamp is by the left one and doesn't reach the right one.
		const lit = polylineShape(
			[
				[0, 0],
				[100, 0],
				[200, 0],
				[200, 100],
				[100, 100],
				[0, 100],
			],
			true,
			{ fill: { kind: "solid", color: "#808080" }, stroke: { enabled: false } as never },
		);
		lit.edges.push(makeEdge(lit.points[1].id, lit.points[4].id));
		const lamp = ellipseShape(-10, 50, 2, 2);
		const itemsWith = (detail: number) => {
			lit.facets = FacetsSchema.parse({
				enabled: true,
				lightIds: [lamp.id],
				lightReach: 60,
				detail,
			});
			const list = buildDisplayList(newDoc({ shapes: [lit, lamp] }), 0);

			return list.groups.find((group) => group.shapeId === lit.id)?.items ?? [];
		};
		expect(itemsWith(0)).toHaveLength(2);
		// The left square is two triangles, each in four pieces; the right one is still one.
		const fine = itemsWith(1);
		expect(fine).toHaveLength(9);
		// The pieces nearest the lamp are lighter than those furthest from it.
		const shades = new Set(
			fine.map((item) => (item.fill?.paint.kind === "solid" ? item.fill.paint.color : "")),
		);
		expect(shades.size).toBeGreaterThan(2);
		expect(itemsWith(2)).toHaveLength(33);
	});
});
