export const cabinetScale = 1.5;

export const machine = {
  width: 3.7, depth: 2.55, railHeight: 3.02, trayHeight: .62,
  bounds: {x: 1.51, z: .99},
  chute: {x: -1.31, z: .66, edgeX: -.75, edgeZ: .05, halfX: .55, halfZ: .60, captureY: .48},
  boxes: [
    {position: [-1.32,-.63], angle: .12},
    {position: [-.47,-.62], angle: -.15},
    {position: [.40,-.64], angle: .10},
    {position: [1.25,-.65], angle: -.12},
    {position: [.03,.50], angle: -.20},
    {position: [1.09,.55], angle: .17}
  ],
  views: [
    [1.38, 1.44, 6.30], [-5.92, 1.9, 1.5], [5.92, 1.9, 1.5], [0, 6.75, .75]
  ]
};

export const railHeight = machine.railHeight * cabinetScale;
export const chute = {
  x: machine.chute.x * cabinetScale,
  z: machine.chute.z * cabinetScale,
  halfX: machine.chute.halfX * cabinetScale,
  halfZ: machine.chute.halfZ * cabinetScale,
  captureY: machine.chute.captureY * cabinetScale
};

export const trayPanels = [
  {minX:-1.86,maxX:1.86,minZ:-1.255,maxZ:machine.chute.edgeZ},
  {minX:machine.chute.edgeX,maxX:1.86,minZ:machine.chute.edgeZ,maxZ:1.255}
];

// Low L-shaped lip on the two sides of the open chute facing the prizes.
export const chuteGuards = [
  {size:[.036,.29,1.22],position:[machine.chute.edgeX,.765,.655]},
  {size:[1.11,.29,.036],position:[-1.305,.765,machine.chute.edgeZ]}
];
