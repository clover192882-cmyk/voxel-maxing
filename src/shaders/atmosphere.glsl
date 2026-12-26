uniform vec2 layers[3];
uniform int cloudSamples, cloudLightSamples, shaftSamples;
uniform float cloudDensity, cloudScale, cloudDetail, coverage;
uniform float sunIntensity, multipleScatter, skyAmbient;
uniform vec3 skyTable[72], solarTransmission;
uniform float fog, falloff, fogBase, fogBrightness, shaftStrength;

float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    vec2 a = mix(vec2(hash(i), hash(i+vec3(0,0,1))),
                 vec2(hash(i+vec3(1,0,0)), hash(i+vec3(1,0,1))), f.x);
    vec2 b = mix(vec2(hash(i+vec3(0,1,0)), hash(i+vec3(0,1,1))),
                 vec2(hash(i+vec3(1,1,0)), hash(i+vec3(1,1,1))), f.x);
    vec2 z = mix(a, b, f.y);
    return mix(z.x, z.y, f.z);
}

float day() { return smoothstep(-.15, .15, sun.y); }

vec3 sunlight() {
    return solarTransmission * vec3(4.6,4.7,4.85) * sunIntensity * smoothstep(-.006,.009,sun.y);
}

vec3 scattering(float elevation, float mu) {
    float coordinate = sqrt(clamp(elevation,.0,1.0))*23.0;
    int i = min(22,int(coordinate));
    float t = coordinate-float(i);
    vec3 air = mix(skyTable[i],skyTable[i+1],t);
    vec3 mist = mix(skyTable[24+i],skyTable[25+i],t);
    vec3 diffuse = mix(skyTable[48+i],skyTable[49+i],t);
    float rayleigh = .75*(1.0+mu*mu);
    const float g = .76;
    float mie = (1.0-g*g)/pow(max(.001,1.0+g*g-2.0*g*mu),1.5);
    return 1.55*sunIntensity*(air*rayleigh + mist*mie + diffuse*multipleScatter);
}

vec3 diffuseSky() {
    return vec3(.012,.018,.032) + scattering(.5,.5)*vec3(1.55,1.15,.91);
}

vec3 sky(vec3 d) {
    float mu = clamp(dot(d,sun),-1.0,1.0);
    vec3 radiance = scattering(d.y,mu) + vec3(.007,.014,.037)*(1.0-day());
    return radiance + smoothstep(.9998,.99994,mu)*sunlight()*6.0;
}

// Large patches control open sky. Fine noise only shapes edges within a patch.
float cloudField(vec3 p, int k) {
    vec2 bounds = layers[k] / cloudScale;
    float h = (p.y-bounds.x)/(bounds.y-bounds.x);
    if (h <= .0 || h >= 1.0) return .0;
    vec3 q = p * vec3(.069,.094,.069);
    q.xz -= windTravel*(.014+.006*float(k));
    q.y += float(k)*17.0;
    if (k == 2) q *= vec3(.32,1.7,1.65);
    float patchiness = noise(vec3(q.xz*.45, 2.5+float(k)));
    float threshold = .88 - coverage*.87 + .047*float(k);
    float field = .54*patchiness + .46*noise(q);
    if (field + .14*cloudDetail < threshold) return .0;
    field += cloudDetail * (.19*(noise(q*2.7)-.5) + .08*(noise(q*6.0)-.5));
    float envelope = smoothstep(.0,.18,h) * (1.0-smoothstep(.52,1.0,h));
    return envelope * smoothstep(threshold, threshold+.19, field)
        * cloudDensity * (k == 0 ? 1.0 : k == 1 ? .44 : .19);
}

vec3 clouds(vec3 o, vec3 d) {
    vec3 background = sky(d);
    if (abs(d.y) < .001 || cloudSamples == 0 || coverage <= .0 || cloudDensity <= .0) return background;
    vec3 color = vec3(0);
    vec3 ambient = diffuseSky()*1.12;
    float transmittance = 1.0;
    for (int layer = 0; layer < 3; layer++) {
        int k = d.y > .0 ? layer : 2-layer;
        vec2 span = (layers[k]/cloudScale - o.y) / d.y;
        float lo = max(.0, min(span.x, span.y)), hi = min(600.0, max(span.x, span.y));
        if (hi <= lo) continue;
        float stepLength = (hi-lo)/float(cloudSamples);
        for (int i = 0; i < 96; i++) {
            if (i >= cloudSamples || transmittance < .015) break;
            vec3 p = o + d*(lo+(float(i)+.5)*stepLength);
            float density = cloudField(p,k);
            if (density < .004) continue;
            float shadow = .0;
            for (int j = 0; j < 8; j++) {
                if (j >= cloudLightSamples) break;
                float l = (float(j)+.5)*10.0/float(cloudLightSamples);
                shadow += cloudField(p + sun*l,k) / float(cloudLightSamples);
            }
            float alpha = 1.0 - exp(-density*min(stepLength,6.0)*.24);
            vec3 direct = sunlight() * (.27+.13*pow(max(dot(d,sun),.0),6.0)) * exp(-shadow*2.4);
            color += transmittance * alpha * mix(ambient+direct, background, smoothstep(120.0,540.0,length(p-o)));
            transmittance *= 1.0 - alpha;
        }
    }
    float horizonFade = smoothstep(.025,.19,abs(d.y));
    return mix(background, color + transmittance * background, horizonFade);
}

vec3 aerialPerspective(vec3 color, vec3 o, vec3 d, float distanceToSurface) {
    float x = clamp(falloff*d.y*distanceToSurface, -30.0, 30.0);
    float density = fog * exp(clamp(-falloff*(o.y-fogBase), -30.0, 10.0));
    float depth = density * distanceToSurface * (abs(x) < .001 ? 1.0 : (1.0-exp(-x))/x);
    vec3 haze = (vec3(.014,.022,.048) + scattering(.12,clamp(dot(d,sun),-.9,.88))) * fogBrightness;
    color = mix(haze, color, exp(-min(depth,40.0)));

    if (sun.y <= .0 || shaftSamples == 0 || shaftStrength <= .0) return color;
    float T = 1.0, scatter = .0, ds = min(distanceToSurface,50.0) / float(shaftSamples);
    for (int i = 0; i < 32; i++) {
        if (i >= shaftSamples) break;
        vec3 p = o + d*(float(i)+.5)*ds;
        float rho = .005 + fog*exp(clamp(-falloff*(p.y-fogBase),-20.0,3.0));
        float alpha = 1.0-exp(-rho*ds);
        scatter += T*alpha*visible(p,sun,60.0);
        T *= 1.0-alpha;
    }
    float phase = .10/pow(max(.15,1.4-1.27*dot(d,sun)),1.2);
    return color + shaftStrength*sunlight()*scatter*phase;
}
