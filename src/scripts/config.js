// Each setting defines its label, minimum, maximum, step and initial value.
export const groups = {
  'Performance': {
    resolution: ["Render scale", 0.25, 1, 0.05, 0.35],
    targetFPS: ["Target FPS", 20, 60, 5, 30],
    viewDistance: ["View distance", 40, 300, 10, 300],
    fov: ["Vertical FOV", 40, 100, 1, 70],
    distanceLOD: ["Distance sampling reduction", 0, 1, 1, 1],
  },
  'Sun and atmosphere': {
    hour: ["Solar time", 0, 24, 0.01, 8.3],
    cycleSpeed: ["Time cycle speed", 0, 0.2, 0.005, 0.035],
    latitude: ["Latitude", -89, 89, 1, 3],
    declination: ["Solar declination", -23.44, 23.44, 0.01, 0],
    atmosphere: ["Atmospheric scattering", 0, 2, 0.05, 1],
    sunIntensity: ["Sun intensity", 0, 3, 0.05, 1],
    multipleScatter: ["Multiple scattering", 0, 2, 0.05, 1],
    skyAmbient: ["Sky ambient", 0, 2, 0.05, 1],
  },
  'Wind': {
    windSpeed: ["Wind speed", 0, 4, 0.1, 1],
    windDirection: ["Direction (degrees)", 0, 360, 1, 35],
    gusts: ["Gust strength", 0, 1, 0.05, 0.65],
  },
  'Volumetric clouds': {
    coverage: ["Coverage", 0, 1, 0.01, 0.29],
    cloudScale: ["Meters per atmospheric block", 50, 300, 10, 100],
    cloudSamples: ["View samples", 0, 96, 1, 8],
    cloudLightSamples: ["Light samples", 0, 8, 1, 1],
    cloudDensity: ["Density", 0, 3, 0.01, 0.82],
    cloudDetail: ["Noise detail", 0, 2, 0.01, 0.82],
  },
  'Cloud altitudes (meters)': {
    lowBase: ["Cumulus base", 0, 2500, 50, 1900],
    lowTop: ["Cumulus top", 100, 5000, 50, 3500],
    midBase: ["Altocumulus base", 2000, 6000, 100, 3000],
    midTop: ["Altocumulus top", 3000, 9000, 100, 6500],
    highBase: ["Cirrus base", 5000, 12000, 100, 8000],
    highTop: ["Cirrus top", 6000, 18000, 100, 12000],
  },
  'Fog and sun rays': {
    fog: ["Height fog density", 0, 0.2, 0.001, 0.008],
    falloff: ["Height falloff", 0.03, 0.6, 0.01, 0.19],
    fogBase: ["Fog base height", 0, 30, 0.5, 6],
    fogBrightness: ["Fog brightness", 0, 2, 0.05, 1],
    shaftSamples: ["Sun ray samples", 0, 32, 1, 4],
    shaftStrength: ["Sun ray intensity", 0, 3, 0.01, 0.72],
  },
  'Materials and lighting': {
    normalStrength: ["Normal map strength", 0, 2, 0.01, 0.32],
    parallaxDepth: ["Parallax depth", 0, 0.12, 0.005, 0.055],
    textureStrength: ["Texture detail", 0, 1, 0.05, 0.7],
    roughness: ["Roughness multiplier", 0.1, 2, 0.05, 1],
    metalness: ["Metallic response", 0, 1, 0.05, 1],
    specular: ["Specular intensity", 0, 2, 0.05, 1],
    shadowSamples: ["Shadow samples", 0, 12, 1, 4],
    shadowSoftness: ["Shadow softness", 0, 2, 0.05, 0.5],
    giSamples: ["Bounce samples", 0, 12, 1, 4],
    ao: ["Ambient occlusion", 0, 2, 0.05, 1],
    gi: ["Global illumination", 0, 2, 0.05, 1],
    sss: ["Leaf subsurface scattering", 0, 2, 0.05, 1],
    leafOpacity: ["Leaf opacity", 0.1, 1, 0.01, 0.91],
    alphaCutout: ["Leaf alpha cutout", 0, 1, 1, 1],
  },
  'Water': {
    reflection: ["Reflection strength", 0, 1, 0.05, 1],
    refraction: ["Refraction strength", 0, 1, 0.05, 1],
    wave: ["Wave strength", 0, 2, 0.05, 1],
    caustic: ["Caustics", 0, 2, 0.05, 0.5],
    waterAbsorption: ["Water absorption", 0, 3, 0.05, 1],
    waterSpecular: ["Water highlights", 0, 2, 0.05, 1],
  },
  'Post processing': {
    exposure: ["Exposure EV", -3, 3, 0.05, 0.2],
    temperature: ["Temperature", -1, 1, 0.05, 0.05],
    tint: ["Tint", -1, 1, 0.05, 0],
    saturation: ["Saturation", 0, 2, 0.01, 1.08],
    contrast: ["Contrast", 0.5, 1.6, 0.01, 1.02],
    vibrance: ["Vibrance", 0, 1, 0.05, 0],
    bloom: ["Bloom intensity", 0, 2, 0.05, 0.25],
    bloomThreshold: ["Bloom threshold", 0, 3, 0.05, 0.8],
    bloomRadius: ["Bloom radius", 0.25, 3, 0.05, 1],
    vignette: ["Vignette", 0, 1, 0.05, 0],
    splitTone: ["Split toning", 0, 1, 0.05, 0],
    aces: ["ACES tone mapping", 0, 1, 1, 1],
  },
};

export const presets = {
  Low: { resolution: 0.35, cloudSamples: 8, cloudLightSamples: 1, shadowSamples: 4, giSamples: 4, shaftSamples: 4 },
  Medium: { resolution: 0.55, cloudSamples: 16, cloudLightSamples: 2, shadowSamples: 6, giSamples: 6, shaftSamples: 8 },
  High: { resolution: 0.75, cloudSamples: 32, cloudLightSamples: 4, shadowSamples: 8, giSamples: 8, shaftSamples: 16 },
  Ultra: { resolution: 1, cloudSamples: 64, cloudLightSamples: 5, shadowSamples: 12, giSamples: 12, shaftSamples: 24 },
};

export const defaults = Object.freeze(Object.fromEntries(
  Object.values(groups).flatMap(group =>
    Object.entries(group).map(([key, definition]) => [key, definition[4]])
  )
));
