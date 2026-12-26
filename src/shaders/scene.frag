#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 frag;
uniform vec3 eye, fw, rt, up, sun;
uniform vec2 size;
uniform float clock, viewDistance, fov;

#include "wind.glsl"
#include "trace.glsl"
#include "atmosphere.glsl"
#include "materials.glsl"
#include "water.glsl"

void main() {
    vec2 screen = (uv*2.0-1.0) * vec2(size.x/size.y,1.0);
    vec3 d = normalize(fw + (rt*screen.x+up*screen.y)*tan(radians(fov)*.5));
    Hit hit = trace(eye,d,viewDistance);
    float distanceToSurface = hit.t;
    float t = (waterLevel-eye.y)/min(d.y,-.00001);
    vec3 p = eye+d*t;
    bool water = d.y < .0 && t > .0 && t < hit.t && riverAt(p.xz) && block(ivec3(floor(p))) == 0u;
    // Share the expensive shader between the primary ray and both water rays.
    vec3 color = vec3(0), bed = vec3(0);
    vec3 n = water ? waterNormal(p) : vec3(0);
    float depth = .0;
    int rayCount = water && refraction > .0 ? 2 : 1;
    for (int i = 0; i < rayCount; i++) {
        vec3 origin = eye, ray = d;
        if (water) {
            if (i == 0 && reflection <= .0) continue;
            ray = i == 0 ? reflect(d,n) : refract(d,n,1.0/1.333);
            origin = p + .03*(i == 0 ? n : ray);
            hit = trace(origin,ray,i == 0 ? 150.0 : 20.0);
        }
        if (hit.material == 0u) {
            if (i == 0) color = clouds(origin,ray);
            continue;
        }
        vec3 lit = shade(origin,ray,hit);
        if (i == 0) color = lit;
        else {
            bed = lit;
            depth = hit.t;
        }
    }
    if (water) {
        color = waterColor(p,d,n,color,bed,depth);
        distanceToSurface = t;
    }
    frag = vec4(aerialPerspective(color,eye,d,distanceToSurface),1.0);
}
