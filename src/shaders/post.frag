#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D image, glow;
uniform float exposure, bloom, temperature, saturation, contrast, tint, vibrance, vignette, splitTone, aces;

vec3 toneMap(vec3 c) {
    c = mat3(.59719,.076,.0284, .35458,.90834,.13383, .04823,.01566,.83777) * c;
    c = (c*(c+.0245786)-.000090537) / (c*(.983729*c+.432951)+.238081);
    return mat3(1.60475,-.10208,-.00327, -.53108,1.10813,-.07276, -.07367,-.00605,1.07602) * c;
}

void main() {
    vec3 c = texture(image, uv).rgb + texture(glow, uv).rgb * bloom;
    c *= exp2(exposure) * vec3(1.0 + temperature*.22, 1.0 + tint*.15, 1.0 - temperature*.22);
    c = clamp(aces > .5 ? toneMap(c) : c, 0.0, 1.0);
    float luma = dot(c, vec3(.2126, .7152, .0722));
    float chroma = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    c = mix(vec3(luma), c, saturation + vibrance * (1.0 - chroma));
    c += splitTone * (pow(1.0-luma, 2.0)*vec3(-.03,.015,.05) + luma*luma*vec3(.09,.025,-.04));
    c *= 1.0 - vignette * clamp(dot(uv-.5, uv-.5)*2.0, 0.0, 1.0);
    c = clamp((c-.4)*contrast+.4, 0.0, 1.0);
    frag = vec4(mix(12.92*c, 1.055*pow(c, vec3(1.0/2.4))-.055, step(vec3(.0031308), c)), 1.0);
}
