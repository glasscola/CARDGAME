export const machine = {
  width: 3.7, depth: 2.55, railHeight: 3.02, trayHeight: .62,
  rodHeight: 1.1, rods: [-.31, .31], rodCenterX: .53, rodLength: 2.59,
  bounds: {x: 1.51, z: .99},
  chute: {x: -1.34, z: .72, halfX: .47, halfZ: .46, captureHeight: .44},
  boxes: [
    {position: [-.51, 1.33, .02], angle: .1},
    {position: [.39, 1.33, -.03], angle: -.095}
  ],
  views: [
    [3.8, 2.65, 6.6], [-6.5, 2.65, 2.0], [6.5, 2.65, 2.0], [0, 7.7, .55]
  ]
};
