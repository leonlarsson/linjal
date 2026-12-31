import { MOST_RIBBONS } from "#/doc/gradients/gradientSchema";

import { LOOKING_UP } from "./lookedUp";
import { COMMON } from "./shapes/common";

/** What a piece of a ribbon is told of both its ends: where it is and goes, how wide, how far along and whose. */
const ENDS = (way: "in" | "out") => `
flat ${way} vec4 startAt;
flat ${way} vec4 endAt;
flat ${way} vec4 startLies;
flat ${way} vec4 endLies;
/** How far along its ribbon its stroke begins and ends. */
flat ${way} vec2 stroke;
/** Whether it's no piece of one, but the picture under them all. */
flat ${way} int isUnder;`;

/** How far past the edge of a ribbon its shadow goes, against its width and by itself. */
const PAST = "1.35 * wide + 0.1";

/**
 * Lays out the pieces of all ribbons, from the lowest up, after one that covers the picture.
 * Two that follow each other meet along one line, so every place is drawn once each time a ribbon goes by.
 */
export const RIBBON_PIECES = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D places;
uniform vec2 whole;
uniform float unit;
uniform float turn;
uniform float sway;
${ENDS("out")}

/** Where a place is as the ribbon sways, and which way it goes there. */
vec4 swayed(vec4 at) {
	vec2 along = vec2(1.1, 1.7);
	float beat = dot(at.xy, along);
	vec2 by = vec2(sin(turn + beat) - sin(beat), cos(turn + beat * 1.3) - cos(beat * 1.3));
	float goes = dot(at.zw, along);
	vec2 leans = vec2(cos(turn + beat) - cos(beat), -1.3 * (sin(turn + beat * 1.3) - sin(beat * 1.3)));
	return vec4(at.xy + 0.09 * sway * by, normalize(at.zw + 0.09 * sway * goes * leans));
}

/** How far to its left a line across a ribbon goes before it meets the one at another place, or below 0 to its right. */
float meets(vec4 at, vec4 other) {
	float across = at.z * other.w - at.w * other.z;
	return abs(across) < 1e-6 ? 1e3 : 0.9 * dot(other.xy - at.xy, other.zw) / across;
}

