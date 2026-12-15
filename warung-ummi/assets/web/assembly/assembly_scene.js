/*
 * Kedai Ummi — Interactive 3D Assembly Scene
 * Three.js r160 (UMD build, global THREE)
 *
 * Rendering layer only. All prices, validation and order logic live in Flutter.
 * Flutter talks to this scene through window.AssemblyScene.handle(command) and
 * receives events through the AssemblyBridge JavaScript channel.
 */
(function () {
  'use strict';

  var PI = Math.PI;
  var TAU = PI * 2;

  // --------------------------------------------------------------- bridge
  function emit(type, payload) {
    try {
      var msg = Object.assign({ type: type }, payload || {});
      if (window.AssemblyBridge && window.AssemblyBridge.postMessage) {
        window.AssemblyBridge.postMessage(JSON.stringify(msg));
      }
    } catch (e) {
      /* noop */
    }
  }

  function announceReady(attempt) {
    attempt = attempt || 0;
    if (window.AssemblyBridge && window.AssemblyBridge.postMessage) {
      emit('ready');
      return;
    }
    if (attempt < 40) {
      setTimeout(function () { announceReady(attempt + 1); }, 50);
    }
  }

  function fail(message) {
    try { console.error('[AssemblyScene]', message); } catch (e) { /* noop */ }
    emit('error', { message: String(message || 'Scene error') });
    var fb = document.getElementById('fallback');
    if (fb) fb.style.display = 'flex';
  }

  // --------------------------------------------------------------- helpers
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rand(a, b) { return a + Math.random() * (b - a); }

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function easeOutBack(t) {
    var c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  function easeOutBounce(t) {
    var n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) { t -= 1.5 / d1; return n1 * t * t + 0.75; }
    if (t < 2.5 / d1) { t -= 2.25 / d1; return n1 * t * t + 0.9375; }
    t -= 2.625 / d1; return n1 * t * t + 0.984375;
  }

  var anims = [];
  function tween(duration, onUpdate, opts) {
    opts = opts || {};
    var a = {
      t: 0,
      d: Math.max(0.001, duration),
      delay: opts.delay || 0,
      update: onUpdate,
      ease: opts.ease || easeOutCubic,
      done: opts.onComplete || null
    };
    anims.push(a);
    return a;
  }
  function stepAnims(dt) {
    for (var i = anims.length - 1; i >= 0; i--) {
      var a = anims[i];
      if (a.delay > 0) { a.delay -= dt; continue; }
      a.t += dt;
      var p = Math.min(1, a.t / a.d);
      a.update(a.ease(p), p);
      if (p >= 1) {
        anims.splice(i, 1);
        if (a.done) a.done();
      }
    }
  }

  function canvasTexture(w, h, draw) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var ctx = c.getContext('2d');
    draw(ctx, w, h);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function boxMesh(w, h, d, mat) {
    return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  }

  function roundedBoxGeometry(w, h, d, r) {
    r = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
    var shape = new THREE.Shape();
    var hw = w / 2, hh = h / 2;
    shape.moveTo(-hw, -hh + r);
    shape.lineTo(-hw, hh - r);
    shape.quadraticCurveTo(-hw, hh, -hw + r, hh);
    shape.lineTo(hw - r, hh);
    shape.quadraticCurveTo(hw, hh, hw, hh - r);
    shape.lineTo(hw, -hh + r);
    shape.quadraticCurveTo(hw, -hh, hw - r, -hh);
    shape.lineTo(-hw + r, -hh);
    shape.quadraticCurveTo(-hw, -hh, -hw, -hh + r);
    var depth = Math.max(0.001, d - 2 * r);
    var geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: r,
      bevelThickness: r,
      curveSegments: 8
    });
    geo.center();
    return geo;
  }

  function disposeObject(obj) {
    if (!obj) return;
    obj.traverse(function (o) {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) {
          o.material.forEach(function (m) { if (m && m.dispose) m.dispose(); });
        } else if (o.material.dispose) {
          o.material.dispose();
        }
      }
    });
  }

  // --------------------------------------------------------------- state
  var renderer = null;
  var scene = null;
  var camera = null;
  var root = null;
  var keyLight = null;
  var envTexture = null;
  var dust = null;
  var rafId = null;
  var running = false;
  var paused = false;
  var quality = 'high';
  var elapsed = 0;
  var clock = null;
  var camBase = { pos: new THREE.Vector3(), target: new THREE.Vector3(), ready: false };
  var perf = { accum: 0, frames: 0, timer: 0 };
  var initialized = false;
  var pendingCommands = [];

  var state = {
    config: null,
    kind: 'food',
    serviceType: 'takeaway',
    vesselKind: 'plate',
    selected: new Set(),
    ingredients: [],
    vessel: null,
    food: null,
    beverage: null,
    folded: false
  };

  var LIQUID_COLORS = {
    chocolateLiquid: 0x3a1c10,
    milkLiquid: 0xf3ecdc,
    orangeLiquid: 0xf59a2b,
    honeyLiquid: 0xe0a41a,
    yakultLiquid: 0xf7f1e3,
    syrup: 0x7a3f1a,
    dateLiquid: 0x6a3a1c,
    avocadoLayer: 0x7fa64a,
    bananaLayer: 0xe6cc78,
    milk: 0xf3ecdc
  };

  // --------------------------------------------------------------- scene boot
  function init() {
    var canvas = document.getElementById('scene');
    if (!canvas || !window.THREE) {
      fail('Three.js gagal dimuat.');
      return;
    }

    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      });
    } catch (e) {
      fail('WebGL tidak didukung: ' + e.message);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    scene.background = makeStudioBackground();
    envTexture = makeEnvironment(renderer);
    scene.environment = envTexture;

    camera = new THREE.PerspectiveCamera(34, 1, 0.1, 120);
    root = new THREE.Group();
    scene.add(root);

    buildLights();
    buildGround();
    buildDust();

    clock = new THREE.Clock();
    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopLoop();
      else if (!paused) startLoop();
    });

    startLoop();
    initialized = true;
    flushPending();
    announceReady();
  }

  function flushPending() {
    if (!pendingCommands.length) return;
    var queued = pendingCommands.slice();
    pendingCommands.length = 0;
    queued.forEach(function (cmd) { handle(cmd); });
  }

  function makeStudioBackground() {
    var tex = canvasTexture(1024, 512, function (ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.0, '#fdf7ee');
      g.addColorStop(0.52, '#f4e7d5');
      g.addColorStop(1.0, '#e7d4bd');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      var glow = ctx.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.5, h * 0.62);
      glow.addColorStop(0.0, 'rgba(255,255,255,0.92)');
      glow.addColorStop(0.55, 'rgba(255,255,255,0.28)');
      glow.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      var warm = ctx.createRadialGradient(w * 0.78, h * 0.72, 20, w * 0.78, h * 0.72, h * 0.7);
      warm.addColorStop(0.0, 'rgba(200,121,82,0.16)');
      warm.addColorStop(1.0, 'rgba(200,121,82,0)');
      ctx.fillStyle = warm;
      ctx.fillRect(0, 0, w, h);
    });
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  }

  function makeEnvironment(rendererRef) {
    var tex = canvasTexture(1024, 512, function (ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0.0, '#6d5540');
      g.addColorStop(0.45, '#8a6c50');
      g.addColorStop(0.55, '#5d4732');
      g.addColorStop(1.0, '#3c2c1e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      function softbox(cx, cy, rx, ry, alpha) {
        var rg = ctx.createRadialGradient(cx, cy, 1, cx, cy, Math.max(rx, ry));
        rg.addColorStop(0.0, 'rgba(255,247,232,' + alpha + ')');
        rg.addColorStop(0.6, 'rgba(255,240,215,' + (alpha * 0.5) + ')');
        rg.addColorStop(1.0, 'rgba(255,240,215,0)');
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
        ctx.translate(-cx, -cy);
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(rx, ry), 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      softbox(w * 0.20, h * 0.24, w * 0.16, h * 0.24, 0.98);
      softbox(w * 0.68, h * 0.18, w * 0.12, h * 0.18, 0.85);
      softbox(w * 0.46, h * 0.60, w * 0.22, h * 0.10, 0.55);
      softbox(w * 0.88, h * 0.52, w * 0.08, h * 0.16, 0.45);
    });
    tex.mapping = THREE.EquirectangularReflectionMapping;

    var pmrem = new THREE.PMREMGenerator(rendererRef);
    pmrem.compileEquirectangularShader();
    var env = pmrem.fromEquirectangular(tex).texture;
    pmrem.dispose();
    tex.dispose();
    return env;
  }

  function buildLights() {
    scene.add(new THREE.HemisphereLight(0xfff3e2, 0x584430, 0.85));

    keyLight = new THREE.DirectionalLight(0xfff0d8, 2.6);
    keyLight.position.set(4.5, 8.5, 6.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 34;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    var rim = new THREE.DirectionalLight(0xffcf9e, 1.35);
    rim.position.set(-6, 4.5, -5);
    scene.add(rim);

    var fill = new THREE.PointLight(0xfff2e2, 18, 24, 2);
    fill.position.set(-3.4, 4.2, 4.2);
    scene.add(fill);

    var front = new THREE.PointLight(0xffffff, 10, 20, 2);
    front.position.set(2.8, 2.6, 5.2);
    scene.add(front);
  }

  function buildGround() {
    var shadowMat = new THREE.ShadowMaterial({ color: 0x3a2418, opacity: 0.20 });
    var shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), shadowMat);
    shadowPlane.rotation.x = -PI / 2;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    var glowTex = canvasTexture(512, 512, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      g.addColorStop(0.0, 'rgba(80,51,35,0.16)');
      g.addColorStop(0.55, 'rgba(80,51,35,0.07)');
      g.addColorStop(1.0, 'rgba(80,51,35,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    var glow = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 10),
      new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false })
    );
    glow.rotation.x = -PI / 2;
    glow.position.y = 0.003;
    scene.add(glow);
  }

  function buildDust() {
    var count = 36;
    var positions = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      positions[i * 3] = rand(-3.2, 3.2);
      positions[i * 3 + 1] = rand(0.4, 4.2);
      positions[i * 3 + 2] = rand(-2.4, 2.4);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    var mat = new THREE.PointsMaterial({
      color: 0xfff4e2,
      size: 0.028,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    dust = new THREE.Points(geo, mat);
    scene.add(dust);
  }

  function resize() {
    if (!renderer || !camera) return;
    var w = window.innerWidth;
    var h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    if (state.vessel) frameView();
  }

  function frameView() {
    if (!camera || !state.vessel) return;
    var focus = state.vessel.focus;
    var vFov = camera.fov * PI / 180;
    var hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    var distV = (focus.size.y * 0.5) / Math.tan(vFov / 2);
    var distH = (focus.size.x * 0.5) / Math.tan(hFov / 2);
    var dist = Math.max(distV, distH) * 1.30 + focus.size.z * 0.5;
    var dir = state.kind === 'beverage'
      ? new THREE.Vector3(0, 0.22, 1)
      : new THREE.Vector3(0, 0.52, 1);
    dir.normalize();
    var target = focus.center.clone();
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.lookAt(target);
    camBase.pos.copy(camera.position);
    camBase.target.copy(target);
    camBase.ready = true;
  }

  function updateCamera() {
    if (!camBase.ready || paused) return;
    var t = elapsed;
    camera.position.set(
      camBase.pos.x + Math.sin(t * 0.21) * 0.035,
      camBase.pos.y + Math.sin(t * 0.16 + 1.2) * 0.022,
      camBase.pos.z
    );
    camera.lookAt(camBase.target);
  }

  function startLoop() {
    if (rafId || !renderer) return;
    running = true;
    if (!clock) clock = new THREE.Clock();
    clock.getDelta();
    loop();
  }

  function stopLoop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function loop() {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    var dt = Math.min(0.05, clock.getDelta());

    if (!paused && !document.hidden) {
      elapsed += dt;
      stepAnims(dt);
      if (state.beverage) {
        reconcileLiquids(dt);
        updateIce(dt);
        updateBoba(dt);
        updateCream();
        updateShavings();
      }
      updateDust(dt);
      updateCamera();
      renderer.render(scene, camera);
      monitorPerf(dt);
    }
  }

  function monitorPerf(dt) {
    perf.accum += dt;
    perf.frames += 1;
    perf.timer += dt;
    if (perf.timer < 2.2) return;
    var fps = perf.frames / Math.max(0.001, perf.accum);
    if (fps < 40 && quality === 'high') setQuality('low');
    perf.accum = 0;
    perf.frames = 0;
    perf.timer = 0;
  }

  function setQuality(level) {
    quality = level === 'low' ? 'low' : 'high';
    if (!renderer) return;
    if (quality === 'low') {
      renderer.setPixelRatio(1);
      if (keyLight) {
        keyLight.shadow.mapSize.set(512, 512);
        if (keyLight.shadow.map) {
          keyLight.shadow.map.dispose();
          keyLight.shadow.map = null;
        }
      }
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      if (keyLight) {
        keyLight.shadow.mapSize.set(1024, 1024);
        if (keyLight.shadow.map) {
          keyLight.shadow.map.dispose();
          keyLight.shadow.map = null;
        }
      }
    }
    resize();
  }

  function updateDust(dt) {
    if (!dust) return;
    var pos = dust.geometry.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var y = pos.getY(i) + dt * 0.05;
      if (y > 4.4) y = 0.3;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + Math.sin(elapsed * 0.4 + i) * dt * 0.01);
    }
    pos.needsUpdate = true;
  }

  // --------------------------------------------------------------- materials
  function glassMaterial() {
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.0,
      roughness: 0.045,
      transmission: 1.0,
      thickness: 0.42,
      ior: 1.46,
      transparent: true,
      opacity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      side: THREE.DoubleSide,
      envMapIntensity: 1.35,
      depthWrite: false
    });
  }

  function ceramicMaterial() {
    return new THREE.MeshPhysicalMaterial({
      color: 0xfffdf8,
      metalness: 0.0,
      roughness: 0.32,
      clearcoat: 0.7,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.9
    });
  }

  function paperMaterial(color, roughness) {
    return new THREE.MeshStandardMaterial({
      color: color,
      roughness: roughness === undefined ? 0.85 : roughness,
      metalness: 0.0,
      side: THREE.DoubleSide
    });
  }

  function solidMaterial(color, roughness) {
    return new THREE.MeshStandardMaterial({
      color: color,
      roughness: roughness === undefined ? 0.72 : roughness,
      metalness: 0.0
    });
  }

  function glossyMaterial(color) {
    return new THREE.MeshPhysicalMaterial({
      color: color,
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.1
    });
  }

  // --------------------------------------------------------------- vessels
  function buildVessel(kind, assemblyKind) {
    if (assemblyKind === 'beverage') return buildCup(kind);
    if (kind === 'plate') return buildPlate();
    if (kind === 'bowl' || kind === 'takeawayBowl' || kind === 'sealedBowl') {
      return buildBowl(kind);
    }
    if (kind === 'burgerBox' || kind === 'foodBox') return buildBox(kind);
    return buildWrapper(kind);
  }

  function buildCup(kind) {
    var g = new THREE.Group();
    var h = 2.55;
    var rTop = 0.86;
    var rBottom = 0.62;
    var glass = glassMaterial();

    var wall = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBottom, h, 64, 1, true),
      glass
    );
    wall.position.y = h / 2;
    g.add(wall);

    var bottom = new THREE.Mesh(
      new THREE.CylinderGeometry(rBottom, rBottom, 0.06, 64),
      glass
    );
    bottom.position.y = 0.03;
    g.add(bottom);

    var rim = new THREE.Mesh(new THREE.TorusGeometry(rTop, 0.022, 10, 64), glass);
    rim.rotation.x = PI / 2;
    rim.position.y = h;
    g.add(rim);

    var lid = buildCupLid(kind, rTop, h);
    lid.visible = false;
    g.add(lid);

    return {
      group: g,
      type: 'cup',
      liquidBottom: 0.10,
      liquidTop: h - 0.16,
      innerRadiusTop: rTop - 0.06,
      innerRadiusBottom: rBottom - 0.05,
      surfaceY: 0.10,
      lid: lid,
      lidClosedY: h + 0.05,
      focus: {
        center: new THREE.Vector3(0, h * 0.54, 0),
        size: new THREE.Vector3(rTop * 2.6, h * 1.28, rTop * 2.6)
      }
    };
  }

  function buildCupLid(kind, rTop, cupHeight) {
    var g = new THREE.Group();
    var color = kind === 'sealedCup' ? 0xd9c3a2 : 0x3a2a20;
    var mat = new THREE.MeshPhysicalMaterial({
      color: color,
      roughness: 0.34,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.2
    });
    var disc = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop + 0.035, rTop + 0.035, 0.09, 64),
      mat
    );
    g.add(disc);
    var dome = new THREE.Mesh(
      new THREE.SphereGeometry(rTop * 0.9, 48, 24, 0, TAU, 0, PI / 2),
      mat
    );
    dome.position.y = 0.04;
    dome.scale.y = 0.34;
    g.add(dome);
    g.position.y = cupHeight + 0.05;
    g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    return g;
  }

  function buildPlate() {
    var g = new THREE.Group();
    var mat = ceramicMaterial();

    var base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.05, 1.72, 0.12, 72),
      mat
    );
    base.position.y = 0.06;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    var well = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 0.05, 72),
      mat
    );
    well.position.y = 0.135;
    well.receiveShadow = true;
    g.add(well);

    var rim = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.055, 12, 72), mat);
    rim.rotation.x = PI / 2;
    rim.position.y = 0.13;
    rim.castShadow = true;
    g.add(rim);

    return {
      group: g,
      type: 'plate',
      surfaceY: 0.16,
      innerRadius: 1.5,
      focus: {
        center: new THREE.Vector3(0, 0.42, 0),
        size: new THREE.Vector3(4.3, 1.05, 4.3)
      }
    };
  }

  function buildBowl(kind) {
    var g = new THREE.Group();
    var isTakeaway = kind === 'takeawayBowl' || kind === 'sealedBowl';
    var mat = isTakeaway ? paperMaterial(0xf2ece0, 0.72) : ceramicMaterial();

    var pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.62, 0.0),
      new THREE.Vector2(1.28, 0.06),
      new THREE.Vector2(1.58, 0.34),
      new THREE.Vector2(1.62, 0.82),
      new THREE.Vector2(1.55, 1.05)
    ];
    var bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), mat);
    bowl.castShadow = true;
    bowl.receiveShadow = true;
    g.add(bowl);

    var lid = null;
    if (isTakeaway) {
      lid = new THREE.Group();
      var lidMat = paperMaterial(kind === 'sealedBowl' ? 0xd9c3a2 : 0xe9dcc6, 0.6);
      var disc = new THREE.Mesh(
        new THREE.CylinderGeometry(1.66, 1.66, 0.08, 72),
        lidMat
      );
      lid.add(disc);
      var dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.5, 48, 20, 0, TAU, 0, PI / 2),
        lidMat
      );
      dome.scale.y = 0.16;
      dome.position.y = 0.03;
      lid.add(dome);
      lid.position.y = 1.08;
      lid.visible = false;
      lid.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
      g.add(lid);
    }

    return {
      group: g,
      type: 'bowl',
      surfaceY: isTakeaway ? 0.2 : 0.24,
      innerRadius: 1.45,
      lid: lid,
      lidClosedY: 1.1,
      focus: {
        center: new THREE.Vector3(0, 0.62, 0),
        size: new THREE.Vector3(3.5, 1.7, 3.5)
      }
    };
  }

  function buildBox(kind) {
    var g = new THREE.Group();
    var mat = paperMaterial(kind === 'burgerBox' ? 0xe9d7b8 : 0xf0e6d6, 0.8);
    var w = 2.7, d = 2.15, h = 0.95, t = 0.06;

    var floor = boxMesh(w, t, d, mat);
    floor.position.y = t / 2;
    floor.receiveShadow = true;
    floor.castShadow = true;
    g.add(floor);

    function wall(bw, bd, x, z) {
      var m = boxMesh(bw, h, bd, mat);
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    }
    wall(w, t, 0, d / 2);
    wall(w, t, 0, -d / 2);
    wall(t, d, w / 2, 0);
    wall(t, d, -w / 2, 0);

    var lid = new THREE.Group();
    var lidTop = boxMesh(w + 0.12, t, d + 0.12, mat);
    lid.add(lidTop);
    var lip = boxMesh(w + 0.12, 0.16, t, mat);
    lip.position.set(0, 0.08, d / 2 + 0.06);
    lid.add(lip);
    lid.position.y = h + 0.04;
    lid.visible = false;
    lid.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    g.add(lid);

    return {
      group: g,
      type: 'box',
      surfaceY: 0.07,
      innerRadius: Math.min(w, d) / 2 - 0.12,
      lid: lid,
      lidClosedY: h + 0.04,
      focus: {
        center: new THREE.Vector3(0, 0.55, 0),
        size: new THREE.Vector3(3.0, 1.5, 2.5)
      }
    };
  }

  function buildWrapper(kind) {
    var g = new THREE.Group();
    var isLeaf = kind === 'bananaLeaf';
    var mat = paperMaterial(isLeaf ? 0x6f8f45 : 0xf3ead6, isLeaf ? 0.55 : 0.86);

    var base = boxMesh(2.6, 0.05, 2.2, mat);
    base.position.y = 0.05;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    var flaps = [];
    function addFlap(px, pz, w, d, axis, offsetSign, rotSign) {
      var pivot = new THREE.Group();
      pivot.position.set(px, 0.075, pz);
      var mesh = boxMesh(w, 0.04, d, mat);
      mesh.position.set(
        axis === 'z' ? (offsetSign * w) / 2 : 0,
        0,
        axis === 'x' ? (offsetSign * d) / 2 : 0
      );
      mesh.castShadow = true;
      pivot.add(mesh);
      g.add(pivot);
      flaps.push({ pivot: pivot, axis: axis, rotSign: rotSign });
    }
    addFlap(-1.3, 0, 0.9, 2.2, 'z', -1, -1);
    addFlap(1.3, 0, 0.9, 2.2, 'z', 1, 1);
    addFlap(0, 1.1, 2.6, 0.9, 'x', 1, -1);
    addFlap(0, -1.1, 2.6, 0.9, 'x', -1, 1);

    return {
      group: g,
      type: 'wrapper',
      surfaceY: 0.08,
      innerRadius: 1.15,
      flaps: flaps,
      focus: {
        center: new THREE.Vector3(0, 0.4, 0),
        size: new THREE.Vector3(3.4, 1.2, 3.0)
      }
    };
  }

  // --------------------------------------------------------------- beverage
  function buildLiquidMesh(color, cup) {
    var geo = new THREE.CylinderGeometry(
      cup.innerRadiusTop,
      cup.innerRadiusBottom,
      1,
      48,
      1,
      false
    );
    var mat = new THREE.MeshPhysicalMaterial({
      color: color,
      roughness: 0.13,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.94,
      envMapIntensity: 1.0
    });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    return mesh;
  }

  function findSpec(id) {
    for (var i = 0; i < state.ingredients.length; i++) {
      if (state.ingredients[i].id === id) return state.ingredients[i];
    }
    return null;
  }

  function syncBeverage(initial) {
    var b = state.beverage;
    if (!b) return;
    var cup = state.vessel;

    var liquids = state.ingredients.filter(function (s) {
      return state.selected.has(s.id) && LIQUID_COLORS[s.visual] !== undefined;
    });
    liquids.sort(function (a, c) { return (a.layer || 0) - (c.layer || 0); });

    var available = cup.liquidTop - cup.liquidBottom;
    var thickness = clamp(available / Math.max(1, liquids.length), 0.35, 1.0);
    var bottom = cup.liquidBottom;
    var keep = {};

    liquids.forEach(function (spec) {
      keep[spec.id] = true;
      var mesh = b.liquids.get(spec.id);
      if (!mesh) {
        mesh = buildLiquidMesh(LIQUID_COLORS[spec.visual], cup);
        mesh.userData.height = 0.001;
        mesh.userData.bottom = bottom;
        mesh.userData.targetHeight = 0.001;
        mesh.userData.targetBottom = bottom;
        mesh.userData.removing = false;
        mesh.position.y = bottom;
        cup.group.add(mesh);
        b.liquids.set(spec.id, mesh);
        spawnPour(cup, LIQUID_COLORS[spec.visual], bottom + thickness);
      }
      mesh.userData.targetBottom = bottom;
      mesh.userData.targetHeight = thickness;
      mesh.userData.removing = false;
      bottom += thickness;
    });

    b.liquids.forEach(function (mesh, id) {
      if (!keep[id]) {
        mesh.userData.removing = true;
        mesh.userData.targetHeight = 0;
      }
    });

    syncToppings(initial);
  }

  function reconcileLiquids(dt) {
    var b = state.beverage;
    if (!b) return;
    var speed = Math.min(1, dt * 7);
    var finished = [];
    b.liquids.forEach(function (mesh, id) {
      var ud = mesh.userData;
      var targetH = ud.removing ? 0 : ud.targetHeight;
      var targetB = ud.removing ? ud.bottom : ud.targetBottom;
      ud.height += (targetH - ud.height) * speed;
      ud.bottom += (targetB - ud.bottom) * speed;
      mesh.visible = ud.height > 0.004;
      mesh.scale.y = Math.max(0.001, ud.height);
      mesh.position.y = ud.bottom + ud.height / 2;
      if (ud.removing && ud.height < 0.008) finished.push(id);
    });
    finished.forEach(function (id) {
      var mesh = b.liquids.get(id);
      if (mesh) {
        if (mesh.parent) mesh.parent.remove(mesh);
        disposeObject(mesh);
        b.liquids.delete(id);
      }
    });
  }

  function spawnPour(cup, color, surfaceY) {
    var mat = new THREE.MeshBasicMaterial({
      color: color,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    var stream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.028, 1.0, 8, 1, true),
      mat
    );
    stream.position.set(0, surfaceY + 0.6, 0);
    cup.group.add(stream);
    tween(0.95, function (e) {
      mat.opacity = Math.sin(Math.min(1, e) * PI) * 0.82;
      stream.scale.y = 0.4 + e * 1.5;
    }, {
      onComplete: function () {
        if (stream.parent) stream.parent.remove(stream);
        disposeObject(stream);
      }
    });
  }

  function liquidTopY() {
    if (!state.beverage || !state.vessel) return 0.1;
    var top = state.vessel.liquidBottom;
    state.beverage.liquids.forEach(function (m) {
      top = Math.max(top, m.userData.bottom + m.userData.height);
    });
    return top;
  }

  function makeIceCube() {
    var mat = new THREE.MeshPhysicalMaterial({
      color: 0xeaf7ff,
      roughness: 0.10,
      metalness: 0.0,
      transmission: 0.82,
      thickness: 0.38,
      ior: 1.31,
      transparent: true,
      opacity: 1.0,
      envMapIntensity: 1.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06
    });
    var mesh = new THREE.Mesh(roundedBoxGeometry(0.3, 0.3, 0.3, 0.05), mat);
    mesh.castShadow = true;
    return mesh;
  }

  function ensureIce(count) {
    var b = state.beverage;
    if (!b) return;
    while (b.ice.length < count) {
      var cube = makeIceCube();
      var ang = rand(0, TAU);
      var rad = rand(0.05, 0.46);
      cube.userData.target = new THREE.Vector3(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
      cube.userData.y = state.vessel.liquidTop + rand(0.5, 1.4);
      cube.userData.vy = rand(-0.6, 0.1);
      cube.userData.settled = false;
      cube.position.set(cube.userData.target.x, cube.userData.y, cube.userData.target.z);
      cube.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
      state.vessel.group.add(cube);
      b.ice.push(cube);
    }
    while (b.ice.length > count) {
      var c = b.ice.pop();
      if (c.parent) c.parent.remove(c);
      disposeObject(c);
    }
  }

  function updateIce(dt) {
    var b = state.beverage;
    if (!b || !b.ice.length) return;
    var top = liquidTopY();
    for (var i = 0; i < b.ice.length; i++) {
      var cube = b.ice[i];
      var targetY = Math.max(0.20, top - 0.16 + (i % 3) * 0.075);
      if (!cube.userData.settled) {
        cube.userData.vy -= 6.8 * dt;
        cube.userData.y += cube.userData.vy * dt;
        if (cube.userData.y <= targetY) {
          cube.userData.y = targetY;
          cube.userData.vy = -cube.userData.vy * 0.22;
          if (Math.abs(cube.userData.vy) < 0.5) cube.userData.settled = true;
        }
      } else {
        cube.userData.y += (targetY - cube.userData.y) * Math.min(1, dt * 5);
        cube.rotation.y += dt * 0.16;
      }
      cube.position.set(cube.userData.target.x, cube.userData.y, cube.userData.target.z);
    }
  }

  function makeBoba() {
    var mat = glossyMaterial(0x2a120a);
    var mesh = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 14), mat);
    mesh.castShadow = true;
    return mesh;
  }

  function ensureBoba(count) {
    var b = state.beverage;
    if (!b) return;
    while (b.boba.length < count) {
      var ball = makeBoba();
      var ang = rand(0, TAU);
      var rad = Math.sqrt(Math.random()) * 0.5;
      ball.userData.target = new THREE.Vector3(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
      ball.userData.y = state.vessel.liquidTop + rand(0.3, 1.1);
      ball.userData.vy = rand(-0.5, 0);
      ball.userData.settled = false;
      ball.position.set(ball.userData.target.x, ball.userData.y, ball.userData.target.z);
      state.vessel.group.add(ball);
      b.boba.push(ball);
    }
    while (b.boba.length > count) {
      var c = b.boba.pop();
      if (c.parent) c.parent.remove(c);
      disposeObject(c);
    }
  }

  function updateBoba(dt) {
    var b = state.beverage;
    if (!b || !b.boba.length) return;
    var baseY = state.vessel.liquidBottom + 0.09;
    for (var i = 0; i < b.boba.length; i++) {
      var ball = b.boba[i];
      var targetY = baseY + (i % 4) * 0.055;
      if (!ball.userData.settled) {
        ball.userData.vy -= 7.5 * dt;
        ball.userData.y += ball.userData.vy * dt;
        if (ball.userData.y <= targetY) {
          ball.userData.y = targetY;
          ball.userData.vy = -ball.userData.vy * 0.18;
          if (Math.abs(ball.userData.vy) < 0.45) ball.userData.settled = true;
        }
      } else {
        ball.userData.y += (targetY - ball.userData.y) * Math.min(1, dt * 6);
      }
      ball.position.set(ball.userData.target.x, ball.userData.y, ball.userData.target.z);
    }
  }

  function makeCream() {
    var g = new THREE.Group();
    var mat = new THREE.MeshStandardMaterial({
      color: 0xfffaf2,
      roughness: 0.55,
      metalness: 0.0
    });
    var layers = [
      { r: 0.5, y: 0.08, sy: 0.55 },
      { r: 0.37, y: 0.26, sy: 0.6 },
      { r: 0.24, y: 0.42, sy: 0.7 }
    ];
    layers.forEach(function (l) {
      var m = new THREE.Mesh(new THREE.SphereGeometry(l.r, 24, 16), mat);
      m.scale.set(1, l.sy, 1);
      m.position.y = l.y;
      m.castShadow = true;
      g.add(m);
    });
    var tip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 18), mat);
    tip.position.y = 0.6;
    tip.castShadow = true;
    g.add(tip);
    return g;
  }

  function ensureCream(count) {
    var b = state.beverage;
    if (!b) return;
    if (count > 0 && !b.cream) {
      var cream = makeCream();
      cream.position.y = liquidTopY() + 0.02;
      cream.scale.setScalar(0.001);
      state.vessel.group.add(cream);
      b.cream = cream;
      tween(0.7, function (e) {
        cream.scale.setScalar(Math.max(0.001, e));
      }, { ease: easeOutBack });
    } else if (count === 0 && b.cream) {
      var old = b.cream;
      b.cream = null;
      tween(0.35, function (e) {
        old.scale.setScalar(Math.max(0.001, 1 - e));
      }, {
        onComplete: function () {
          if (old.parent) old.parent.remove(old);
          disposeObject(old);
        }
      });
    }
  }

  function updateCream() {
    var b = state.beverage;
    if (!b || !b.cream) return;
    b.cream.position.y = liquidTopY() + 0.02;
  }

  function makeShavings() {
    var g = new THREE.Group();
    var mat = glossyMaterial(0x3a1c10);
    for (var i = 0; i < 22; i++) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.011, 0.08), mat);
      var ang = rand(0, TAU);
      var rad = Math.sqrt(Math.random()) * 0.26;
      m.position.set(Math.cos(ang) * rad, rand(0, 0.05), Math.sin(ang) * rad);
      m.rotation.set(rand(0, PI), rand(0, PI), rand(0, PI));
      g.add(m);
    }
    return g;
  }

  // Shavings duduk di puncak whipped cream; tanpa cream, menempel di permukaan
  // minuman. Angka 0.56 mengikuti puncak dome cream (lihat makeCream).
  function shavingSurfaceOffset() {
    var b = state.beverage;
    return b && b.cream ? 0.56 : 0.035;
  }

  function ensureShavings(count) {
    var b = state.beverage;
    if (!b) return;
    if (count > 0 && !b.shavings) {
      var sh = makeShavings();
      sh.position.y = liquidTopY() + shavingSurfaceOffset();
      sh.scale.setScalar(0.001);
      state.vessel.group.add(sh);
      b.shavings = sh;
      tween(0.5, function (e) { sh.scale.setScalar(Math.max(0.001, e)); });
    } else if (count === 0 && b.shavings) {
      var old = b.shavings;
      b.shavings = null;
      if (old.parent) old.parent.remove(old);
      disposeObject(old);
    }
  }

  function updateShavings() {
    var b = state.beverage;
    if (!b || !b.shavings) return;
    b.shavings.position.y = liquidTopY() + shavingSurfaceOffset();
  }

  function syncToppings(initial) {
    var has = function (visual) {
      return state.ingredients.some(function (s) {
        return state.selected.has(s.id) && s.visual === visual;
      });
    };
    ensureIce(has('ice') ? 6 : 0);
    ensureBoba(has('boba') ? 16 : 0);
    ensureCream(has('whippedCream') ? 1 : 0);
    ensureShavings(
      has('chocolateShaving') || has('matchaDust') || has('tiramisuDust') ? 1 : 0
    );
  }

  // --------------------------------------------------------------- food
  function descriptorFor(spec) {
    var v = spec.visual || '';
    var group = spec.group || '';

    switch (v) {
      case 'friedRice':
        return { shape: 'mound', color: 0xd9a24a, size: [1.4, 0.62, 1.4], speckle: 0x9c5a1e };
      case 'rice':
      case 'nasi':
        return { shape: 'mound', color: 0xf3ebd8, size: [1.4, 0.58, 1.4] };
      case 'noodles':
      case 'mie':
        return { shape: 'noodles', color: 0xe8c26a, size: [1.35, 0.5, 1.35] };
      case 'lontong':
        return { shape: 'slab', color: 0xf1ead3, size: [1.1, 0.4, 0.75] };
      case 'breadSlice':
        return { shape: 'slab', color: 0xe9c98d, size: [1.1, 0.16, 1.0] };
      case 'bunBottom':
        return { shape: 'bunBottom', color: 0xd7a15c, size: [1.15, 0.42, 1.15] };
      case 'bunTop':
        return { shape: 'bunTop', color: 0xd7a15c, size: [1.15, 0.55, 1.15] };
      case 'chicken':
      case 'ayam':
        return { shape: 'pieces', color: 0xb06b33, size: [0.26, 0.18, 0.26], count: 6 };
      case 'patty':
        return { shape: 'disc', color: 0x6b3f24, size: [1.0, 0.22, 1.0] };
      case 'kebabMeat':
        return { shape: 'strips', color: 0x8a4a26, size: [0.8, 0.14, 0.36], count: 7 };
      case 'meatball':
      case 'bakso':
        return { shape: 'balls', color: 0x8a5a3a, size: [0.17], count: 5 };
      case 'egg':
      case 'friedEgg':
        return { shape: 'egg', color: 0xfffaf0, yolk: 0xf4b53a, size: [0.72, 0.5] };
      case 'boiledEgg':
        return { shape: 'eggHalf', color: 0xfffaf0, yolk: 0xf4b53a, size: [0.5] };
      case 'tofu':
        return { shape: 'cubes', color: 0xf3e6c8, size: [0.3, 0.3, 0.3], count: 4 };
      case 'sausage':
      case 'sosis':
        return { shape: 'sticks', color: 0xa8442f, size: [0.16, 0.66], count: 3 };
      case 'cucumber':
        return { shape: 'slices', color: 0x8fbf5a, size: [0.28, 0.06], count: 4 };
      case 'tomato':
        return { shape: 'slices', color: 0xd94b35, size: [0.26, 0.08], count: 4 };
      case 'lettuce':
      case 'sawi':
      case 'selada':
      case 'vegetable':
      case 'vegetableMix':
        return { shape: 'leaves', color: 0x5f9e3e, size: [0.55, 0.35], count: 5 };
      case 'onion':
      case 'bawang':
      case 'scallion':
        return { shape: 'bits', color: 0x9a7b3a, size: [0.07, 0.05, 0.07], count: 14 };
      case 'petai':
        return { shape: 'bits', color: 0x6f9a3a, size: [0.09, 0.04, 0.16], count: 8 };
      case 'sauce':
        return { shape: 'blob', color: 0x8a3b1e, size: [0.5, 0.1, 0.4] };
      case 'sambal':
        return { shape: 'blob', color: 0xc0392b, size: [0.45, 0.09, 0.38] };
      case 'peanutSauce':
        return { shape: 'blob', color: 0xc98a2e, size: [0.55, 0.1, 0.45] };
      case 'chocolateSauce':
        return { shape: 'blob', color: 0x3a1c10, size: [0.5, 0.1, 0.4] };
      case 'broth':
      case 'kuah':
      case 'misoBroth':
        return { shape: 'liquid', color: 0xc79a52, size: [1.1, 0.32, 1.1] };
      case 'cracker':
        return { shape: 'crackers', color: 0xe8c88a, size: [0.34, 0.05], count: 2 };
      case 'cheese':
        return { shape: 'slices', color: 0xf2c14e, size: [0.5, 0.04, 0.5], count: 3 };
      case 'cheeseShred':
      case 'mozzarella':
        return { shape: 'shreds', color: 0xf6e3a8, size: [0.08], count: 18 };
      case 'chocolateShaving':
        return { shape: 'shreds', color: 0x3a1c10, size: [0.06], count: 18 };
      case 'matchaDust':
        return { shape: 'shreds', color: 0x6f8f3a, size: [0.05], count: 22 };
      case 'tiramisuDust':
        return { shape: 'shreds', color: 0x5a3a24, size: [0.05], count: 22 };
      default:
        break;
    }

    if (group === 'protein') {
      return { shape: 'pieces', color: 0xa9622f, size: [0.24, 0.16, 0.24], count: 5 };
    }
    if (group === 'vegetable') {
      return { shape: 'leaves', color: 0x5f9e3e, size: [0.5, 0.32], count: 4 };
    }
    if (group === 'sauce') {
      return { shape: 'blob', color: 0x8a3b1e, size: [0.5, 0.1, 0.4] };
    }
    if (group === 'topping') {
      return { shape: 'bits', color: 0xc98a2e, size: [0.07, 0.05, 0.07], count: 10 };
    }
    return { shape: 'mound', color: 0xe7d3a8, size: [1.2, 0.4, 1.2] };
  }

  function addMound(parent, desc, mat) {
    var geo = new THREE.SphereGeometry(1, 32, 20, 0, TAU, 0, PI / 2);
    var pos = geo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i);
      var y = pos.getY(i);
      var z = pos.getZ(i);
      var n = (Math.sin(x * 9.1 + y * 7.3 + z * 5.7) +
        Math.cos(x * 13.0 - z * 8.0)) * 0.5;
      pos.setXYZ(i, x * (1 + n * 0.025), y * (1 + n * 0.06), z * (1 + n * 0.025));
    }
    geo.computeVertexNormals();
    var mesh = new THREE.Mesh(geo, mat);
    mesh.scale.set(desc.size[0], desc.size[1], desc.size[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);

    if (desc.speckle !== undefined) {
      var speckMat = solidMaterial(desc.speckle, 0.8);
      for (var s = 0; s < 16; s++) {
        var bit = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), speckMat);
        var ang = rand(0, TAU);
        var rad = Math.sqrt(Math.random()) * 0.8;
        bit.position.set(
          Math.cos(ang) * rad * desc.size[0],
          rand(0.28, 0.5) * desc.size[1] + 0.02,
          Math.sin(ang) * rad * desc.size[2]
        );
        parent.add(bit);
      }
    }
  }

  function addNoodles(parent, desc, mat) {
    var w = desc.size[0];
    var h = desc.size[1];
    for (var i = 0; i < 9; i++) {
      var pts = [];
      var a0 = rand(0, TAU);
      for (var p = 0; p <= 6; p++) {
        var a = a0 + p * 0.9;
        var r = 0.15 + (p / 6) * 0.75;
        pts.push(new THREE.Vector3(
          Math.cos(a) * r * w,
          h * (0.55 + Math.sin(p * 1.7 + i) * 0.12),
          Math.sin(a) * r * w
        ));
      }
      var curve = new THREE.CatmullRomCurve3(pts);
      var tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.045, 6, false), mat);
      tube.castShadow = true;
      parent.add(tube);
    }
  }

  function addBlob(parent, desc, mat) {
    var mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
    mesh.scale.set(desc.size[0], desc.size[1], desc.size[2]);
    mesh.position.y = desc.size[1];
    mesh.castShadow = true;
    parent.add(mesh);
  }

  function buildShape(parent, desc) {
    var mat;
    if (desc.shape === 'blob' || desc.shape === 'liquid') {
      mat = glossyMaterial(desc.color);
    } else {
      mat = solidMaterial(desc.color, desc.shape === 'mound' ? 0.85 : 0.72);
    }

    switch (desc.shape) {
      case 'mound':
        addMound(parent, desc, mat);
        break;
      case 'noodles':
        addNoodles(parent, desc, mat);
        break;
      case 'slab': {
        var slab = new THREE.Mesh(
          roundedBoxGeometry(desc.size[0], desc.size[1], desc.size[2], 0.06),
          mat
        );
        slab.position.y = desc.size[1] / 2;
        slab.castShadow = true;
        parent.add(slab);
        break;
      }
      case 'bunBottom': {
        var bb = new THREE.Mesh(
          new THREE.CylinderGeometry(desc.size[0] * 0.5, desc.size[0] * 0.46, desc.size[1], 32),
          mat
        );
        bb.position.y = desc.size[1] / 2;
        bb.castShadow = true;
        parent.add(bb);
        break;
      }
      case 'bunTop': {
        var bt = new THREE.Mesh(
          new THREE.SphereGeometry(desc.size[0] * 0.5, 32, 20, 0, TAU, 0, PI / 2),
          mat
        );
        bt.scale.y = desc.size[1] / (desc.size[0] * 0.5);
        bt.castShadow = true;
        parent.add(bt);
        var sesame = solidMaterial(0xf6e6c4, 0.7);
        for (var s = 0; s < 12; s++) {
          var seed = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), sesame);
          var ang = rand(0, TAU);
          var rad = Math.sqrt(Math.random()) * desc.size[0] * 0.36;
          seed.position.set(
            Math.cos(ang) * rad,
            Math.sqrt(Math.max(0, 1 - (rad / (desc.size[0] * 0.5)) * (rad / (desc.size[0] * 0.5)))) * desc.size[1] * 0.7 + 0.02,
            Math.sin(ang) * rad
          );
          parent.add(seed);
        }
        break;
      }
      case 'disc': {
        var disc = new THREE.Mesh(
          new THREE.CylinderGeometry(desc.size[0] * 0.5, desc.size[0] * 0.5, desc.size[1], 32),
          mat
        );
        disc.position.y = desc.size[1] / 2;
        disc.castShadow = true;
        parent.add(disc);
        break;
      }
      case 'pieces':
      case 'cubes':
      case 'strips':
      case 'bits':
      case 'shreds': {
        var count = desc.count || 5;
        for (var i = 0; i < count; i++) {
          var m;
          if (desc.shape === 'cubes') {
            m = new THREE.Mesh(new THREE.BoxGeometry(desc.size[0], desc.size[1], desc.size[2]), mat);
          } else if (desc.shape === 'strips') {
            m = new THREE.Mesh(new THREE.BoxGeometry(desc.size[0], desc.size[1], desc.size[2]), mat);
            m.rotation.y = rand(-0.5, 0.5);
          } else if (desc.shape === 'bits' || desc.shape === 'shreds') {
            m = new THREE.Mesh(new THREE.BoxGeometry(desc.size[0], desc.size[1], desc.size[2]), mat);
            m.rotation.set(rand(0, PI), rand(0, PI), rand(0, PI));
          } else {
            m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), mat);
            m.scale.set(desc.size[0], desc.size[1], desc.size[2]);
            m.rotation.set(rand(0, PI), rand(0, PI), rand(0, PI));
          }
          var spread = desc.shape === 'shreds' || desc.shape === 'bits' ? 0.55 : 0.42;
          var ang = rand(0, TAU);
          var rad = Math.sqrt(Math.random()) * spread;
          m.position.set(
            Math.cos(ang) * rad,
            desc.shape === 'shreds' ? rand(0.05, 0.5) : rand(0.05, 0.28),
            Math.sin(ang) * rad
          );
          m.castShadow = true;
          parent.add(m);
        }
        break;
      }
      case 'balls': {
        var ballCount = desc.count || 4;
        for (var b = 0; b < ballCount; b++) {
          var ball = new THREE.Mesh(
            new THREE.SphereGeometry(desc.size[0], 20, 14),
            mat
          );
          var ba = rand(0, TAU);
          var br = Math.sqrt(Math.random()) * 0.4;
          ball.position.set(
            Math.cos(ba) * br,
            desc.size[0] + rand(0, 0.06),
            Math.sin(ba) * br
          );
          ball.castShadow = true;
          parent.add(ball);
        }
        break;
      }
      case 'egg': {
        var white = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), solidMaterial(desc.color, 0.6));
        white.scale.set(desc.size[0], 0.1, desc.size[1]);
        white.position.y = 0.08;
        white.castShadow = true;
        parent.add(white);
        var yolk = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), glossyMaterial(desc.yolk));
        yolk.scale.set(0.19, 0.12, 0.19);
        yolk.position.set(0.03, 0.15, 0.0);
        parent.add(yolk);
        break;
      }
      case 'eggHalf': {
        var half = new THREE.Mesh(
          new THREE.SphereGeometry(desc.size[0], 24, 16, 0, TAU, 0, PI / 2),
          solidMaterial(desc.color, 0.6)
        );
        half.castShadow = true;
        parent.add(half);
        var hy = new THREE.Mesh(new THREE.SphereGeometry(desc.size[0] * 0.55, 18, 12), glossyMaterial(desc.yolk));
        hy.scale.y = 0.5;
        hy.position.y = desc.size[0] * 0.42;
        parent.add(hy);
        break;
      }
      case 'sticks': {
        var stickCount = desc.count || 3;
        for (var k = 0; k < stickCount; k++) {
          var stick = new THREE.Mesh(
            new THREE.CapsuleGeometry(desc.size[0], desc.size[1], 6, 12),
            mat
          );
          stick.rotation.z = PI / 2;
          stick.position.set(rand(-0.35, 0.35), desc.size[0] + rand(0, 0.08), rand(-0.3, 0.3));
          stick.castShadow = true;
          parent.add(stick);
        }
        break;
      }
      case 'slices': {
        var sliceCount = desc.count || 4;
        for (var sl = 0; sl < sliceCount; sl++) {
          var slice = new THREE.Mesh(
            new THREE.CylinderGeometry(desc.size[0], desc.size[0], desc.size[1], 24),
            mat
          );
          slice.position.set(rand(-0.4, 0.4), desc.size[1] / 2 + rand(0, 0.12), rand(-0.4, 0.4));
          slice.rotation.set(rand(-0.3, 0.3), rand(0, PI), rand(-0.3, 0.3));
          slice.castShadow = true;
          parent.add(slice);
        }
        break;
      }
      case 'leaves': {
        var leafCount = desc.count || 4;
        for (var lf = 0; lf < leafCount; lf++) {
          var leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), mat);
          leaf.scale.set(desc.size[0], 0.05, desc.size[1]);
          leaf.position.set(rand(-0.35, 0.35), 0.08 + lf * 0.015, rand(-0.35, 0.35));
          leaf.rotation.y = rand(0, TAU);
          leaf.castShadow = true;
          parent.add(leaf);
        }
        break;
      }
      case 'blob':
        addBlob(parent, desc, mat);
        break;
      case 'liquid': {
        var liquid = new THREE.Mesh(
          new THREE.CylinderGeometry(desc.size[0] * 0.5, desc.size[0] * 0.46, desc.size[1], 48),
          mat
        );
        liquid.position.y = desc.size[1] / 2;
        liquid.receiveShadow = true;
        parent.add(liquid);
        break;
      }
      case 'crackers': {
        var crackerCount = desc.count || 2;
        for (var cr = 0; cr < crackerCount; cr++) {
          var cracker = new THREE.Mesh(
            new THREE.CylinderGeometry(desc.size[0], desc.size[0], desc.size[1], 20),
            mat
          );
          cracker.position.set(rand(-0.3, 0.3), desc.size[1] / 2, rand(-0.3, 0.3));
          cracker.rotation.z = rand(-0.2, 0.2);
          cracker.castShadow = true;
          parent.add(cracker);
        }
        break;
      }
      default: {
        var fallback = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 14), mat);
        fallback.scale.y = 0.5;
        fallback.position.y = 0.2;
        parent.add(fallback);
        break;
      }
    }
  }

  function motionDuration(motion) {
    switch (motion) {
      case 'fall': return 0.95;
      case 'pour': return 1.2;
      case 'place': return 0.72;
      case 'layer': return 0.95;
      case 'sprinkle': return 0.85;
      case 'assembly': return 0.9;
      case 'liquid': return 1.3;
      default: return 0.85;
    }
  }

  function foodBaseHeight() {
    var base = null;
    for (var i = 0; i < state.ingredients.length; i++) {
      var s = state.ingredients[i];
      if (state.selected.has(s.id) && s.group === 'base') {
        base = s;
        break;
      }
    }
    if (!base) return 0.18;
    var d = descriptorFor(base);
    if (d.shape === 'mound') return d.size[1] * 0.92;
    if (d.shape === 'noodles') return d.size[1] * 0.75;
    if (d.shape === 'slab' || d.shape === 'disc' || d.shape === 'bunBottom') {
      return d.size[1];
    }
    if (d.shape === 'strips') return d.size[1] + 0.06;
    if (d.shape === 'liquid') return d.size[1] * 0.9;
    return 0.22;
  }

  function addFoodItem(spec, delay) {
    var group = new THREE.Group();
    var desc = descriptorFor(spec);
    buildShape(group, desc);

    var vessel = state.vessel;
    var spread = vessel.type === 'plate' ? 2.1 : vessel.type === 'bowl' ? 1.35 : 1.55;
    var isBase = spec.group === 'base';
    var x = isBase ? 0 : (spec.anchorX - 0.5) * spread * 2;
    var z = isBase ? 0 : (spec.anchorY - 0.5) * spread * 2;
    var layerLift = isBase ? 0 : clamp((spec.layer || 0) * 0.004, 0, 0.12);
    var targetY = isBase
      ? vessel.surfaceY
      : vessel.surfaceY + foodBaseHeight() + 0.05 + layerLift;
    var startY = targetY + (isBase ? 0.7 : 1.5);

    group.position.set(x, startY, z);
    group.rotation.y = rand(-0.35, 0.35);
    var startScale = isBase ? 0.55 : 0.72;
    group.scale.setScalar(startScale);
    vessel.group.add(group);

    var item = { group: group, removing: false };
    state.food.items.set(spec.id, item);

    tween(motionDuration(spec.motion), function (e, p) {
      group.position.y = THREE.MathUtils.lerp(startY, targetY, e);
      group.scale.setScalar(THREE.MathUtils.lerp(startScale, 1, easeOutCubic(p)));
      group.rotation.y = (1 - e) * (spec.anchorX < 0.5 ? -0.5 : 0.5);
    }, { delay: delay || 0, ease: easeOutBounce });

    return item;
  }

  function removeFoodItem(id) {
    var item = state.food && state.food.items.get(id);
    if (!item || item.removing) return;
    item.removing = true;
    var startY = item.group.position.y;
    tween(0.38, function (e) {
      item.group.scale.setScalar(Math.max(0.001, 1 - e));
      item.group.position.y = startY + e * 0.4;
    }, {
      ease: easeInOutCubic,
      onComplete: function () {
        if (item.group.parent) item.group.parent.remove(item.group);
        disposeObject(item.group);
        state.food.items.delete(id);
      }
    });
  }

  function syncFood(initial) {
    var f = state.food;
    if (!f) return;
    var selected = state.ingredients.filter(function (s) {
      return state.selected.has(s.id);
    });
    var keep = {};
    selected.forEach(function (s) { keep[s.id] = true; });

    f.items.forEach(function (item, id) {
      if (!keep[id]) removeFoodItem(id);
    });

    selected.sort(function (a, b) { return (a.layer || 0) - (b.layer || 0); });
    var delay = 0;
    selected.forEach(function (spec) {
      if (!f.items.has(spec.id)) {
        addFoodItem(spec, initial ? delay : 0);
        if (initial) delay += 0.11;
      }
    });
  }

  // --------------------------------------------------------------- fold
  function applyFold(folded) {
    var vessel = state.vessel;
    if (!vessel) return;

    if (vessel.type === 'wrapper' && vessel.flaps) {
      var target = folded ? PI * 0.86 : 0;
      vessel.flaps.forEach(function (flap) {
        var from = flap.pivot.rotation[flap.axis] || 0;
        var to = flap.rotSign * target;
        tween(0.7, function (e) {
          flap.pivot.rotation[flap.axis] = THREE.MathUtils.lerp(from, to, e);
        }, { ease: easeInOutCubic });
      });
      return;
    }

    if (vessel.lid) {
      if (folded) {
        vessel.lid.visible = true;
        vessel.lid.scale.setScalar(1);
        var startY = vessel.lidClosedY + 1.4;
        tween(0.62, function (e) {
          vessel.lid.position.y = THREE.MathUtils.lerp(startY, vessel.lidClosedY, e);
          vessel.lid.rotation.x = (1 - e) * -0.35;
        }, { ease: easeOutBack });
      } else {
        var fromY = vessel.lid.position.y;
        tween(0.4, function (e) {
          vessel.lid.position.y = THREE.MathUtils.lerp(fromY, vessel.lidClosedY + 1.4, e);
          vessel.lid.rotation.x = e * 0.35;
        }, {
          ease: easeInOutCubic,
          onComplete: function () {
            vessel.lid.visible = false;
            vessel.lid.position.y = vessel.lidClosedY;
            vessel.lid.rotation.x = 0;
          }
        });
      }
    }
  }

  // --------------------------------------------------------------- commands
  function clearScene() {
    while (root.children.length) {
      var child = root.children.pop();
      disposeObject(child);
    }
    state.vessel = null;
    state.food = null;
    state.beverage = null;
    anims.length = 0;
    camBase.ready = false;
  }

  function configure(cfg) {
    if (!cfg) return;
    try {
      clearScene();
      state.config = cfg;
      state.kind = cfg.kind === 'beverage' ? 'beverage' : 'food';
      state.serviceType = cfg.serviceType || 'takeaway';
      state.vesselKind = cfg.vessel ? cfg.vessel.kind : 'plate';
      state.selected = new Set(cfg.selected || []);
      state.ingredients = cfg.ingredients || [];
      state.folded = !!cfg.folded;

      state.vessel = buildVessel(state.vesselKind, state.kind);
      root.add(state.vessel.group);
      frameView();

      if (state.kind === 'beverage') {
        state.beverage = {
          liquids: new Map(),
          ice: [],
          boba: [],
          cream: null,
          shavings: null
        };
        syncBeverage(true);
      } else {
        state.food = { items: new Map() };
        syncFood(true);
      }

      if (state.folded) applyFold(true);

      emit('configured', { kind: state.kind, vessel: state.vesselKind });
    } catch (e) {
      fail(e && e.message ? e.message : e);
    }
  }

  function addIngredient(id) {
    if (!state.config || state.selected.has(id)) return;
    state.selected.add(id);
    var spec = findSpec(id);
    if (!spec) return;
    if (state.kind === 'beverage') {
      syncBeverage(false);
    } else if (state.food) {
      addFoodItem(spec, 0);
    }
  }

  function removeIngredient(id) {
    if (!state.config) return;
    state.selected.delete(id);
    if (state.kind === 'beverage') {
      syncBeverage(false);
    } else if (state.food) {
      removeFoodItem(id);
    }
  }

  function handle(cmd) {
    if (!cmd || !cmd.type) return;
    if (!initialized) {
      pendingCommands.push(cmd);
      return;
    }
    switch (cmd.type) {
      case 'configure':
        configure(cmd.config);
        break;
      case 'select':
        addIngredient(cmd.id);
        break;
      case 'deselect':
        removeIngredient(cmd.id);
        break;
      case 'setFolded':
        state.folded = !!cmd.folded;
        applyFold(state.folded);
        break;
      case 'replay':
      case 'reset':
        if (state.config) configure(state.config);
        break;
      case 'pause':
        paused = true;
        stopLoop();
        break;
      case 'resume':
        paused = false;
        startLoop();
        break;
      case 'quality':
        setQuality(cmd.level || 'high');
        break;
      default:
        break;
    }
  }

  window.AssemblyScene = {
    handle: handle,
    setPaused: function (value) {
      paused = !!value;
      if (paused) stopLoop(); else startLoop();
    },
    setQuality: setQuality,
    debug: function () {
      return {
        kind: state.kind,
        vessel: state.vessel ? state.vessel.type : null,
        children: root ? root.children.length : 0,
        selected: state.selected.size,
        hasRenderer: !!renderer,
        quality: quality
      };
    },
    // Utilitas diagnosa (dipakai preview/QA): majukan simulasi tanpa menunggu
    // frame berikutnya, lalu render sekali.
    finish: function (seconds) {
      var total = seconds || 4;
      var step = 1 / 60;
      for (var t = 0; t < total; t += step) {
        stepAnims(step);
        if (state.beverage) {
          reconcileLiquids(step);
          updateIce(step);
          updateBoba(step);
          updateCream();
          updateShavings();
        }
      }
      if (renderer && scene && camera) renderer.render(scene, camera);
    },
    version: '1.0.0'
  };

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(init, 0);
  } else {
    document.addEventListener('DOMContentLoaded', init);
  }
})();
