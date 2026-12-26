uniform float textureStrength, normalStrength, roughness, metalness, specular;
uniform float shadowSoftness, ao, gi, sss, distanceLOD, caustic;
uniform int giSamples, shadowSamples;
const float waterLevel = 4.8;
const float PI = 3.14159265;

bool riverAt(vec2 p) {
    float center = 32.0 + 7.0*sin(p.y*.105) + 2.0*sin(p.y*.24);
    return all(greaterThanEqual(p,vec2(0))) && all(lessThan(p,vec2(textureSize(world,0).xy)))
        && abs(p.x-center) < 6.5;
}

// Project a moving, warped cellular pattern along the refracted sun direction.
// The distance between the closest two wave centers gives thin, branching arcs.
float caustics(vec3 p, vec3 n) {
    float depth = waterLevel - p.y;
    if (caustic <= .0 || depth <= .0 || sun.y <= .0 || !riverAt(p.xz)) return .0;
    vec3 lightRay = -refract(-sun,vec3(0,1,0),1.0/1.333);
    vec2 q = (p.xz + lightRay.xz * depth/lightRay.y) * 1.55;
    float time = clock*.63;
    q += .23*sin(q.yx*2.1 + time) + .09*sin(q.yx*4.3 - time*.8 + q);
    vec2 cell = floor(q), local = fract(q);
    vec2 nearest = vec2(10);
    for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
            vec2 offset = vec2(x,y);
            vec2 seed = vec2(hash(vec3(cell+offset,1)),hash(vec3(cell+offset,5)));
            vec2 point = offset + .5 + .39*sin(6.283*seed + time*vec2(.9,1.15));
            float d = dot(point-local,point-local);
            nearest = vec2(min(nearest.x,d), min(nearest.y,max(nearest.x,d)));
        }
    }
    vec2 distances = sqrt(nearest);
    float edge = distances.y - distances.x;
    float focus = exp(-edge * (13.0 + 6.0*sin(q.x+q.y-time)));
    return caustic * focus * smoothstep(.0,.55,depth) * exp(-.28*depth)
        * smoothstep(.03,.42,sun.y) * max(dot(n,lightRay),.0);
}

vec3 albedo(uint m) {
    if (m == 1u) return vec3(.195,.365,.072);
    if (m == 2u) return vec3(.275,.145,.069);
    if (m == 3u) return vec3(.34,.36,.38);
    if (m == 4u) return vec3(.30,.156,.065);
    if (m == 5u) return vec3(.066,.245,.044);
    if (m == 7u) return vec3(.65,.69,.72);
    return vec3(.72,.56,.32);
}

uniform highp sampler2DArray tiles;
uniform highp sampler2DArray heights;
uniform float parallaxDepth;

// March into the relief until the view ray crosses the first visible surface.
vec2 parallaxUV(vec2 uv, vec3 ray, vec3 n, float layer, float lod, float distanceToEye) {
    float facing = max(.0, -dot(n,ray));
    float depth = parallaxDepth * (1.0-smoothstep(5.0,15.0,distanceToEye))
        * (1.0-smoothstep(1.0,2.5,lod)) * smoothstep(.04,.22,facing);
    if (layer == 6.0) depth *= .2;
    if (layer == 5.0 || layer == 7.0) depth *= .55;
    if (depth < .0001 || facing > .999) return uv;

    int steps = int(mix(24.0,7.0,facing));
    vec2 travel = face(ray,n) * depth / max(facing,.18);
    float previous = 1.0 - textureLod(heights,vec3(uv*.25,layer),lod).r;
    for (int i = 1; i <= 24; i++) {
        float t = float(i)/float(steps);
        vec2 sampleUV = uv + travel*t;
        float gap = 1.0 - textureLod(heights,vec3(sampleUV*.25,layer),lod).r - t;
        if (gap <= .0) {
            // Interpolate between the two samples bracketing the crossing.
            float back = -gap / max(previous-gap,.00001);
            return uv + travel*(t-back/float(steps));
        }
        previous = gap;
        if (i >= steps) break;
    }
    return uv;
}

vec3 fresnel(float cosine, vec3 f0) {
    return f0 + (1.0-f0)*pow(1.0-clamp(cosine,.0,1.0),5.0);
}

#include "lighting.glsl"