void main() {
	int left = 1 - (gl_VertexID & 1);
	int isEnd = gl_VertexID >> 1;
	isUnder = gl_InstanceID == 0 ? 1 : 0;

	if (gl_InstanceID == 0) {
		startAt = endAt = vec4(0.0);
		startLies = endLies = vec4(0.0);
		stroke = vec2(0.0);
		gl_Position = vec4(vec2(isEnd, left) * 2.0 - 1.0, 0.0, 1.0);
		return;
	}

	vec3 piece = texelFetch(places, ivec2(gl_InstanceID - 1, 2), 0).xyz;
	int i = int(piece.x);
	stroke = piece.yz;
	startAt = swayed(texelFetch(places, ivec2(i, 0), 0));
	endAt = swayed(texelFetch(places, ivec2(i + 1, 0), 0));
	startLies = texelFetch(places, ivec2(i, 1), 0);
	endLies = texelFetch(places, ivec2(i + 1, 1), 0);
	vec4 at = isEnd == 1 ? endAt : startAt;
	// By nothing of the piece itself, or the next one wouldn't end where this one does.
	float wide = isEnd == 1 ? endLies.x : startLies.x;
	float side = left == 1 ? 1.0 : -1.0;
	float far = 1.05 * (${PAST});

	for (int beside = -1; beside < 2; beside += 2) {
		int other = clamp(i + isEnd + beside, 0, textureSize(places, 0).x - 1);
		vec4 lies = texelFetch(places, ivec2(other, 1), 0);

		if (lies.x > 0.0 && lies.w == startLies.w) {
			float room = side * meets(at, swayed(texelFetch(places, ivec2(other, 0), 0)));
			far = room > 0.0 ? min(far, room) : far;
		}
	}

	vec2 corner = at.xy + vec2(-at.w, at.z) * side * far;
	gl_Position = vec4(corner * unit / whole * 2.0, 0.0, 1.0);
}`;

/** The cloth of a ribbon: it turns over, has folds along it, and lies over what's under it with a shadow. */
export const RIBBON_CLOTH = `${COMMON}
uniform sampler2D scene;
/** What it comes out of, while one becomes another. */
uniform sampler2D before;
uniform float arrived;
/** The color of each, how much it turns over, how much of it is there yet, and how long all of it is. */
uniform vec4 ribbonLooks[${MOST_RIBBONS}];
/** Where the cloth of each is cut from, whether its end goes on into its beginning, and how fine it is where it writes. */
uniform vec4 ribbonCuts[${MOST_RIBBONS}];
${ENDS("in")}
${LOOKING_UP}
void main() {
	if (isUnder == 1) {
		color = vec4(lookedUp(gl_FragCoord.xy / whole, 0.0), 1.0);
		return;
	}

	vec2 q = (gl_FragCoord.xy - 0.5 * whole) / unit;
	vec2 from = q - startAt.xy;
	vec2 piece = endAt.xy - startAt.xy;
	vec2 turned = endAt.zw - startAt.zw;
	// How far between its ends a line across the ribbon goes through here.
	float ahead = max(dot(from, startAt.zw), 0.0);
	float half_ = 0.5 * (dot(from, turned) - dot(piece, startAt.zw));
	float t = clamp(ahead / max(sqrt(max(half_ * half_ + dot(piece, turned) * ahead, 0.0)) - half_, 1e-9), 0.0, 1.0);
	// Between them it bows out, as it leaves the one and comes to the other.
	vec2 aside = vec2(-piece.y, piece.x);
	float leaves = dot(startAt.zw, aside) / max(dot(startAt.zw, piece), 1e-6);
	float comes = dot(endAt.zw, aside) / max(dot(endAt.zw, piece), 1e-6);
	vec2 on = startAt.xy + t * piece + t * (1.0 - t) * (leaves * (1.0 - t) - comes * t) * aside;
	vec2 way = normalize(startAt.zw + t * turned);
	float d = dot(q - on, vec2(-way.y, way.x));

	int whose = int(startLies.z);
	vec4 looks = ribbonLooks[whose];
	vec4 cut = ribbonCuts[whose];
	float along = mix(startLies.y, endLies.y, t);
	float ends = min(looks.z * looks.w, stroke.y);
	float wide = mix(startLies.x, endLies.x, t);
	float shaded = 0.6;

	if (cut.z < 0.5 || looks.z < 1.0) {
		float left = min(along - stroke.x, ends - along) / min(wide * 5.0, max(ends - stroke.x, 0.001) * 0.5);

		if (left <= 0.0) {
			discard;
		}

		wide *= pow(sin(min(left, 1.0) * 1.5708), 0.7);
		// Past its end nothing is drawn, so its shadow is gone by then.
		shaded *= smoothstep(0.0, 0.4, left);
		// Of a dot it would be a line across.
		shaded *= smoothstep(1.5, 4.0, (stroke.y - stroke.x) / startLies.x);
	}

	vec2 own = on * 0.5 * max(cut.w, 1.0) + cut.xy;
	// It turns over now and then, and lies broad in between.
	float phase = 0.35 + looks.y * 6.8 * (noise(own * 0.9, 211) + 0.22 * noise(own * 2.1, 213));
	float flat_ = cos(phase);
	// What's written is never too thin to be read.
	float least = cut.w > 0.0 ? 0.36 : 0.035;
	float across = wide * sqrt(mix(flat_ * flat_, 1.0, least));
	float pixel = 1.0 / unit;
	float inside = clamp((across - abs(d)) / pixel + 0.5, 0.0, 1.0);
	float over = abs(d) - across;
	float shade = shaded * exp(-max(over + 0.15 * across, 0.0) / (0.03 + 0.16 * wide));
	// It's gone where the piece ends, or that would show as an edge.
	shade *= 1.0 - smoothstep(0.6, 1.0, abs(d) / (${PAST}));
	float side = clamp(flat_ * 3.0, -1.0, 1.0);
	float s = clamp(d / across, -1.0, 1.0) * side;
	// Folds go along it, and wander slowly.
	float drift = noise(own * 1.7, 217);
	float fold = noise(vec2(s * 1.6 + 2.0 * drift, 0.9 * drift + 1.1 * own.x - 0.7 * own.y), 219);
	float fine = noise(vec2(s * 6.0 + 3.0 * drift, 1.3 * drift), 221);
	float lean = phase + 0.7 * s * side + 1.35 * fold + 0.3 * fine;
	float facing = 0.5 + 0.5 * cos(lean - 0.7);
	float sheen = pow(abs(cos(lean * 0.5 - 0.1 + 0.45 * fold)), 26.0);
	float glint = pow(abs(cos(lean * 0.5 + 0.9)), 60.0);
	float tone = looks.x + 0.34 * (facing - 0.5) + 0.24 * noise(own * 0.8, 223) + 0.13 * s;
	tone -= 0.08 - 0.08 * side;
	vec3 cloth = at(clamp(tone, 0.02, 1.0)) * (cut.w > 0.0 ? 0.45 + 0.75 * facing * facing : 0.2 + facing * facing);
	// Threads, as long as they're wide enough to be seen.
	float threads = 0.6 * noise(vec2(s * 46.0, 2.0 * drift), 225) + 0.4 * noise(vec2(s * 90.0, 3.0 * drift), 227);
	threads *= 0.8 * detail * smoothstep(20.0, 60.0, across * unit);
	cloth *= 1.0 + 0.7 * threads;
	vec3 lit = at(min(tone + 0.4, 1.0));
	cloth += light * (mix(lit, shine(), 0.5) * 0.95 * sheen + lit * 0.45 * glint) * (1.0 + threads);
	cloth += rainbow(lean * 0.35 + s * 0.4) * film * (0.25 * sheen + 0.12 * facing);
	// A hem catches the light.
	float hem = smoothstep(across - 3.0 * pixel - 0.012 * wide, across, abs(d));
	cloth += at(min(tone + 0.3, 1.0)) * 0.55 * hem * (0.25 + facing);
	float thick = inside * mix(0.95, 1.0, max(sheen, hem));
	color = vec4(cloth * thick, 1.0 - (1.0 - shade * (1.0 - thick)) * (1.0 - thick));
}`;
