import {
  Scene,
  Group,
  Mesh,
  MeshStandardMaterial,
  MeshBasicMaterial,
  SphereGeometry,
  TubeGeometry,
  TorusGeometry,
  Shape,
  ExtrudeGeometry,
  HemisphereLight,
  DirectionalLight,
  OrthographicCamera,
  CatmullRomCurve3,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from "three";

export function studio(target: HTMLElement) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
  });
  if (!context) return;
  const renderer = new WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  });
  const scene = new Scene(),
    camera = new OrthographicCamera(-3.2, 3.2, 1.92, -1.92, 0.1, 40);
  camera.position.set(0, 0.22, 10);
  camera.lookAt(0, 0, 0);
  const soft = new HemisphereLight(0xfffaff, 0x9692fc, 1.84);
  scene.add(soft);
  function light(
    color: number,
    power: number,
    x: number,
    y: number,
    z: number,
  ) {
    const l = new DirectionalLight(color, power);
    l.position.set(x, y, z);
    scene.add(l);
  }
  light(0xfffaff, 2.28, -3, 5, 4);
  light(0x66caff, 3, 4, 1, -3);
  light(0xffacff, 3, -3, 1, -3);
  light(0xe3dcff, 0.55, 2, -3, 2);
  const shell = new MeshStandardMaterial({
    color: 0xf9fbff,
    roughness: 0.29,
    metalness: 0.13,
  });
  const pearl = new MeshStandardMaterial({
    color: 0xd3ceff,
    roughness: 0.23,
    metalness: 0.28,
  });
  const purple = new MeshStandardMaterial({
    color: 0x7950fb,
    roughness: 0.24,
    metalness: 0.26,
  });
  const indigo = new MeshStandardMaterial({
    color: 0x4626bc,
    roughness: 0.3,
    metalness: 0.12,
  });
  const glass = new MeshStandardMaterial({
    color: 0x13112f,
    roughness: 0.23,
    metalness: 0.18,
  });
  const ice = new MeshBasicMaterial({ color: 0x77faff }),
    white = new MeshBasicMaterial({ color: 0xffffff });
  const gold = new MeshStandardMaterial({
    color: 0xffb336,
    roughness: 0.26,
    metalness: 0.27,
  });
  const blue = new MeshStandardMaterial({
    color: 0x4cc9ff,
    roughness: 0.25,
    metalness: 0.17,
  });
  const robot = new Group(),
    head = new Group();
  scene.add(robot);
  robot.add(head);
  head.position.y = 0.38;
  function place(
    parent: Group | Scene,
    geometry: BufferGeometry,
    material: Material,
    x: number,
    y: number,
    z: number,
  ) {
    const obj = new Mesh(geometry, material);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  }
  // A soft square profile with curved sides, shared by the helmet and visor.
  const sphere = new SphereGeometry(1, 64, 40);
  function squircle(power: number) {
    const geo = sphere.clone(),
      pos = geo.getAttribute("position");
    const curve = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), power);
    for (let i = 0; i < pos.count; i++)
      pos.setXYZ(i, curve(pos.getX(i)), curve(pos.getY(i)), curve(pos.getZ(i)));
    geo.computeVertexNormals();
    return geo;
  }
  const round = squircle(0.75),
    visor = squircle(0.82);
  function oval(
    parent: Group | Scene,
    mat: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    geo: BufferGeometry = sphere,
  ) {
    const obj = place(parent, geo, mat, x, y, z);
    obj.scale.set(w, h, d);
    return obj;
  }
  function tube(
    parent: Group,
    mat: Material,
    points: number[][],
    width: number,
  ) {
    return place(
      parent,
      new TubeGeometry(
        new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z))),
        36,
        width,
        12,
        false,
      ),
      mat,
      0,
      0,
      0,
    );
  }
  oval(head, shell, 0, 0, 0, 1.09, 0.836, 0.79, round);
  oval(head, pearl, 0, -0.038, 0.479, 0.992, 0.693, 0.417, round);
  oval(head, glass, 0, -0.04, 0.51, 0.95, 0.642, 0.427, round);
  const band = place(
    head,
    new TorusGeometry(1.09, 0.069, 16, 70, Math.PI),
    purple,
    0,
    0.02,
    -0.08,
  );
  band.scale.y = 0.876;
  const eyes: Mesh[] = [];
  for (const s of [-1, 1]) {
    oval(head, indigo, s * 1.076, -0.068, 0, 0.177, 0.43, 0.394);
    oval(head, purple, s * 1.19, -0.07, 0, 0.18, 0.39, 0.378);
    oval(head, pearl, s * 1.308, -0.07, 0, 0.1, 0.268, 0.254);
    oval(head, ice, s * 1.391, -0.07, 0, 0.027, 0.147, 0.14);
    const eye = oval(
      head,
      ice,
      s * 0.374,
      0.017,
      0.903,
      0.096,
      0.18,
      0.043,
      round,
    );
    eye.rotation.y = s * 0.17;
    eyes.push(eye);
    oval(
      head,
      new MeshBasicMaterial({ color: 0xab92ff }),
      s * 0.584,
      -0.18,
      0.863,
      0.083,
      0.024,
      0.02,
    );
  }
  tube(
    head,
    ice,
    [
      [-0.14, -0.154, 0.925],
      [-0.08, -0.208, 0.93],
      [0, -0.224, 0.928],
      [0.08, -0.208, 0.93],
      [0.14, -0.154, 0.925],
    ],
    0.026,
  );
  oval(head, white, -0.609, 0.364, 0.788, 0.115, 0.026, 0.012).rotation.z =
    0.43;
  oval(head, white, -0.45, 0.416, 0.803, 0.027, 0.019, 0.012);
  oval(robot, indigo, 0, -0.47, 0, 0.45, 0.28, 0.4);
  oval(robot, shell, 0, -0.89, 0, 0.66, 0.61, 0.56, round);
  oval(robot, purple, 0, -0.85, 0.556, 0.252, 0.247, 0.043);
  function star(
    parent: Group | Scene,
    mat: Material,
    x: number,
    y: number,
    z: number,
    r: number,
  ) {
    const shape = new Shape();
    shape.moveTo(0, 1);
    shape.quadraticCurveTo(0.14, 0.14, 0.86, 0);
    shape.quadraticCurveTo(0.14, -0.14, 0, -1);
    shape.quadraticCurveTo(-0.14, -0.14, -0.86, 0);
    shape.quadraticCurveTo(-0.14, 0.14, 0, 1);
    const obj = place(
      parent,
      new ExtrudeGeometry(shape, {
        depth: 0.09,
        bevelSize: 0.063,
        bevelThickness: 0.06,
        bevelSegments: 4,
        curveSegments: 10,
      }),
      mat,
      x,
      y,
      z,
    );
    obj.scale.setScalar(r);
    return obj;
  }
  star(robot, white, 0, -0.85, 0.601, 0.172);
  oval(robot, pearl, -0.82, -0.78, 0, 0.225, 0.446, 0.253).rotation.z = -0.44;
  const arm = oval(robot, shell, 1.018, -0.58, 0.3, 0.235, 0.46, 0.247);
  arm.rotation.z = -0.76;
  const halo = place(
    scene,
    new TorusGeometry(2.37, 0.01, 8, 144),
    pearl,
    0,
    0.05,
    -1.3,
  );
  halo.scale.y = 0.36;
  halo.rotation.z = 0.26;
  halo.rotation.x = 0.25;
  const satellites = [
    star(scene, purple, -1.95, 0.64, -0.1, 0.255),
    star(scene, gold, 1.83, 0.92, 0, 0.23),
    star(scene, blue, 2.12, -0.63, 0, 0.135),
    oval(scene, blue, -2.22, -0.78, -0.1, 0.122, 0.122, 0.122),
    oval(scene, purple, 2.28, 0.31, 0, 0.103, 0.103, 0.103),
    oval(scene, gold, -1.51, -1.04, 0.1, 0.064, 0.064, 0.064),
  ];
  const origins = satellites.map((m) => m.position.y);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0,
    last = -100,
    px = 0,
    py = 0,
    visible = false,
    lost = false;
  function track(e: PointerEvent) {
    const box = target.getBoundingClientRect();
    px = Math.max(-1, Math.min(1, (e.clientX - box.x - box.width / 2) / 380));
    py = Math.max(-1, Math.min(1, (e.clientY - box.y - box.height / 2) / 310));
  }
  function draw(now: number) {
    if (lost) return;
    if (visible && !reduced.matches) frame = requestAnimationFrame(draw);
    if (now - last < 32) return;
    last = now;
    const t = reduced.matches ? 0 : now * 0.001;
    const happy = target.dataset.mood === "celebrate",
      thinking = target.dataset.mood === "thinking";
    purple.color.setHex(target.dataset.gold === "true" ? 0xe49821 : 0x7950fb);
    robot.position.y =
      Math.sin(t * 1.85) * 0.084 +
      (happy ? Math.abs(Math.sin(4 * t)) * 0.18 : 0);
    robot.rotation.y = -0.115;
    head.rotation.y +=
      (0.295 * px + 0.05 * Math.sin(t) - head.rotation.y) * 0.1;
    head.rotation.x += (0.125 * py - head.rotation.x) * 0.11;
    head.rotation.z = thinking
      ? -0.26 + 0.05 * Math.cos(t)
      : 0.08 + 0.032 * Math.cos(t);
    arm.rotation.z =
      -0.72 + (happy ? 0.49 : 0.2) * Math.cos(t * (happy ? 8 : 3));
    for (const e of eyes)
      e.scale.y =
        0.18 * (1 - 0.91 * Math.pow(Math.max(0, Math.cos(t * 1.47 - 3)), 90));
    satellites.forEach((m, i) => {
      m.rotation.y = 0.35 * Math.sin(t + i);
      m.rotation.z = 0.24 * Math.sin(t * 0.87 + i);
      m.position.y = origins[i] + 0.09 * Math.sin(1.7 * t + i);
    });
    renderer.render(scene, camera);
  }
  function resize() {
    const w = Math.ceil(
      Math.min(
        960,
        target.clientWidth * Math.max(1.75, window.devicePixelRatio),
      ),
    );
    renderer.setSize(w, w * 0.6, false);
    last = -100;
    renderer.render(scene, camera);
  }
  function play() {
    cancelAnimationFrame(frame);
    last = -100;
    draw(performance.now());
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    play();
  });
  const size = new ResizeObserver(resize);
  canvas.addEventListener("webglcontextlost", () => {
    lost = true;
    canvas.remove();
  });
  resize();
  target.append(canvas);
  observer.observe(target);
  size.observe(target);
  window.addEventListener("pointermove", track);
  reduced.addEventListener("change", play);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    size.disconnect();
    window.removeEventListener("pointermove", track);
    reduced.removeEventListener("change", play);
    scene.traverse((obj) => {
      if (obj instanceof Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
    });
    renderer.dispose();
    canvas.remove();
  };
}
