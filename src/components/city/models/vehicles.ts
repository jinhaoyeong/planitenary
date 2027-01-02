import { around, ring, soft, TAU, type Builder, type Kit, type P2, type P3 } from '../kit';

// Street scale. Length = 1, nose toward +X. Only the white paint picks up the
// instance colour. Reflective trim, tyres and windows keep their own colours.
const paint = '#ffffff';
const trim = '#242936';
const chrome = '#c4d0da';
const glass = '#41637e';
const sides = [-1, 1] as const;
const outline = (rear: number, front: number, width: number, r: number): P2[] =>
  soft(front - rear, width, r, 2).map(([x, z]) => [x + (front + rear) / 2, z]);

// Recessed dark arches, chamfered tyre shoulders, turned alloy rims and spokes.
// The flat spokes only need a front face. Each hub faces out along local +Y.
function wheels(k: Kit, axle: number, width: number, radius: number) {
  for (const x of [-axle, axle]) for (const side of sides) {
    const arch = (angle: number, r: number): P3 => [
      x + radius * r * Math.cos(angle), radius * (1 + r * Math.sin(angle)), side * (width + 0.001),
    ];
    k.use('skin', '#151721');
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * i / 8, b = Math.PI * (i + 1) / 8;
      const face = [arch(a, 0.85), arch(a, 1.13), arch(b, 1.13), arch(b, 0.85)];
      k.face(side === 1 ? face : face.reverse());
    }
    k.lean(x, radius, side * width, [side * Math.PI / 2, 0, 0], radius, (w) => {
      // Only the tyre needs an inside wall. The outer shield, rim and spokes
      // are concentric faces so the details cost very little at this scale.
      w.use('skin', '#292b31').lathe(0, 0, [[1, -0.52], [1, 0.09], [0.91, 0.16]], 16);
      w.use('metal', chrome).sheet(14, 1, (s, t) => {
        const r = 0.59 + 0.13 * t;
        return [r * Math.cos(s * TAU), 0.19 - t * 0.025, r * Math.sin(s * TAU)];
      });
      w.use('skin', trim).lid(ring(14, 0.61, 0), 0.18);
      w.use('metal', '#ecf4f8');
      around(6, (a, b) => {
        const point = (r: number, offset: number): P3 => [r * a - offset * b, 0.21, r * b + offset * a];
        w.face([point(0.08, 0.06), point(0.64, 0.14), point(0.64, -0.09), point(0.08, -0.06)]);
      });
      w.lid(ring(8, 0.21), 0.23);
    });
  }
}

