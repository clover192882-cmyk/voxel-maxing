export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function sunDirection({ hour, latitude, declination }) {
  const angle = (hour - 12) * Math.PI / 12;
  const lat = latitude * Math.PI / 180;
  const tilt = declination * Math.PI / 180;
  const elevation = Math.cos(tilt) * Math.cos(angle);
  return [
    Math.cos(tilt) * Math.sin(angle),
    Math.sin(lat) * Math.sin(tilt) + Math.cos(lat) * elevation,
    Math.cos(lat) * Math.sin(tilt) - Math.sin(lat) * elevation,
  ];
}
