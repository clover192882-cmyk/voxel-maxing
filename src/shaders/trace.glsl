uniform highp usampler3D world;
uniform float alphaCutout, leafOpacity;

struct Hit { uint material; float t; vec3 normal; };

float hash(vec3 p) {
    p = fract(p * .1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
}

vec2 face(vec3 p, vec3 n) {
    return abs(n.y) > .5 ? p.xz : abs(n.x) > .5 ? p.zy : p.xy;
}

uint voxelData(ivec3 p) {
    if (any(lessThan(p, ivec3(0))) || any(greaterThanEqual(p, textureSize(world, 0).xzy))) return 0u;
    return texelFetch(world, p.xzy, 0).r;
}

uint block(ivec3 p) {
    return voxelData(p) & 7u;
}

// Advance to the next voxel boundary. Parallel axes never win the comparison.
Hit traverse(vec3 origin, vec3 ray, float limit, bool lighting, out float transmission) {
    transmission = 1.0;
    ivec3 cell = ivec3(floor(origin));
    ivec3 stride = ivec3(sign(ray));
    ivec3 extent = textureSize(world, 0).xzy;
    vec3 delta = 1.0 / max(abs(ray), vec3(1e-7));
    vec3 next = (0.5 + sign(ray) * (0.5 - fract(origin))) * delta;
    float t = 0.0;
    vec3 n = vec3(0, 1, 0);
    for (int i = 0; i < 420; i++) {
        if (t > limit) break;
        uint packedCell = voxelData(cell);
        uint m = packedCell & 7u;
        int mask = int(packedCell >> 3u);
        if (mask > 0) {
            // Jump over interior crossings only. Leave tied edge/corner
            // crossings to the ordinary DDA so face normals stay consistent.
            ivec3 local = cell & ivec3(mask);
            // Flip the local coordinate on positive axes to count cells ahead.
            ivec3 remaining = local ^ (max(stride,ivec3(0))*mask);
            vec3 exitTimes = next + vec3(remaining)*delta;
            float leave = min(exitTimes.x,min(exitTimes.y,exitTimes.z));
            if (leave > limit) break;
            vec3 crossings = ceil((leave-next)/delta - .00001);
            ivec3 skip = clamp(ivec3(crossings),ivec3(0),remaining);
            cell += stride*skip;
            next += vec3(skip)*delta;
        }
        // Integrate leaf coverage for light rays so tiny holes don't cast flickering dots.
        if (lighting && m == 5u && alphaCutout > .5) {
            transmission *= 1.0 - leafOpacity;
            if (transmission < .005) return Hit(m, t, n);
        } else if (m != 0u && (m != 5u || alphaCutout < .5 ||
            hash(vec3(floor(face(origin + ray*t - leafOffset(origin + ray*t), n)*12.0), 3)) < leafOpacity)) {
            return Hit(m, t, n);
        }
        int axis = next.x < next.y ? 0 : 1;
        if (next.z < next[axis]) axis = 2;
        t = next[axis];
        next[axis] += delta[axis];
        cell[axis] += stride[axis];
        if (cell[axis] < 0 && stride[axis] < 0 || cell[axis] >= extent[axis] && stride[axis] > 0) break;
        n = vec3(0);
        n[axis] = -float(stride[axis]);
    }
    return Hit(0u, limit, vec3(0, 1, 0));
}

Hit trace(vec3 origin, vec3 ray, float limit) {
    float unused;
    return traverse(origin, ray, limit, false, unused);
}

float visible(vec3 p, vec3 d, float limit) {
    float transmission;
    Hit hit = traverse(p, d, limit, true, transmission);
    return hit.material == 0u ? transmission : 0.0;
}
