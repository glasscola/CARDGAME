export const cabinetScale = 1.5;

export const machine = {
  width: 3.7, depth: 2.55, railHeight: 3.02, trayHeight: .62,
  bounds: {x: 1.51, z: .99},
  chute: {x: -1.31, z: .66, edgeX: -.75, edgeZ: .05, halfX: .55, halfZ: .60, captureY: .48},
  prizes: [
    {kind:'teddy',  variant:0,size:1.05,position:[-1.45,-.88],yaw:.17},
    {kind:'bunny',  variant:0,size:.94, position:[-.86,-.86], yaw:2.94},
    {kind:'kitten', variant:0,size:.94, position:[-.27,-.84], yaw:-.31},
    {kind:'teddy',  variant:1,size:1.09,position:[.28,-.81],  yaw:.21},
    {kind:'bunny',  variant:2,size:.91, position:[.88,-.86],  yaw:-2.88},
    {kind:'kitten', variant:1,size:1.04,position:[1.46,-.83], yaw:-.28},
    {kind:'kitten', variant:2,size:.86, position:[-1.49,-.33],yaw:2.80},
    {kind:'teddy',  variant:0,size:1.08,position:[-.85,-.17], yaw:-.19},
    {kind:'bunny',  variant:1,size:.96, position:[-.26,-.13], yaw:.18},
    {kind:'kitten', variant:1,size:.99, position:[.34,-.13],  yaw:-2.86},
    {kind:'teddy',  variant:2,size:1.05,position:[.91,-.08],  yaw:.33},
    {kind:'bunny',  variant:0,size:.95, position:[1.48,-.12], yaw:-.21},
    {kind:'teddy',  variant:1,size:1.10,position:[-.42,.59],  yaw:-.22},
    {kind:'bunny',  variant:2,size:1.02,position:[.19,.67],   yaw:.25},
    {kind:'teddy',  variant:0,size:1.13,position:[.85,.63],   yaw:.22},
    {kind:'kitten', variant:0,size:1.05,position:[1.46,.64],  yaw:-.34}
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
