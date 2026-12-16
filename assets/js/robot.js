import * as T from '../vendor/three.module.min.js';

const vec = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const offsets = {
  head:  [0,.226,0],
  left:  [.045,.046,-.225],
  right: [.045,.046,.225],
  torso: [0,.075,0],
  legs:  [0,-.012,0]
};

export async function createViewer(canvas, reduced) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:false});
  const url = new URL('../models/origin.glb',import.meta.url);
  const loader = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
  const {scene:model} = await loader.loadAsync(url.href);
  const scene = new T.Scene();
  scene.add(model);
  const camera = new T.PerspectiveCamera(35,4/3,.016,22);
  const robot = Object.entries(offsets).map(([key,delta]) => ({part:scene.getObjectByName('cell_'+key),delta}));
  const plant = scene.getObjectByName('cell_plant');
  scene.traverse(m => {
    if (!m.isMesh) return;
    m.castShadow = m.receiveShadow = true;
    m.material.side = T.DoubleSide;
    if (m.material.name === 'panel') m.material.emissiveIntensity = 1.3;
  });
  // The camera stays in front of the fixtures until the back wall is cut away.
  const env = new T.RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(env,.025).texture;
  env.dispose();
  pmrem.dispose();
  scene.environmentIntensity = .83;
  const key = new T.DirectionalLight(0xfff8ee,2.24);
  key.position.set(1.94,2.05,1.05);
  key.target.position.y = .67;
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-1.7,right:1.7,top:1.7,bottom:-1.7,near:.05,far:6});
  key.shadow.normalBias = .001;
  key.shadow.bias = -.00025;
  const edge = new T.DirectionalLight(0xafdfff,1.89);
  edge.position.set(-2,2.7,1);
  scene.add(key,key.target,edge,new T.HemisphereLight(0xe6f5ff,0xdbe7f2,.66));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.01;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  scene.fog = new T.FogExp2(0xc5d6db,.059);
  scene.background = new T.Color(0xcbdae0);

  const home = {angle:.46,elevation:.15,scale:1};
  const orbit = {...home};
  let current=0, target=0, drag=null, shown=false, frame=0;
  const showFrame = () => {
    if (shown && !frame) frame=requestAnimationFrame(render);
  };
  let last=0, previous=-1;
  function render(now) {
    frame=0;
    if (!shown) return;
    if (reduced.matches || Math.abs(current-target)<.001) current=target;
    else current += (target-current)*(1-Math.exp(-Math.min(now-last,260)/220));
    last=now;
    robot.forEach(({part,delta}) => part.position.fromArray(delta).multiplyScalar(current));
    const d = (2.34+.56*current)*orbit.scale;
    const aim = vec(0,.667+.119*current+.70*Math.max(0,1-orbit.scale),0);
    camera.position.set(Math.cos(orbit.angle)*Math.cos(orbit.elevation), Math.sin(orbit.elevation),
      Math.sin(orbit.angle)*Math.cos(orbit.elevation)).multiplyScalar(d).add(aim);
    camera.lookAt(aim);
    // Cut the back wall away when orbiting behind the robot.
    const backWall = Math.cos(orbit.angle) > -.21;
    renderer.shadowMap.needsUpdate = previous!==current || plant.visible!==backWall;
    plant.visible=backWall;
    previous=current;
    renderer.render(scene,camera);
    if (current !== target) showFrame();
  }
  function resize() {
    const width=canvas.clientWidth;
    if (!width) return;
    renderer.setPixelRatio(Math.min(2,Math.max(1.25,window.devicePixelRatio),1440/width));
    renderer.setSize(width,canvas.clientHeight,false);
    camera.aspect=width/canvas.clientHeight;
    camera.updateProjectionMatrix();
    showFrame();
  }
  new ResizeObserver(resize).observe(canvas);
  function spin(dx,dy,zoom=0) {
    orbit.angle += dx;
    orbit.elevation = T.MathUtils.clamp(orbit.elevation+dy,-.086,1.04);
    orbit.scale = T.MathUtils.clamp(orbit.scale+zoom,.41,1.32);
    showFrame();
  }
  canvas.addEventListener('dblclick',() => {
    orbit.scale = orbit.scale < .8 ? 1 : .55;
    showFrame();
  });
  canvas.addEventListener('pointerdown',e => {
    if (!e.isPrimary || e.button!==0) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX,e.clientY];
  });
  canvas.addEventListener('pointermove',e => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
    const k=5/canvas.clientWidth;
    spin((drag[0]-e.clientX)*k,(e.clientY-drag[1])*k*.51);
    drag = [e.clientX,e.clientY];
  });
  canvas.addEventListener('lostpointercapture',() => drag=null);
  canvas.addEventListener('wheel',e => {
    if (e.ctrlKey || document.activeElement !== canvas) return;
    e.preventDefault();
    spin(0,0,T.MathUtils.clamp(e.deltaY*.0014,-.14,.14));
  },{passive:false});
  function reset() {
    Object.assign(orbit,home);
    current=target=0;
    showFrame();
  }
  canvas.addEventListener('keydown',e => {
    const step = {ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.08],ArrowDown:[0,-.08],
      '+':[0,0,-.08],'-':[0,0,.08]}[e.key];
    if (step) { e.preventDefault(); spin(...step); }
    if (e.key==='Home') { e.preventDefault();reset(); }
  });

  return {
    visible(on) {
      shown=on;
      if (on) { resize(); showFrame(); }
    },
    show(exploded) {
      target=Number(exploded);
      last=performance.now();
      showFrame();
    },
    reset
  };
}
