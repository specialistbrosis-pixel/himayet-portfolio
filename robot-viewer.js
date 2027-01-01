/* Interactive six-axis robotic manipulator — Three.js
   Drag / touch to orbit, pinch / wheel to zoom, and use joint controls to pose the arm. */
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js";

(() => {
  "use strict";
  const canvas = document.getElementById("robotCanvas");
  const widget = document.getElementById("robotWidget");
  const fallback = document.getElementById("robotFallback");
  if (!canvas || !widget) return;

  try {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(6.4, 4.6, 7.4);

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.13;

    scene.add(new THREE.HemisphereLight(0xf3f5f0, 0x687269, 2.05));
    const keyLight = new THREE.DirectionalLight(0xffffff, 3.0);
    keyLight.position.set(5, 8, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.00025;
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xc8d8cd, 1.35);
    fillLight.position.set(-5, 4, -4);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight(0xffffff, 1.25);
    rimLight.position.set(0, 6, -7);
    scene.add(rimLight);

    const mat = {
      shell: new THREE.MeshStandardMaterial({ color: 0xc7cfca, metalness: 0.68, roughness: 0.3 }),
      bright: new THREE.MeshStandardMaterial({ color: 0xe4e8e3, metalness: 0.72, roughness: 0.24 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x37413c, metalness: 0.62, roughness: 0.38 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x252c28, metalness: 0.12, roughness: 0.72 }),
      accent: new THREE.MeshStandardMaterial({ color: 0x607b69, metalness: 0.45, roughness: 0.32 }),
      accentLight: new THREE.MeshStandardMaterial({ color: 0xa8b9aa, metalness: 0.34, roughness: 0.34 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x718d83, metalness: 0.36, roughness: 0.18 })
    };

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(35, 35), new THREE.ShadowMaterial({ color: 0x202a23, opacity: 0.13 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.055;
    ground.receiveShadow = true;
    scene.add(ground);

    const floorDisk = new THREE.Mesh(new THREE.CircleGeometry(2.5, 72), new THREE.MeshBasicMaterial({
      color: 0xbfc9bf, transparent: true, opacity: 0.16, side: THREE.DoubleSide
    }));
    floorDisk.rotation.x = -Math.PI / 2;
    floorDisk.position.y = -0.048;
    scene.add(floorDisk);

    const robot = new THREE.Group();
    robot.scale.setScalar(0.91);
    robot.position.y = 0.03;
    scene.add(robot);

    function makeMesh(geometry, material, parent, position, cast = true) {
      const mesh = new THREE.Mesh(geometry, material);
      if (position) mesh.position.set(position[0], position[1], position[2]);
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    function cylinder(parent, radiusTop, radiusBottom, height, material, position, axis = "y", segments = 48) {
      const mesh = makeMesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material, parent, position);
      if (axis === "x") mesh.rotation.z = Math.PI / 2;
      if (axis === "z") mesh.rotation.x = Math.PI / 2;
      return mesh;
    }
    function box(parent, size, material, position, rotation = null) {
      const mesh = makeMesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material, parent, position);
      if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
      return mesh;
    }
    function sphere(parent, radius, material, position, detail = 32) {
      return makeMesh(new THREE.SphereGeometry(radius, detail, 24), material, parent, position);
    }
    function torus(parent, radius, tube, material, position, axis = "y") {
      const mesh = makeMesh(new THREE.TorusGeometry(radius, tube, 12, 72), material, parent, position, false);
      if (axis === "x") mesh.rotation.y = Math.PI / 2;
      else if (axis === "y") mesh.rotation.x = Math.PI / 2;
      return mesh;
    }
    function boltRing(parent, radius, count, axis = "x", material = mat.dark) {
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2;
        const pos = axis === "x"
          ? [0.082, Math.cos(angle) * radius, Math.sin(angle) * radius]
          : [Math.cos(angle) * radius, 0.082, Math.sin(angle) * radius];
        const bolt = makeMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.018, 12), material, parent, pos);
        if (axis === "x") bolt.rotation.z = Math.PI / 2;
        const slot = box(bolt, [0.008, 0.004, 0.022], mat.bright, [0, 0, 0]);
        slot.rotation.x = 0.4;
      }
    }
    function makeJoint(parent, radius, width = 0.58) {
      sphere(parent, radius * 0.91, mat.dark, [0, 0, 0]);
      cylinder(parent, radius * 0.88, radius * 0.88, width, mat.shell, [0, 0, 0], "x");
      [-1, 1].forEach((side) => {
        cylinder(parent, radius * 0.74, radius * 0.74, 0.09, mat.bright, [side * (width / 2 + 0.035), 0, 0], "x");
        cylinder(parent, radius * 0.48, radius * 0.48, 0.105, mat.accent, [side * (width / 2 + 0.09), 0, 0], "x");
        cylinder(parent, radius * 0.2, radius * 0.2, 0.112, mat.dark, [side * (width / 2 + 0.15), 0, 0], "x");
      });
      torus(parent, radius * 0.79, 0.018, mat.accentLight, [0, 0, 0], "x");
    }
    function makeLink(parent, length, width, depth) {
      const link = new THREE.Group();
      parent.add(link);
      box(link, [width, length, depth], mat.shell, [0, length / 2, 0]);
      box(link, [width * 0.77, length * 0.77, depth + 0.025], mat.bright, [0, length / 2, 0.006]);
      box(link, [width * 0.58, length * 0.65, 0.028], mat.accent, [0, length / 2, depth / 2 + 0.024]);
      [-1, 1].forEach((side) => {
        cylinder(link, 0.047, 0.047, length * 0.83, mat.dark, [side * width * 0.39, length / 2, 0], "y", 20);
        cylinder(link, 0.022, 0.022, length * 0.83, mat.accentLight, [side * width * 0.39, length / 2, depth * 0.5 + 0.014], "y", 16);
      });
      box(link, [width * 0.70, 0.09, depth * 0.94], mat.dark, [0, length * 0.24, 0]);
      box(link, [width * 0.70, 0.09, depth * 0.94], mat.dark, [0, length * 0.76, 0]);
      return link;
    }

    // Fixed machine foot and bearing plinth.
    cylinder(robot, 0.9, 1.02, 0.22, mat.dark, [0, 0.10, 0]);
    cylinder(robot, 0.93, 0.93, 0.055, mat.bright, [0, 0.225, 0]);
    cylinder(robot, 0.76, 0.83, 0.20, mat.shell, [0, 0.34, 0]);
    torus(robot, 0.78, 0.035, mat.accent, [0, 0.39, 0]);
    cylinder(robot, 0.56, 0.65, 0.20, mat.dark, [0, 0.49, 0]);
    for (let i = 0; i < 8; i += 1) {
      const a = i * Math.PI / 4;
      cylinder(robot, 0.07, 0.07, 0.035, mat.bright, [Math.cos(a) * 0.78, 0.238, Math.sin(a) * 0.78], "y", 20);
    }

    // Axis 1 — rotating base.
    const baseYaw = new THREE.Group();
    baseYaw.position.y = 0.57;
    robot.add(baseYaw);
    cylinder(baseYaw, 0.58, 0.58, 0.17, mat.accent, [0, 0.06, 0]);
    cylinder(baseYaw, 0.50, 0.55, 0.14, mat.bright, [0, 0.18, 0]);
    torus(baseYaw, 0.48, 0.022, mat.dark, [0, 0.255, 0]);

    // Axis 2 — shoulder.
    const shoulder = new THREE.Group();
    shoulder.position.set(0, 0.43, 0);
    baseYaw.add(shoulder);
    makeJoint(shoulder, 0.39, 0.72);
    const upperLink = makeLink(shoulder, 1.62, 0.58, 0.56);
    upperLink.position.y = 0.04;
    sphere(shoulder, 0.14, mat.accent, [0, 0.22, 0.31]);
    cylinder(shoulder, 0.10, 0.10, 0.10, mat.dark, [0, 0.22, 0.40], "z", 28);

    // Axis 3 — elbow and forearm.
    const elbow = new THREE.Group();
    elbow.position.y = 1.66;
    shoulder.add(elbow);
    makeJoint(elbow, 0.32, 0.66);
    makeLink(elbow, 1.34, 0.47, 0.45);

    // Axis 4 — wrist pitch.
    const wristPitch = new THREE.Group();
    wristPitch.position.y = 1.37;
    elbow.add(wristPitch);
    makeJoint(wristPitch, 0.255, 0.52);
    makeLink(wristPitch, 0.49, 0.36, 0.36);

    // Axis 5 — wrist yaw.
    const wristYaw = new THREE.Group();
    wristYaw.position.y = 0.53;
    wristPitch.add(wristYaw);
    sphere(wristYaw, 0.235, mat.dark, [0, 0, 0]);
    cylinder(wristYaw, 0.22, 0.22, 0.38, mat.bright, [0, 0, 0], "y");
    torus(wristYaw, 0.20, 0.022, mat.accent, [0, 0, 0]);

    // Axis 6 — wrist roll and tool flange.
    const wristRoll = new THREE.Group();
    wristRoll.position.y = 0.20;
    wristYaw.add(wristRoll);
    cylinder(wristRoll, 0.20, 0.20, 0.15, mat.dark, [0, 0, 0], "y");
    cylinder(wristRoll, 0.17, 0.17, 0.10, mat.accent, [0, 0.12, 0], "y");
    torus(wristRoll, 0.15, 0.018, mat.bright, [0, 0.18, 0]);

    // Compact two-finger parallel gripper with a visible tool mount.
    const gripper = new THREE.Group();
    gripper.position.y = 0.23;
    wristRoll.add(gripper);
    box(gripper, [0.43, 0.18, 0.37], mat.shell, [0, 0.02, 0]);
    box(gripper, [0.31, 0.055, 0.29], mat.dark, [0, 0.12, 0]);
    sphere(gripper, 0.045, mat.glass, [0, 0.125, 0.17], 20);
    cylinder(gripper, 0.10, 0.10, 0.08, mat.bright, [0, -0.12, 0], "y");
    const leftFinger = new THREE.Group();
    const rightFinger = new THREE.Group();
    gripper.add(leftFinger, rightFinger);
    function buildFinger(parent) {
      box(parent, [0.105, 0.43, 0.15], mat.dark, [0, 0.30, 0]);
      box(parent, [0.075, 0.28, 0.17], mat.bright, [0, 0.30, 0.015]);
      box(parent, [0.10, 0.075, 0.19], mat.accent, [0, 0.50, 0.02]);
      box(parent, [0.105, 0.08, 0.17], mat.rubber, [0, 0.12, 0.01]);
    }
    buildFinger(leftFinger);
    buildFinger(rightFinger);
    leftFinger.position.set(-0.15, 0.12, 0);
    rightFinger.position.set(0.15, 0.12, 0);

    // Slim cable routing visually communicates a real mechatronic assembly.
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.32, 0.23, 0.24),
      new THREE.Vector3(-0.40, 0.54, 0.27),
      new THREE.Vector3(-0.39, 1.0, 0.26),
      new THREE.Vector3(-0.31, 1.43, 0.25)
    ]);
    makeMesh(new THREE.TubeGeometry(cableCurve, 40, 0.033, 10, false), mat.rubber, shoulder, [0, 0, 0]);
    const cableAccent = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.24, 0.275),
      new THREE.Vector3(-0.42, 0.57, 0.29),
      new THREE.Vector3(-0.41, 1.0, 0.285),
      new THREE.Vector3(-0.33, 1.42, 0.275)
    ]);
    makeMesh(new THREE.TubeGeometry(cableAccent, 36, 0.009, 8, false), mat.accentLight, shoulder, [0, 0, 0], false);

    boltRing(shoulder, 0.28, 8);
    boltRing(elbow, 0.22, 8);
    boltRing(wristPitch, 0.16, 6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 2.05, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.minDistance = 4.7;
    controls.maxDistance = 10.5;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.rotateSpeed = 0.75;
    controls.zoomSpeed = 0.8;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.8;
    controls.update();

    const defaultPose = { base: 0, shoulder: 18, elbow: 48, wristPitch: -28, wristYaw: 0, wristRoll: 0, gripper: 55 };
    const pose = { ...defaultPose };
    const inputMap = new Map();
    widget.querySelectorAll("[data-joint]").forEach((input) => {
      inputMap.set(input.dataset.joint, input);
      input.disabled = false;
      input.addEventListener("input", () => {
        pose[input.dataset.joint] = Number(input.value);
        applyPose();
      });
    });

    function applyPose() {
      baseYaw.rotation.y = THREE.MathUtils.degToRad(pose.base);
      shoulder.rotation.z = THREE.MathUtils.degToRad(pose.shoulder);
      elbow.rotation.z = THREE.MathUtils.degToRad(pose.elbow);
      wristPitch.rotation.z = THREE.MathUtils.degToRad(pose.wristPitch);
      wristYaw.rotation.y = THREE.MathUtils.degToRad(pose.wristYaw);
      wristRoll.rotation.y = THREE.MathUtils.degToRad(pose.wristRoll);
      const gap = 0.115 + (pose.gripper / 100) * 0.19;
      leftFinger.position.x = -gap;
      rightFinger.position.x = gap;
      inputMap.forEach((input, key) => {
        const output = input.closest(".joint-control")?.querySelector("output");
        if (output) output.textContent = key === "gripper" ? String(Math.round(pose[key])) + "%" : String(Math.round(pose[key])) + "°";
      });
    }
    applyPose();

    function resetPose() {
      Object.assign(pose, defaultPose);
      inputMap.forEach((input, key) => { input.value = String(defaultPose[key]); });
      applyPose();
    }
    function resetView() {
      camera.position.set(6.4, 4.6, 7.4);
      controls.target.set(0, 2.05, 0);
      controls.autoRotate = false;
      controls.update();
      const autoButton = widget.querySelector('[data-action="auto"]');
      if (autoButton) {
        autoButton.setAttribute("aria-pressed", "false");
        autoButton.textContent = "Auto rotate";
      }
    }

    widget.querySelectorAll("[data-action]").forEach((button) => {
      button.disabled = false;
      button.addEventListener("click", () => {
        const action = button.dataset.action;
        if (action === "auto") {
          controls.autoRotate = !controls.autoRotate;
          button.setAttribute("aria-pressed", String(controls.autoRotate));
          button.textContent = controls.autoRotate ? "Pause rotation" : "Auto rotate";
        } else if (action === "reset-view") {
          resetView();
        } else if (action === "reset-pose") {
          resetPose();
        }
      });
    });

    function resize() {
      const bounds = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(bounds.width));
      const height = Math.max(1, Math.round(bounds.height));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    resize();

    let frame = 0;
    function animate() {
      frame = window.requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }
    animate();

    widget.classList.add("is-ready");
    if (fallback) fallback.hidden = true;
    renderer.domElement.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      widget.classList.remove("is-ready");
      if (fallback) {
        fallback.hidden = false;
        fallback.querySelector("strong").textContent = "3D view paused";
        fallback.querySelector("span").textContent = "The browser paused the 3D graphics context. Reload the page to restore it.";
      }
      window.cancelAnimationFrame(frame);
    }, false);
  } catch (error) {
    console.error("3D robotic arm could not initialise:", error);
    widget.classList.remove("is-ready");
    if (fallback) fallback.hidden = false;
  }
})();