uniform vec2 windAxis, windTravel;
uniform float windSpeed, gusts;

// A broad moving front and smaller eddies share world coordinates across
// grass, foliage and water, including their reflections.
float windAt(vec3 p) {
    vec2 q = p.xz - 3.4*windTravel;
    float front = sin(dot(q,windAxis)*.62 + .55*sin(q.y*.53+p.y*.14));
    float eddy = sin(dot(q,vec2(.84,-.71)) + p.y*.43 - clock*.72);
    float pulse = .5 + .34*front + .16*eddy;
    return min(windSpeed,1.65) * mix(.62,.18+1.2*pulse*pulse,gusts);
}

vec3 leafOffset(vec3 p) {
    float phase = dot(p,vec3(1.73,.87,1.19)) - clock*3.1;
    float flutter = sin(phase);
    float sway = .084 + .038*flutter + .025*sin(.71*p.y-clock*1.75);
    return windAt(p)*vec3(windAxis.x*sway,.024*flutter,windAxis.y*sway);
}
