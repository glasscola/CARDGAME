// Starts the simulation in a worker so a phone draws one frame while it steps the next.
// ?inline, or a browser that cannot start a module worker, runs it on the main thread.
// Both give the same snapshots; only the worker's arrive one message later.
export async function connectSimulation(onSnapshot,{inline=false}={}) {
  if (!inline && typeof Worker!=='undefined') {
    try {
      return await startWorker(onSnapshot);
    } catch (error) {
      console.warn('Simulation worker did not start; running on the page',error);
    }
  }
  const {createSimulation} = await import('./simulation.js');
  const simulation = await createSimulation();
  return {
    worker:false,
    reset: async layout => simulation.reset(layout),
    tick({dt,direction,view,drop}) {
      simulation.input.direction[0] = direction[0];
      simulation.input.direction[1] = direction[1];
      simulation.input.view = view;
      if (drop) simulation.drop();
      onSnapshot(simulation.tick(dt));
    }
  };
}

function startWorker(onSnapshot) {
  const worker = new Worker(new URL('./sim-worker.js',import.meta.url),{type:'module'});
  let resetDone = null;
  return new Promise((resolve,reject)=>{
    worker.onerror = event => { event.preventDefault?.(); worker.terminate(); reject(new Error(event.message || 'worker error')); };
    worker.onmessage = ({data}) => {
      if (data.type==='ready') {
        worker.onerror = event => console.error('Simulation worker error',event.message);
        resolve({
          worker:true,
          reset: layout => new Promise(done=>{ resetDone = done; worker.postMessage({type:'reset',layout}); }),
          tick: message => worker.postMessage({type:'tick',...message})
        });
      } else if (data.type==='failed') {
        worker.terminate();
        reject(new Error(data.message));
      } else if (data.type==='tick') onSnapshot(data.snapshot);
      else if (data.type==='reset') { resetDone?.(data); resetDone = null; }
    };
  });
}
