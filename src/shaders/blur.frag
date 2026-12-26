#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D image;
uniform vec2 direction;
uniform int extract;
uniform float bloomThreshold;

void main() {
    vec3 color = vec3(0);
    float weight = 0.0;
    for (int i = -6; i <= 6; i++) {
        float w = exp(-float(i*i) / 14.0);
        vec3 sampleColor = texture(image, uv + direction * float(i)).rgb;
        if (extract == 1) sampleColor = max(sampleColor - bloomThreshold, 0.0);
        color += sampleColor * w;
        weight += w;
    }
    frag = vec4(color / weight, 1.0);
}