const automobile = (high: boolean): Builder => (k) => {
  const belt = high ? 0.243 : 0.217;
  const roof = high ? 0.366 : 0.316;
  const rear = high ? -0.45 : -0.375;
  const pillar = high ? -0.37 : -0.202;
  const front = high ? 0.246 : 0.232;
  const screen = high ? 0.11 : 0.076;
  const width = high ? 0.211 : 0.202;
  const sill = width - 0.016;
  const top = high ? 0.16 : 0.147;
  // The sill, bulged flanks, shoulder crease and hood shrink independently.
  k.use('skin', trim).stack([
    [outline(-0.47, 0.472, width * 1.83, 0.043), 0.064],
    [outline(-0.49, 0.493, width * 1.96, 0.045), 0.094],
  ]);
  k.use('plain', paint).stack([
    [outline(-0.488, 0.49, width * 1.97, 0.045), 0.083],
    [outline(-0.495, 0.495, width * 2, 0.052), 0.126],
    [outline(-0.495, 0.492, width * 2, 0.054), belt - 0.033],
    [outline(-0.485, 0.461, width * 1.97, 0.06), belt - 0.015],
    [outline(-0.466, front + 0.014, sill * 2, 0.045), belt],
  ]);
  wheels(k, 0.305, width, high ? 0.087 : 0.079);

  // Windscreens and side windows share one tapered cabin. Trim along the
  // shoulders, roof, A/B/C pillars and quarter lights follow its exact slope.
  k.use('metal', glass).stack([
    [outline(rear, front, sill * 2, 0.035), belt],
    [outline(pillar, screen, top * 2, 0.029), roof],
  ], 0, 0, false, true);
  k.use('plain', paint).stack([
    [outline(pillar - 0.005, screen + 0.004, top * 2 + 0.007, 0.03), roof - 0.002],
    [outline(pillar + 0.038, screen - 0.029, top * 1.77, 0.04), roof + 0.013],
  ]);
  if (high) k.use('metal', glass).lid(soft(0.232, 0.18, 0.017, 2), roof + 0.014, -0.09);
  for (const s of sides) {
    const panel = (a: number, b: number, c: number, d: number) => {
      const corners: P3[] = [[a, belt, s * (sill + 0.002)], [b, belt, s * (sill + 0.002)],
        [c, roof, s * (top + 0.002)], [d, roof, s * (top + 0.002)]];
      k.face(s === 1 ? corners : corners.reverse());
    };
    k.use('plain', paint);
    panel(rear + 0.007, rear + 0.071, pillar + 0.048, pillar + 0.006);
    panel(front - 0.046, front - 0.005, screen - 0.005, screen - 0.046);
    k.use('skin', trim);
    panel(-0.048, -0.025, -0.041, -0.064);
    if (high) {
      panel(-0.259, -0.244, -0.23, -0.246);
      k.use('metal', chrome).block(-0.13, roof + 0.01, s * 0.125, 0.35, 0.012, 0.012);
    }
    k.use('metal', chrome).block((rear + front) / 2, belt - 0.003, s * sill, front - rear - 0.042, 0.006, 0.007);
    // Door seams, flush handles, and mirrors mounted just below the glass.
    for (const x of [-0.036, 0.186]) {
      k.use('skin', '#50515b').block(x, 0.094, s * width, 0.003, belt - 0.115, 0.002);
    }
    for (const x of [-0.21, 0.014]) {
      k.use('metal', chrome).block(x, belt - 0.044, s * (width + 0.001), 0.044, 0.009, 0.006);
    }
    k.use('skin', trim).block(0.146, belt - 0.004, s * (width + 0.002), 0.023, 0.013, 0.048);
    k.use('plain', paint).stack([[soft(0.044, 0.048, 0.012, 1), belt + 0.006],
      [soft(0.038, 0.041, 0.012, 1), belt + 0.032]], 0.146, s * (width + 0.027));
    k.use('metal', chrome).block(0.124, belt + 0.011, s * (width + 0.027), 0.005, 0.016, 0.035);

    // Swept light clusters. lampsOf uses red and amber plus the sign of Z.
    const lampY = belt - 0.07;
    k.use('metal', trim).block(0.486, lampY, s * 0.137, 0.016, 0.038, 0.083, s * 0.19);
    k.use('lamp', '#fff4d8').block(0.496, lampY + 0.012, s * 0.134, 0.009, 0.018, 0.068, s * 0.19);
    k.use('lamp', '#ff3830').block(-0.489, lampY + 0.009, s * 0.128, 0.017, 0.031, 0.091, -s * 0.17);
    for (const end of sides) {
      k.use('lamp', '#ffa21f').block(end * 0.473, lampY + 0.011, s * (width - 0.018), 0.026, 0.02, 0.021);
    }
    k.use('skin', trim).block(0.479, 0.095, s * 0.14, 0.022, 0.027, 0.059, s * 0.26);
  }
  // Dark grille with chrome bars, registration plates and centre brake strip.
  k.use('skin', '#191e27').block(0.493, 0.096, 0, 0.012, belt - 0.13, 0.173);
  for (let i = 0; i < 3; i++) k.use('metal', chrome).block(0.5, belt - 0.047 - 0.014 * i, 0, 0.003, 0.004, 0.169);
  k.use('metal', chrome).block(0.503, belt - 0.072, 0, 0.007, 0.025, 0.028);
  k.use('skin', '#eae8da').block(0.501, 0.102, 0, 0.007, 0.029, 0.089).block(-0.496, 0.125, 0, 0.006, 0.03, 0.09);
  k.use('lamp', '#fa3630').block(-0.489, belt - 0.029, 0, 0.009, 0.009, 0.104);
};

