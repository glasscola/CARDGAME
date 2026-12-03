export const cabinetScale = 2.25;
export const clawScale = cabinetScale/1.5;
export const railLength = 3.73;
const modeledRailMeters = 1.44;
export const metersPerUnit = modeledRailMeters/(railLength*cabinetScale);
export const gravity = 9.81/metersPerUnit;
export const loadScale = gravity/(9.81*clawScale*1.08);
export const impactScale = Math.sqrt(loadScale);

export const machine = {
  width: 3.7, depth: 2.55, railHeight: 3.02, trayHeight: .62,
  bounds: {x: 1.51, z: .99},
  chute: {x: -1.31, z: .66, edgeX: -.75, edgeZ: .05, halfX: .55, halfZ: .60, captureY: .48},
  views: [
    [0, 1.44, 6.45], [-5.92, 1.9, 1.5], [5.92, 1.9, 1.5], [0, 6.75, .75],
    // Claw camera: the stick keeps the front-view mapping.
    [0, 6.75, .75]
  ]
};

export const railHeight = machine.railHeight * cabinetScale;
export const enclosure = {
  sideX:1.92, frontZ:1.273, backZ:-1.266,
  glassBottom:.558, glassTop:3.095, roofBottom:3.23
};
export const returnRamp = {
  center:[machine.chute.x,.225,.775],
  size:[1.12,.045,1.48],
  slope:.237,
  opening:{center:machine.chute.x,width:1.14,bottom:.081,top:.542,front:1.42},
};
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

// Taller L-shaped lip supports the banked pile around the open chute.
export const chuteGuards = [
  {size:[.045,.48,1.22],position:[machine.chute.edgeX,machine.trayHeight+.24,.655]},
  {size:[1.11,.48,.045],position:[-1.305,machine.trayHeight+.24,machine.chute.edgeZ]}
];
