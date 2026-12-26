// Integrate movement so changing speed or direction never teleports clouds.
export function createWind() {
  let clock = 0, x = 0, z = 0;
  return (seconds, { windSpeed, windDirection }) => {
    const angle = windDirection * Math.PI / 180;
    const direction = [Math.cos(angle), Math.sin(angle)];
    const dt = Math.min(seconds, .1) * windSpeed;
    clock += dt;
    x += direction[0] * dt;
    z += direction[1] * dt;
    return { clock, windAxis: direction, windTravel: [x, z] };
  };
}