export const sedan = automobile(false);
export const crossover = automobile(true);

export const cityBus: Builder = (k) => {
  k.use('plain', paint).stack([
    [outline(-0.49, 0.49, 0.246, 0.027), 0.036],
    [outline(-0.497, 0.497, 0.264, 0.029), 0.065],
    [outline(-0.497, 0.497, 0.264, 0.029), 0.142],
  ]);
  k.use('metal', '#263649').stack([
    [outline(-0.497, 0.497, 0.264, 0.029), 0.142],
    [outline(-0.495, 0.482, 0.264, 0.029), 0.274],
  ], 0, 0, true, true);
  k.use('plain', paint).stack([
    [outline(-0.497, 0.485, 0.266, 0.031), 0.274],
    [outline(-0.488, 0.478, 0.25, 0.023), 0.293],
  ]);
  wheels(k, 0.32, 0.132, 0.053);
  // Roof-mounted heat exchanger with vents and emergency escape panels.
  k.use('skin', '#d6dce0').stack([[soft(0.356, 0.191, 0.018), 0.293], [soft(0.307, 0.162, 0.018), 0.321]], -0.088);
  for (const x of [-0.377, 0.286]) k.block(x, 0.293, 0, 0.111, 0.008, 0.135);
  for (let i = 0; i < 5; i++) k.use('metal', trim).block(-0.194 + i * 0.026, 0.32, 0, 0.015, 0.004, 0.119);

  for (const s of sides) {
    k.use('skin', '#f3e4cf').block(0, 0.115, s * 0.132, 0.934, 0.019, 0.004);
    for (let i = 0; i < 8; i++) {
      const x = -0.406 + i * 0.117;
      k.use('metal', glass).block(x, 0.155, s * 0.132, 0.106, 0.1, 0.005);
    }
    for (const x of [-0.055, 0.412]) {
      k.use('skin', trim).block(x, 0.038, s * 0.135, 0.117, 0.226, 0.005);
      for (const door of sides) k.use('metal', glass).block(x + 0.027 * door, 0.056, s * 0.139, 0.044, 0.189, 0.005);
    }
    k.use('skin', trim).block(0.451, 0.242, s * 0.142, 0.015, 0.009, 0.061).block(0.45, 0.192, s * 0.167, 0.022, 0.053, 0.016);
    k.use('lamp', '#fff4d8').block(0.497, 0.079, s * 0.081, 0.009, 0.024, 0.043);
    k.use('lamp', '#ff3930').block(-0.497, 0.069, s * 0.09, 0.009, 0.055, 0.025);
    for (const end of sides) k.use('lamp', '#ffa21f').block(end * 0.487, 0.091, s * 0.119, 0.013, 0.019, 0.017);
  }
  k.use('skin', trim).block(0.488, 0.226, 0, 0.009, 0.045, 0.211).block(0.495, 0.062, 0, 0.008, 0.035, 0.107);
  // A glowing route number 7 and an amber destination board.
  k.use('lamp', '#ffce81').block(0.495, 0.252, 0.078, 0.003, 0.005, 0.022)
    .block(0.495, 0.235, 0.07, 0.003, 0.02, 0.005)
    .block(0.495, 0.247, -0.019, 0.003, 0.006, 0.121)
    .block(0.495, 0.236, -0.004, 0.003, 0.004, 0.091);
  k.use('skin', '#eae8da').block(0.499, 0.066, 0, 0.005, 0.021, 0.071).block(-0.498, 0.061, 0, 0.005, 0.021, 0.071);
};
