"use strict";
/* Sky Rings: Canyon Run — world building: canyon, river, forest, sky. */
window.SR = window.SR || {};
SR.World = (function () {
  var T = THREE;
  function hash(x, z) { var s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
  function noise(x, z) {
    var xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
    var u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    return hash(xi, zi) * (1 - u) * (1 - v) + hash(xi + 1, zi) * u * (1 - v) +
           hash(xi, zi + 1) * (1 - u) * v + hash(xi + 1, zi + 1) * u * v;
  }
  function fbm(x, z) {
    return noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1 + 3) * 0.28 + noise(x * 4.3 + 13, z * 4.3 + 9) * 0.17;
  }
  function centerX(z) { return 300 * Math.sin(z * 0.0011) + 130 * Math.sin(z * 0.00043 + 1.7); }
  function smooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  var START = { x: 0, z: 620, y: 10 }, LAND = { z: -4950 };
  LAND.x = centerX(LAND.z) + 150;

  function rawHeight(x, z) {
    var d = Math.abs(x - centerX(z));
    var wall = smooth(150, 620, d);
    var ridge = fbm(x * 0.0016, z * 0.0016);
    var h = 4 + Math.pow(wall, 1.5) * (150 + ridge * 330);
    h += smooth(700, 2400, d) * 260 * fbm(x * 0.0006 + 4, z * 0.0006);
    h += (fbm(x * 0.012, z * 0.012) - 0.5) * 14 * (0.25 + wall);
    /* strata terracing on the walls */
    if (wall > 0.08 && wall < 0.92) h = h * 0.82 + Math.round(h / 26) * 26 * 0.18;
    return h;
  }
  function flatten(h, x, z, cx, cz, hw, hl, target) {
    var dx = Math.max(0, Math.abs(x - cx) - hw), dz = Math.max(0, Math.abs(z - cz) - hl);
    var t = smooth(0, 190, Math.sqrt(dx * dx + dz * dz));
    return target * (1 - t) + h * t;
  }
  function heightAt(x, z) {
    var h = rawHeight(x, z);
    h = flatten(h, x, z, START.x, 330, 55, 330, 10);          /* takeoff strip */
    h = flatten(h, x, z, LAND.x, LAND.z, 55, 300, 10);       /* landing strip */
    return h;
  }

  var sun, hemi, skyMat, clouds = [], falls = [], riverMat;
  function build(scene) {
    scene.fog = new T.FogExp2(0xc8d8ee, 0.00016);
    hemi = new T.HemisphereLight(0xbdd7ff, 0x8a6a4a, 0.85); scene.add(hemi);
    sun = new T.DirectionalLight(0xffe3b3, 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -260; sun.shadow.camera.right = 260;
    sun.shadow.camera.top = 260; sun.shadow.camera.bottom = -260;
    sun.shadow.camera.near = 10; sun.shadow.camera.far = 1600;
    sun.shadow.bias = -0.0006;
    scene.add(sun); scene.add(sun.target);

    /* sky dome with gradient + sun glow */
    skyMat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color(0x2e6fd8) }, mid: { value: new T.Color(0x9fc8f2) },
                  bot: { value: new T.Color(0xf6d9ae) }, sunDir: { value: new T.Vector3(0.4, 0.5, -0.6) },
                  sunCol: { value: new T.Color(0xffe9bb) } },
      vertexShader: "varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top,mid,bot,sunCol; uniform vec3 sunDir; varying vec3 vD;" +
        "void main(){ float h=clamp(vD.y,-0.12,1.0);" +
        " vec3 c=h<0.18?mix(bot,mid,smoothstep(-0.12,0.18,h)):mix(mid,top,smoothstep(0.18,0.75,h));" +
        " float s=max(dot(normalize(vD),normalize(sunDir)),0.0);" +
        " c+=sunCol*(pow(s,160.0)*2.6+pow(s,6.0)*0.55);" +
        " gl_FragColor=vec4(c,1.0); }"
    });
    var sky = new T.Mesh(new T.SphereGeometry(9000, 24, 16), skyMat);
    sky.name = "sky"; scene.add(sky);

    /* terrain */
    var SIZE = 7600, SEG = 220;
    var geo = new T.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
    var cSand = new T.Color(0xe8b45e), cRock = new T.Color(0xb0522a), cRock2 = new T.Color(0xd97e3f),
        cGrass = new T.Color(0x4f9a34), cPine = new T.Color(0x1f6b35), cSnow = new T.Color(0xf4f7fb),
        c = new T.Color();
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), z = pos.getZ(i) - 2100;
      pos.setZ(i, z);
      var h = heightAt(x, z);
      pos.setY(i, h);
      var slope = Math.abs(heightAt(x + 14, z) - h) + Math.abs(heightAt(x, z + 14) - h);
      var n = fbm(x * 0.01 + 9, z * 0.01);
      if (h < 16) c.copy(cSand).lerp(cGrass, smooth(8, 16, h) * (0.4 + n * 0.6));
      else if (h < 90) c.copy(cGrass).lerp(cPine, n);
      else if (h < 300) c.copy(cRock).lerp(cRock2, (Math.sin(h * 0.24) * 0.5 + 0.5) * 0.8 + n * 0.2);
      else c.copy(cRock2).lerp(cSnow, smooth(300, 430, h));
      if (slope > 16) c.lerp(cRock, Math.min(0.75, slope / 40));
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    var terrain = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 }));
    terrain.receiveShadow = true;
    scene.add(terrain);

    /* river ribbon along the canyon floor */
    var pts = [];
    for (var rz = 900; rz >= -5600; rz -= 90) pts.push(new T.Vector3(centerX(rz), 3.2, rz));
    var curve = new T.CatmullRomCurve3(pts);
    var rGeo = new T.TubeGeometry(curve, 220, 46, 8, false);
    rGeo.scale(1, 0.06, 1);
    riverMat = new T.MeshStandardMaterial({ color: 0x1a86d8, roughness: 0.08, metalness: 0.85,
      emissive: 0x113a5e, emissiveIntensity: 0.55, transparent: true, opacity: 0.94 });
    var river = new T.Mesh(rGeo, riverMat);
    river.position.y = 3.4; river.receiveShadow = true;
    scene.add(river);

    buildForest(scene); buildRocks(scene); buildBridges(scene);
    buildFalls(scene); buildCaves(scene); buildRunways(scene); buildClouds(scene);
    return { sun: sun };
  }

  function scatter(count, test) {
    var out = [], guard = 0;
    while (out.length < count && guard++ < count * 30) {
      var z = 800 - Math.random() * 6400, x = centerX(z) + (Math.random() - 0.5) * 1900;
      var h = heightAt(x, z);
      if (test(x, z, h)) out.push({ x: x, z: z, h: h });
    }
    return out;
  }
  function buildForest(scene) {
    var spots = scatter(2400, function (x, z, h) {
      return h > 14 && h < 210 && Math.abs(x - centerX(z)) > 120;
    });
    var trunk = new T.InstancedMesh(new T.CylinderGeometry(0.5, 0.8, 5, 5),
      new T.MeshStandardMaterial({ color: 0x5a3d24, roughness: 1 }), spots.length);
    var crown = new T.InstancedMesh(new T.ConeGeometry(4.2, 13, 7),
      new T.MeshStandardMaterial({ color: 0x2e6334, roughness: 0.9, flatShading: true }), spots.length);
    var m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3();
    spots.forEach(function (sp, i) {
      var sc = 0.8 + hash(sp.x, sp.z) * 1.1;
      q.setFromAxisAngle(new T.Vector3(0, 1, 0), hash(sp.z, sp.x) * 6.28);
      p.set(sp.x, sp.h + 2.2 * sc, sp.z); s.set(sc, sc, sc);
      m.compose(p, q, s); trunk.setMatrixAt(i, m);
      p.y = sp.h + (5 + 6) * sc; m.compose(p, q, s); crown.setMatrixAt(i, m);
    });
    crown.castShadow = true;
    scene.add(trunk); scene.add(crown);
  }
  function buildRocks(scene) {
    var spots = scatter(420, function (x, z, h) { return h > 8 && h < 330; });
    var rocks = new T.InstancedMesh(new T.DodecahedronGeometry(3.2, 0),
      new T.MeshStandardMaterial({ color: 0x8d6a52, roughness: 1, flatShading: true }), spots.length);
    var m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    spots.forEach(function (sp, i) {
      var sc = 0.5 + hash(sp.x * 3, sp.z) * 2.4;
      e.set(hash(sp.x, 1) * 3, hash(sp.z, 2) * 3, hash(sp.x, sp.z) * 3); q.setFromEuler(e);
      m.compose(new T.Vector3(sp.x, sp.h + sc, sp.z), q, new T.Vector3(sc, sc * 0.8, sc));
      rocks.setMatrixAt(i, m);
    });
    rocks.castShadow = true;
    scene.add(rocks);
  }
  function buildBridges(scene) {
    var mat = new T.MeshStandardMaterial({ color: 0x7a4a2c, roughness: 0.85 });
    var rope = new T.MeshStandardMaterial({ color: 0x3d2c1c, roughness: 1 });
    [-1500, -3100, -4300].forEach(function (z) {
      var cx = centerX(z), g = new T.Group();
      var deck = new T.Mesh(new T.BoxGeometry(560, 3, 14), mat);
      deck.position.set(cx, 128, z); deck.castShadow = true; g.add(deck);
      [-7, 7].forEach(function (off) {
        var rail = new T.Mesh(new T.BoxGeometry(560, 1.2, 1.2), rope);
        rail.position.set(cx, 136, z + off); g.add(rail);
        for (var i = -6; i <= 6; i++) {
          var post = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 8, 5), rope);
          post.position.set(cx + i * 44, 132, z + off); g.add(post);
        }
      });
      [-240, 240].forEach(function (off) {
        var tower = new T.Mesh(new T.BoxGeometry(10, 150, 18),
          new T.MeshStandardMaterial({ color: 0x9c8a76, roughness: 0.95 }));
        tower.position.set(cx + off, 70, z); tower.castShadow = true; g.add(tower);
      });
      scene.add(g);
    });
  }
  function buildFalls(scene) {
    var mat = new T.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.55,
      side: T.DoubleSide, depthWrite: false });
    [[-1050, 1], [-2350, -1], [-3750, 1]].forEach(function (cfg) {
      var z = cfg[0], side = cfg[1], cx = centerX(z);
      var x = cx + side * 235, top = heightAt(x, z);
      var fall = new T.Mesh(new T.PlaneGeometry(26, top), mat.clone());
      fall.position.set(cx + side * 150, top / 2, z);
      fall.rotation.y = side > 0 ? -0.5 : 0.5;
      scene.add(fall); falls.push(fall);
      var foam = new T.Mesh(new T.CircleGeometry(30, 20),
        new T.MeshBasicMaterial({ color: 0xeaf7ff, transparent: true, opacity: 0.7, depthWrite: false }));
      foam.rotation.x = -Math.PI / 2;
      foam.position.set(cx + side * 95, 4.6, z);
      scene.add(foam);
    });
  }
  function buildCaves(scene) {
    var dark = new T.MeshBasicMaterial({ color: 0x0a0d14 });
    var rim = new T.MeshStandardMaterial({ color: 0x6e4a30, roughness: 1, flatShading: true });
    [[-1900, -1], [-3500, 1]].forEach(function (cfg) {
      var z = cfg[0], side = cfg[1], cx = centerX(z);
      var x = cx + side * 265, y = 42;
      var mouth = new T.Mesh(new T.CircleGeometry(34, 24), dark);
      mouth.position.set(x, y, z); mouth.rotation.y = side > 0 ? -Math.PI / 2.4 : Math.PI / 2.4;
      scene.add(mouth);
      var arch = new T.Mesh(new T.TorusGeometry(36, 7, 8, 20, Math.PI), rim);
      arch.position.copy(mouth.position); arch.rotation.copy(mouth.rotation);
      arch.castShadow = true;
      scene.add(arch);
    });
  }
  function runway(scene, cx, cz, label) {
    var g = new T.Group();
    var strip = new T.Mesh(new T.BoxGeometry(46, 1.2, 620),
      new T.MeshStandardMaterial({ color: 0x33383f, roughness: 0.9 }));
    strip.position.set(cx, 10.4, cz); strip.receiveShadow = true; g.add(strip);
    var white = new T.MeshBasicMaterial({ color: 0xf5f7fa });
    for (var i = -7; i <= 7; i++) {
      var dash = new T.Mesh(new T.PlaneGeometry(2.4, 22), white);
      dash.rotation.x = -Math.PI / 2; dash.position.set(cx, 11.1, cz + i * 40); g.add(dash);
    }
    [-21, 21].forEach(function (off) {
      var edge = new T.Mesh(new T.PlaneGeometry(1.4, 610), white);
      edge.rotation.x = -Math.PI / 2; edge.position.set(cx + off, 11.05, cz); g.add(edge);
    });
    var lampMat = new T.MeshBasicMaterial({ color: 0xffd98a });
    for (var j = -6; j <= 6; j++) [-25, 25].forEach(function (off) {
      var lamp = new T.Mesh(new T.SphereGeometry(1.1, 8, 8), lampMat);
      lamp.position.set(cx + off, 12.4, cz + j * 48); g.add(lamp);
    });
    /* hangar + windsock + tower for the start field */
    if (label) {
      var hangar = new T.Mesh(new T.CylinderGeometry(26, 26, 70, 14, 1, false, 0, Math.PI),
        new T.MeshStandardMaterial({ color: 0x8a4f35, roughness: 0.7, metalness: 0.35, side: T.DoubleSide }));
      hangar.rotation.z = Math.PI / 2; hangar.rotation.y = Math.PI / 2;
      hangar.position.set(cx + 85, 10, cz + 120); hangar.castShadow = true; g.add(hangar);
      var tower = new T.Mesh(new T.BoxGeometry(14, 52, 14),
        new T.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.9 }));
      tower.position.set(cx - 80, 36, cz - 60); tower.castShadow = true; g.add(tower);
      var cab = new T.Mesh(new T.BoxGeometry(20, 10, 20),
        new T.MeshStandardMaterial({ color: 0x22384f, roughness: 0.2, metalness: 0.6 }));
      cab.position.set(cx - 80, 66, cz - 60); g.add(cab);
      var sock = new T.Mesh(new T.ConeGeometry(2.6, 13, 8),
        new T.MeshStandardMaterial({ color: 0xff7847, roughness: 0.8 }));
      sock.rotation.z = Math.PI / 2.3; sock.position.set(cx + 55, 30, cz - 190); g.add(sock);
      var pole = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, 22, 6),
        new T.MeshStandardMaterial({ color: 0xcccccc }));
      pole.position.set(cx + 48, 21, cz - 190); g.add(pole);
    }
    scene.add(g);
  }
  function buildRunways(scene) {
    runway(scene, START.x, 330, true);
    runway(scene, LAND.x, LAND.z, false);
  }
  function buildClouds(scene) {
    var mat = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9db4cc, emissiveIntensity: 0.55, transparent: true, opacity: 0.92, flatShading: true });
    for (var i = 0; i < 46; i++) {
      var g = new T.Group(), puffs = 4 + Math.floor(Math.random() * 4);
      for (var j = 0; j < puffs; j++) {
        var s = new T.Mesh(new T.SphereGeometry(26 + Math.random() * 34, 10, 8), mat);
        s.position.set((Math.random() - 0.5) * 130, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 60);
        s.scale.y = 0.42; g.add(s);
      }
      var z = 900 - Math.random() * 6800;
      g.position.set(centerX(z) + (Math.random() - 0.5) * 2600, 430 + Math.random() * 260, z);
      scene.add(g); clouds.push(g);
    }
  }

  /* slow day cycle: t in [0,1) — start golden morning */
  var dayT = 0.30, storm = 0;
  function update(dt, focus) {
    dayT = (dayT + dt / 900) % 1;                       /* full cycle 15 min */
    var ang = (dayT - 0.25) * Math.PI * 2;
    var elev = Math.sin(ang), az = Math.cos(ang);
    var dir = new T.Vector3(az * 0.75, Math.max(elev, -0.08), -0.45).normalize();
    sun.position.copy(focus).addScaledVector(dir, 900);
    sun.target.position.copy(focus);
    var day = smooth(-0.05, 0.35, elev), dusk = 1 - Math.abs(elev) * 2.2;
    sun.intensity = 0.25 + day * 2.4;
    sun.color.setHSL(0.09 + day * 0.035, 0.75 - day * 0.35, 0.62 + day * 0.1);
    hemi.intensity = 0.3 + day * 0.6;
    skyMat.uniforms.sunDir.value.copy(dir);
    skyMat.uniforms.top.value.setHSL(0.6, 0.72, 0.16 + day * 0.34);
    skyMat.uniforms.mid.value.setHSL(0.58 - Math.max(0, dusk) * 0.06, 0.65, 0.34 + day * 0.36);
    skyMat.uniforms.bot.value.setHSL(0.08, 0.8, 0.3 + day * 0.42);
    sceneFog(day, dusk);
    clouds.forEach(function (cl, i) {
      cl.position.x += dt * (2.2 + (i % 5));
      if (cl.position.x > centerX(cl.position.z) + 2200) cl.position.x = centerX(cl.position.z) - 2200;
    });
    falls.forEach(function (f, i) { f.material.opacity = 0.42 + Math.sin(performance.now() * 0.004 + i * 2) * 0.13; });
    if (riverMat) riverMat.emissiveIntensity = 0.3 + day * 0.45;
  }
  var fogScene = null;
  function sceneFog(day, dusk) {
    if (!fogScene) return;
    fogScene.fog.color.setHSL(0.58 - Math.max(0, dusk) * 0.08, 0.5, 0.3 + day * 0.42);
    fogScene.fog.density = 0.00013 + (1 - day) * 0.00008 + storm * 0.00016;
  }
  function setScene(s) { fogScene = s; }
  function setDay(t) { dayT = t; }
  function setStorm(v) { storm = v; if (hemi) hemi.intensity *= v ? 0.75 : 1; }

  return { build: build, update: update, heightAt: heightAt, centerX: centerX,
           START: START, LAND: LAND, setScene: setScene, setDay: setDay, setStorm: setStorm };
})();
