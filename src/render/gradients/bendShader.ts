import { RIPPLE } from "#/doc/gradients/gradientBends";
import { BEND_KINDS } from "#/doc/gradients/gradientSchema";

/** What's added to a drop's tone, so it's told from a place. */
export const DROP_PAST = 1000;

/**
 * Works out where each place of the picture was before anything was done to it.
 * It's the same however the gradient moves, so it's kept until a hand does something more.
 * Numbers are written as whole ones, bit for bit, since any card can draw those.
 */
export const BEND = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
/** All that was done to it, a row each (\`bendSteps()\`). */
uniform sampler2D steps;
uniform int stepCount;
uniform vec2 whole;
uniform float unit;
/** How far off its place this look at it is. */
uniform vec2 nudge;
/** Where it was; in a drop its tone and how far from the middle, past what any place is. */
out uvec2 place;

vec2 turned(vec2 p, float angle) {
	float c = cos(angle), s = sin(angle);
	return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

/** How liquid flows round something that goes through it: along with it, and back on both sides. */
vec2 flow(vec2 from, vec2 moved, float reach) {
	float far = reach * reach;
	vec2 across = vec2(-moved.y, moved.x);
	float beside = dot(from, across);
	float ahead = dot(from, moved);
	float speed = max(dot(moved, moved), 1e-12);
	return exp(-dot(from, from) / far) * (moved - 2.0 * beside * (beside * moved - ahead * across) / (far * speed));
}

/** How far a place goes along with a comb: all the way at a tooth, and back a little between two. */
float combed(float beside, float apart) {
	float off = abs(fract(beside / apart + 0.5) - 0.5) * 2.0;
	return mix(-0.3, 1.0, exp(-3.2 * off * off / (off + 0.18)));
}

void main() {
	vec2 q = (gl_FragCoord.xy + nudge - 0.5 * whole) / unit;
	for (int i = stepCount - 1; i >= 0; i--) {
		vec4 ends = texelFetch(steps, ivec2(0, i), 0);
		vec4 way = texelFetch(steps, ivec2(1, i), 0);
		vec2 moved = ends.zw - ends.xy;
		int kind = int(way.w);
		if (kind == ${BEND_KINDS.indexOf("stir")}) {
			vec2 from = q - 0.5 * (ends.xy + ends.zw);
			if (dot(from, from) < 9.0 * way.x * way.x) {
				q -= flow(from - 0.5 * flow(from, moved, way.x), moved, way.x);
			}
		} else if (kind == ${BEND_KINDS.indexOf("comb")}) {
			vec2 along = moved / max(length(moved), 1e-6);
			q -= moved * combed(dot(q - ends.xy, vec2(-along.y, along.x)), way.x);
		} else if (kind == ${BEND_KINDS.indexOf("drop")}) {
			vec2 from = q - ends.xy;
			float far = dot(from, from) / max(way.x * way.x, 1e-9);
			if (far < 1.0) {
				q = vec2(${DROP_PAST}.0 + ends.z, far);
				break;
			}
			// All it pushed aside is still there, closer together.
			q = ends.xy + from * sqrt(1.0 - 1.0 / far);
		} else if (kind == ${RIPPLE}) {
			vec2 from = q - ends.xy;
			float far = length(from);
			float off = (far - ends.z) / way.x;
			q -= from / max(far, 1e-4) * ends.w * exp(-off * off) * smoothstep(0.0, way.x, far);
		} else {
			vec2 from = q - ends.zw;
			// A long pull takes more along, or the picture would fold over itself.
			float reach = way.x + 0.75 * length(moved);
			float near = exp(-dot(from, from) / (reach * reach));
			q = ends.zw + turned(from, -way.y * near) * exp(-way.z * near) - moved * near;
		}
	}
	place = floatBitsToUint(q);
}`;
