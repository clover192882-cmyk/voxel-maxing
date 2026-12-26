uniform float reflection, refraction, wave, waterAbsorption, waterSpecular;

vec3 waterNormal(vec3 p) {
    vec2 crosswind = vec2(-windAxis.y,windAxis.x);
    float along = dot(p.xz,windAxis), across = dot(p.xz,crosswind);
    vec2 ripple = windAxis*cos(along*2.3-clock*2.1+.45*sin(across));
    ripple += .55*crosswind*sin(across*3.4+along*1.7-clock*1.6);
    ripple *= .28+1.1*windAt(p);
    return normalize(vec3(ripple.x*.04*wave,1,ripple.y*.04*wave));
}

vec3 waterColor(vec3 p, vec3 d, vec3 n, vec3 surface, vec3 bed, float depth) {
    vec3 reflected = reflect(d,n);
    vec3 deep = vec3(.015,.105,.13) * (.08+.92*day());
    vec3 absorption = exp(-vec3(.29,.109,.072)*depth*waterAbsorption);
    vec3 through = depth > .0 ? mix(deep,bed,absorption*refraction) : deep;
    float fresnelWeight = fresnel(dot(-d,n),vec3(.0204)).x;
    float glint = pow(max(dot(reflected,sun),.0),220.0);
    if (glint > .0001) glint *= sunVisibility(p+n*.001,length(p-eye));
    return mix(through,surface,reflection*fresnelWeight)
        + waterSpecular * sunlight() * glint;
}
