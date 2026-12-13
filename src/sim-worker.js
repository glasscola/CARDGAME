import {createSimulation} from './simulation.js';

// Runs the physics and the game rules off the main thread. The page sends one tick
// per frame and waits for its snapshot before sending the next, so ticks never queue.
const ready = createSimulation();
ready.then(()=>postMessage({type:'ready'}),error=>postMessage({type:'failed',message:String(error?.message ?? error)}));

const send = (message,snapshot) => postMessage({...message,snapshot},[snapshot.pose.buffer,snapshot.flex.buffer]);

onmessage = async ({data}) => {
  const simulation = await ready;
  if (data.type==='reset') {
    const {prizes,snapshot} = simulation.reset(data.layout);
    send({type:'reset',prizes},snapshot);
  } else if (data.type==='tick') {
    simulation.input.direction[0] = data.direction[0];
    simulation.input.direction[1] = data.direction[1];
    simulation.input.view = data.view;
    if (data.drop) simulation.drop();
    send({type:'tick'},simulation.tick(data.dt));
  }
};