// GGX distribution with correlated Smith masking and Schlick Fresnel.
vec3 directLight(vec3 color, vec3 f0, float metal, float r, vec3 n, vec3 v) {
    vec3 h = normalize(v+sun+vec3(.00001));
    float nl = max(dot(n,sun),.0), nv = max(dot(n,v),.001);
    float nh = max(dot(n,h),.0);
    float a2 = r*r*r*r;
    float denominator = nh*nh*(a2-1.0)+1.0;
    float D = a2 / max(PI*denominator*denominator,.000001);
    float smithV = nl * sqrt(nv*nv*(1.0-a2)+a2);
    float smithL = nv * sqrt(nl*nl*(1.0-a2)+a2);
    float visibility = .5 / max(smithV+smithL,.0001);
    vec3 F = fresnel(dot(v,h),f0);
    vec3 diffuse = color * (1.0-F) * (1.0-metal) / PI;
    return (diffuse + specular*D*visibility*F) * nl;
}

vec3 shade(vec3 o, vec3 d, Hit hit) {
    vec3 p = o+d*hit.t, n = hit.normal, origin = p+n*.001;
    uint m = hit.material;
    vec2 faceUV = face(p,n);
    vec2 uv = faceUV;
    if (m == 1u && n.y < .5) {
        float fringe = .79 + .18*(hash(vec3(floor(uv.x*12.0),floor(p.y),1))-.5);
        if (n.y < -.5 || fract(p.y) < fringe) m = 2u;
    }
    // Ray hits can diverge across neighboring pixels. Estimate the footprint
    // from the full optical path instead of taking screen-space derivatives.
    float distanceToEye = length(o-eye) + hit.t;
    float footprint = 64.0 * distanceToEye * tan(radians(fov)*.5) / size.y;
    float lod = log2(max(.001,footprint) / sqrt(max(.12,abs(dot(n,d)))));
    float layer = m == 4u && abs(n.y) > .5 ? 7.0 : float(m-1u);
    vec3 bend = vec3(0);
    if (m == 5u) {
        vec3 offset = leafOffset(p);
        uv -= face(offset,n);
        bend = offset*1.45;
    } else if (m == 1u) {
        float breeze = windAt(p);
        float blade = sin(dot(p.xz,vec2(5.7,3.4)) - 4.0*clock);
        float tip = n.y > .5 ? 1.0 : smoothstep(.7,1.0,fract(p.y));
        vec2 lean = windAxis*breeze*tip*(.74+.26*blade);
        bend = vec3(lean.x,0,lean.y)*.21;
        uv -= face(bend,n)*.22;
    }
    uv = parallaxUV(uv,d,n,layer,lod,distanceToEye);
    vec4 tile = textureLod(tiles,vec3(uv*.25,layer),lod) - 128.0/255.0;
    float variation = tile.b * 1.6;
    vec3 tint = tile.a * vec3(.47,.035,-.36);
    vec3 color = albedo(m) * max(vec3(.15),1.0 + textureStrength*(variation+tint));
    vec3 tangent = abs(n.x) > .5 ? vec3(0,0,1) : vec3(1,0,0);
    vec3 bitangent = abs(n.y) > .5 ? vec3(0,0,1) : vec3(0,1,0);
    vec3 slope = tangent*tile.r + bitangent*tile.g;
    vec3 normal = normalize(n - slope*normalStrength*1.25 + bend - n*dot(n,bend));

    float metal = m == 7u ? metalness : .0;
    float baseRoughness = m == 7u ? .28 : m == 3u ? .68 : m == 5u ? .55 : .86;
    float r = clamp(baseRoughness*roughness + variation*.16,.14,1.0);
    vec3 f0 = mix(vec3(.04),color,metal);
    float visibility = dot(n,sun) > .0 ? sunVisibility(origin,distanceToEye) : .0;
    vec3 direct = directLight(color,f0,metal,r,normal,-d);
    direct += color * caustics(p,n) * .78;
    if (m == 5u && dot(n,sun) < .0) {
        visibility = sunVisibility(p-n*1.001,distanceToEye);
        direct = color*sss*.24*max(-dot(n,sun),.0);
    }

    float ambientVisibility = contactAO(origin,faceUV,tangent,bitangent);
    vec3 bounce = indirectDiffuse(origin,n,tangent,bitangent,distanceToEye);
    vec3 ambient = skyFill(n) + bounce;
    vec3 reflected = reflect(d,normal);
    vec3 environment = mix(sky(reflected),ambient,r*r);
    environment = mix(ambient*.48,environment,smoothstep(-.3,.22,reflected.y));
    vec3 F = fresnel(dot(-d,normal),f0);
    vec3 indirect = ambient*color*(1.0-metal)*(1.0-F) + environment*F*specular*(1.0-.65*r);
    return direct*sunlight()*visibility + indirect*ambientVisibility;
}
