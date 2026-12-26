// An orthonormal disk around the sun. Opposite pairs keep the penumbra
// centered, including when the camera moves or the sample budget changes.
float sunVisibility(vec3 p, float distanceToEye) {
    if (sun.y <= .0) return .0;
    if (shadowSamples == 0) return 1.0;
    if (shadowSamples == 1 || shadowSoftness <= .0) return visible(p,sun,98.0);

    vec3 axis = abs(sun.z) < .95 ? vec3(0,0,1) : vec3(1,0,0);
    vec3 u = normalize(cross(sun,axis)), v = cross(u,sun);
    float farWeight = distanceLOD * smoothstep(30.0,55.0,distanceToEye);
    float amount = .0, weight = .0;
    for (int i = 0; i < 12; i++) {
        if (i >= shadowSamples) break;
        float w = i < 4 ? 1.0 : 1.0-farWeight;
        if (w <= .0) break;
        int pairIndex = i/2;
        float a = .39 + float(pairIndex)*2.39996323;
        float radius = sqrt((float(pairIndex)+.5)/float(shadowSamples/2));
        if (i == shadowSamples-1 && i%2 == 0) radius = .0;
        vec3 offset = (u*cos(a) + v*sin(a)) * (i%2 == 0 ? radius : -radius);
        vec3 direction = normalize(sun + offset*.042*shadowSoftness);
        amount += w*visible(p,direction,98.0);
        weight += w;
    }
    return amount / weight;
}

float occupancy(ivec3 cell) {
    uint m = block(cell);
    if (m == 0u) return .0;
    return m == 5u && alphaCutout > .5 ? leafOpacity*.55 : 1.0;
}

// Evaluate the three neighbors of each corner on the air side of the
// face. Interpolation keeps contact shading continuous across flat blocks.
float contactAO(vec3 origin, vec2 uv, vec3 tangent, vec3 bitangent) {
    if (ao <= .0) return 1.0;
    ivec3 cell = ivec3(floor(origin)), u = ivec3(tangent), v = ivec3(bitangent);
    vec4 sidesX = vec4(occupancy(cell-u),occupancy(cell+u),0,0).xyxy;
    vec4 sidesY = vec4(occupancy(cell-v),occupancy(cell+v),0,0).xxyy;
    vec4 diagonal = vec4(occupancy(cell-u-v),occupancy(cell+u-v),
                         occupancy(cell-u+v),occupancy(cell+u+v));
    vec4 corners = (sidesX + sidesY + max(diagonal,sidesX*sidesY))/3.0;
    vec2 f = fract(uv);
    vec2 row = mix(corners.xz,corners.yw,f.x);
    float blocked = mix(row.x,row.y,f.y);
    return exp(-1.45*ao*blocked);
}

vec3 skyFill(vec3 n) {
    vec3 zenith = diffuseSky();
    vec3 ground = zenith*vec3(.35,.23,.14);
    return skyAmbient * mix(ground,zenith,.5+.5*n.y);
}

// Cosine-weighted diffuse bounce. Evaluate incoming light at the secondary
// hit, including its visibility to the sun, before transferring its color.
vec3 indirectDiffuse(vec3 origin, vec3 n, vec3 u, vec3 v, float distanceToEye) {
    float fade = 1.0 - distanceLOD*smoothstep(28.0,55.0,distanceToEye);
    if (gi <= .0 || giSamples == 0 || fade <= .0) return vec3(0);
    vec3 sum = vec3(0);
    for (int i = 0; i < 12; i++) {
        if (i >= giSamples) break;
        int pairIndex = i/2;
        float a = .52 + float(pairIndex)*2.39996323;
        float r2 = (float(pairIndex)+.5)/float((giSamples+1)/2);
        if (i == giSamples-1 && i%2 == 0) r2 = .0;
        vec3 lateral = (cos(a)*u + sin(a)*v) * (i%2 == 0 ? 1.0 : -1.0);
        vec3 ray = n*sqrt(1.0-r2) + lateral*sqrt(r2);
        Hit h = trace(origin,ray,8.0);
        if (h.material == 0u) continue;
        vec3 p = origin + ray*h.t;
        vec3 incident = skyFill(h.normal);
        float nl = dot(h.normal,sun);
        if (nl > .0 && sun.y > .0) {
            float light = shadowSamples == 0 ? 1.0 : visible(p+h.normal*.001,sun,98.0);
            incident += sunlight()*(nl*light/PI);
        }
        uint m = h.material;
        if (m == 1u && h.normal.y < .5 && fract(p.y) < .79) m = 2u;
        float diffuse = m == 7u ? 1.0-metalness : 1.0;
        sum += incident*albedo(m)*diffuse*(1.0-smoothstep(1.0,8.0,h.t));
    }
    return sum * (gi*fade/float(giSamples));
}
