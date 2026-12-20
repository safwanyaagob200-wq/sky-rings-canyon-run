"use strict";
/* Sky Rings: Canyon Run — game logic, flight model, HUD, effects. */
(function () {
  var T = THREE, W = SR.World;
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var shot = params.get("shot");

  var renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.42;
  $("gl").appendChild(renderer.domElement);

  var scene = new T.Scene();
  W.setScene(scene);
  var camera = new T.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 16000);
  var world = W.build(scene);
  var plane = SR.Plane.build();
  scene.add(plane.group);

  /* ---------- course: 12 golden rings down the canyon ---------- */
  var glowTex = (function(){ var cv=document.createElement("canvas"); cv.width=cv.height=128;
    var cx=cv.getContext("2d"); var gr=cx.createRadialGradient(64,64,4,64,64,64);
    gr.addColorStop(0,"rgba(255,255,255,.9)"); gr.addColorStop(0.4,"rgba(255,255,255,.35)");
    gr.addColorStop(1,"rgba(255,255,255,0)"); cx.fillStyle=gr; cx.fillRect(0,0,128,128);
    return new T.CanvasTexture(cv); })();
  var rings = [];
  var ringGroup = new T.Group(); scene.add(ringGroup);
  var goldMat = new T.MeshStandardMaterial({ color: 0xffb52e, emissive: 0xcc7a00,
    emissiveIntensity: 1.35, roughness: 0.25, metalness: 0.9 });
  var dimMat = new T.MeshStandardMaterial({ color: 0x8a97a8, emissive: 0x223044,
    emissiveIntensity: 0.4, roughness: 0.4, metalness: 0.7, transparent: true, opacity: 0.55 });
  var doneMat = new T.MeshStandardMaterial({ color: 0x53e08a, emissive: 0x1d7a44,
    emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.6 });
  for (var i = 0; i < 24; i++) {
    var z = -420 - i * 385;
    var x = W.centerX(z) + Math.sin(i * 1.7) * 95;
    var y = 78 + Math.sin(i * 2.3) * 46 + (i % 3) * 22;
    var ring = new T.Mesh(new T.TorusGeometry(20, 2.1, 14, 48), dimMat.clone());
    ring.position.set(x, y, z);
    ring.castShadow = true;
    var glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffc44d, transparent: true,
      opacity: 0.0, blending: T.AdditiveBlending, depthWrite: false }));
    glow.scale.set(96, 96, 1); ring.add(glow);
    ringGroup.add(ring);
    rings.push({ mesh: ring, glow: glow, pos: ring.position.clone(), done: false, missed: false });
  }
  /* landing beacon pillar */
  var beacon = new T.Mesh(new T.CylinderGeometry(16, 16, 340, 20, 1, true),
    new T.MeshBasicMaterial({ color: 0x7df0ff, transparent: true, opacity: 0.13,
      side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
  beacon.position.set(W.LAND.x, 180, W.LAND.z);
  scene.add(beacon);

  /* ---------- sorties, sun shards, career (chase the setting sun) ---------- */
  var C = SR.Career, career = C.load();
  var selMission = 1, selPlane = 0, mission = C.MISSIONS[selMission];
  var shards = [], shardGroup = new T.Group(); scene.add(shardGroup);
  var shardMat = new T.MeshStandardMaterial({ color: 0xffd24d, emissive: 0xff9a00,
    emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.8 });
  for (var si = 0; si < 16; si++) {
    var sm = new T.Mesh(new T.OctahedronGeometry(3.4, 0), shardMat);
    var sg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffc44d, transparent: true,
      opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false }));
    sg.scale.set(34, 34, 1); sm.add(sg); shardGroup.add(sm);
    shards.push({ mesh: sm, pos: sm.position, taken: false });
  }
  /* lanterns along the landing strip — lit as the sun dies */
  var lanterns = [];
  for (var li = 0; li < 14; li++) {
    var lm = new T.Mesh(new T.SphereGeometry(1.5, 10, 10),
      new T.MeshBasicMaterial({ color: 0xffb84d }));
    lm.position.set(W.LAND.x + (li % 2 ? 30 : -30), 16, W.LAND.z - 260 + Math.floor(li / 2) * 85);
    var lg = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffa63d, transparent: true,
      opacity: 0.25, blending: T.AdditiveBlending, depthWrite: false }));
    lg.scale.set(30, 30, 1); lm.add(lg); scene.add(lm); lanterns.push(lg);
  }
  /* bird flock hazard */
  var birds = [];
  var birdMat = new T.MeshBasicMaterial({ color: 0x1c2430 });
  for (var bi = 0; bi < 9; bi++) {
    var bm = new T.Mesh(new T.ConeGeometry(0.8, 3.4, 5), birdMat);
    bm.rotation.x = Math.PI / 2; scene.add(bm);
    birds.push({ mesh: bm, off: new T.Vector3((bi % 3 - 1) * 7, Math.floor(bi / 3) * 3 - 3, bi * 4) });
  }
  var flock = { z: -1600, x: 0, y: 110, vx: 14 };
  /* rain for storm sorties */
  var rain = makePoolRain();
  function makePoolRain() {
    var n = 1400, geo = new T.BufferGeometry();
    var arr = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) { arr[i*3] = (Math.random()-0.5)*260; arr[i*3+1] = Math.random()*160; arr[i*3+2] = (Math.random()-0.5)*260; }
    geo.setAttribute("position", new T.BufferAttribute(arr, 3));
    var pts = new T.Points(geo, new T.PointsMaterial({ size: 1.1, color: 0xbfe0ff, transparent: true, opacity: 0.55, depthWrite: false }));
    pts.frustumCulled = false; pts.visible = false; scene.add(pts);
    return pts;
  }
  function layoutCourse() {
    mission = C.MISSIONS[selMission];
    var n = mission.rings;
    rings.forEach(function (r, i) {
      var on = i < n;
      r.mesh.visible = on;
      if (!on) return;
      var z = -420 - i * (4080 / Math.max(1, n - 1));
      var x = W.centerX(z) + Math.sin(i * 1.7 + selMission) * 95;
      var y = 82 + Math.sin(i * 2.3 + selMission * 2) * 46 + (i % 3) * 22;
      r.pos.set(x, y, z); r.mesh.position.copy(r.pos);
      r.done = false; r.missed = false; r.mesh.material = dimMat; r.glow.material.opacity = 0;
    });
    if (rings[0]) { rings[0].mesh.material = goldMat; rings[0].glow.material.opacity = 0.65; }
    shards.forEach(function (s, i) {
      var z = -650 - i * 265;
      s.pos.set(W.centerX(z) + Math.sin(i * 2.9) * 70, 76 + Math.sin(i * 1.9) * 42, z);
      s.taken = false; s.mesh.visible = true;
    });
    W.setDay(mission.day); W.setStorm(mission.storm);
    rain.visible = !!mission.storm;
    $("pMission").textContent = "SORTIE " + (selMission + 1) + " · " + mission.name +
      (mission.storm ? " · ⛈ STORM" : "") + " · ☀ CHASE THE SUN";
  }
  function toast(txt) {
    var t = $("toast"); t.textContent = txt; t.classList.remove("hidden");
    setTimeout(function () { t.classList.add("hidden"); }, 2600);
  }
  function unlock(idx) {
    if (career.ach.indexOf(idx) >= 0) return;
    career.ach.push(idx); C.save(career);
    toast("🏆 ACHIEVEMENT — " + C.ACH[idx]);
    SR.Audio.ring(6);
  }
  function buildMenu() {
    $("sorties").innerHTML = C.MISSIONS.map(function (mi, i) {
      return '<button class="sortie' + (i === selMission ? " sel" : "") + '" data-m="' + i + '">' +
        (i + 1) + ". " + mi.name + " · " + mi.rings + " rings<small>" + mi.desc + "</small></button>";
    }).join("");
    $("planes").innerHTML = C.PLANES.map(function (p, i) {
      return '<span class="chip' + (i === selPlane ? " sel" : "") + '" data-p="' + i + '">' + p.name + " · " + p.desc + "</span>";
    }).join("");
    $("refits").innerHTML = "Coins <b>" + career.coins + "</b> · owned <b>" + career.refits.length + " / " + C.REFITS.length + "</b><br>" +
      C.REFITS.map(function (r, i) {
        var own = career.refits.indexOf(i) >= 0;
        return '<span class="chip' + (own ? " sel" : "") + '" data-r="' + i + '">' + (own ? "✓ " : "") + r[0] + (own ? "" : " · " + r[2]) + "</span>";
      }).join("");
    $("career").innerHTML = "Rank <b>" + C.rank(career) + "</b> · flights <b>" + career.flights +
      "</b> · rings <b>" + career.rings + "</b><br>Achievements <b>" + career.ach.length + " / " + C.ACH.length + "</b>" +
      " · field guide <b>" + career.guide.length + " / " + C.GUIDE.length + "</b> · best <b>" + (career.best || "—") + "</b>";
    $("guideList").innerHTML = C.GUIDE.map(function (g, i) {
      var seen = career.guide.indexOf(i) >= 0;
      return (seen ? "✓ " : "· ") + "<b>" + g[0] + "</b>" + (seen ? " — logged" : " — fly past to log") + "<br>";
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("[data-m]"), function (el) {
      el.addEventListener("click", function () { selMission = +el.getAttribute("data-m"); layoutCourse(); buildMenu(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-p]"), function (el) {
      el.addEventListener("click", function () {
        selPlane = +el.getAttribute("data-p");
        plane.group.traverse(function (o) {
          if (o.isMesh && o.material && o.material.color &&
              [0xc22e2e, 0xe08a12, 0x1d7a8c, 0x7a3fd1].indexOf(o.material.color.getHex()) >= 0)
            o.material = o.material.clone(), o.material.color.setHex(C.PLANES[selPlane].color);
        });
        buildMenu();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-r]"), function (el) {
      el.addEventListener("click", function () {
        var i = +el.getAttribute("data-r");
        if (career.refits.indexOf(i) < 0 && career.coins >= C.REFITS[i][2]) {
          career.coins -= C.REFITS[i][2]; career.refits.push(i); C.save(career);
          toast("🔧 REFIT INSTALLED — " + C.REFITS[i][0]);
        }
        buildMenu();
      });
    });
  }


  /* ---------- particles: bursts, sparks, exhaust smoke ---------- */
  function makePool(n, size, color, blending) {
    var geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
    var mat = new T.PointsMaterial({ size: size, color: color, transparent: true, opacity: 0.95,
      depthWrite: false, blending: blending || T.AdditiveBlending });
    var pts = new T.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
    return { pts: pts, vel: new Float32Array(n * 3), life: new Float32Array(n), head: 0, n: n };
  }
  var burst = makePool(900, 2.6, 0xffd24d);
  var smoke = makePool(500, 2.8, 0xcfd8e4, T.NormalBlending);
  smoke.pts.material.opacity = 0.16;
  function emit(pool, p, v, life, spread, count) {
    var pos = pool.pts.geometry.attributes.position;
    for (var k = 0; k < count; k++) {
      var idx = pool.head; pool.head = (pool.head + 1) % pool.n;
      pos.setXYZ(idx, p.x, p.y, p.z);
      pool.vel[idx * 3] = v.x + (Math.random() - 0.5) * spread;
      pool.vel[idx * 3 + 1] = v.y + (Math.random() - 0.5) * spread;
      pool.vel[idx * 3 + 2] = v.z + (Math.random() - 0.5) * spread;
      pool.life[idx] = life * (0.6 + Math.random() * 0.7);
    }
    pos.needsUpdate = true;
  }
  function stepPool(pool, dt, drag, rise) {
    var pos = pool.pts.geometry.attributes.position;
    for (var i = 0; i < pool.n; i++) {
      if (pool.life[i] <= 0) { pos.setY(i, -500); continue; }
      pool.life[i] -= dt;
      pool.vel[i * 3] *= drag; pool.vel[i * 3 + 2] *= drag;
      pool.vel[i * 3 + 1] = pool.vel[i * 3 + 1] * drag + rise * dt;
      pos.setXYZ(i, pos.getX(i) + pool.vel[i * 3] * dt,
                    pos.getY(i) + pool.vel[i * 3 + 1] * dt,
                    pos.getZ(i) + pool.vel[i * 3 + 2] * dt);
    }
    pos.needsUpdate = true;
  }

  /* ---------- state ---------- */
  var S = {};
  function reset() {
    S.mode = "menu";               /* menu | intro | fly | end */
    S.t = 0; S.introT = 0; S.time = 0;
    S.pos = new T.Vector3(W.START.x, 13.4, W.START.z);
    S.quat = new T.Quaternion();
    S.speed = 0; S.throttle = 0; S.boost = 1;
    S.score = 0; S.combo = 0; S.bestCombo = 0; S.ringsHit = 0; S.next = 0;
    S.topSpeed = 0; S.lowAlt = 99999; S.nearCd = 0; S.warnCd = 0; S.msgT = 0;
    S.sun = 100; S.fuel = 100; S.hull = C.PLANES[selPlane].hull + C.refitBonus(career,'hull')*14;
    S.shards = 0; S.nearMisses = 0; S.damaged = false; S.lightning = 0;
    S.camMode = 0; S.paused = false; S.finished = false; S.crashed = false;
    S.vs = 0; S.prevY = S.pos.y;
    layoutCourse();
    beacon.material.opacity = 0.06;
    plane.group.position.copy(S.pos);
    plane.group.quaternion.copy(S.quat);
    buildMenu();
  }
  reset();

  /* ---------- input ---------- */
  var keys = {}, mouse = { x: 0, y: 0 };
  addEventListener("keydown", function (e) {
    keys[e.code] = true;
    if (e.code === "KeyM") SR.Audio.toggleMute();
    if (e.code === "KeyP" && S.mode === "fly") S.paused = !S.paused;
    if (e.code === "KeyC") S.camMode = (S.camMode + 1) % 3;
    if (e.code === "KeyR" && S.mode !== "menu") startRun();
    if (e.code === "KeyG") { $("guide").classList.toggle("hidden"); }
    if (/^Digit[1-9]$/.test(e.code) && S.mode === "menu") { selMission = +e.code.slice(5) - 1; layoutCourse(); buildMenu(); }
    if (["ArrowUp", "ArrowDown", "Space"].indexOf(e.code) >= 0) e.preventDefault();
  });
  addEventListener("keyup", function (e) { keys[e.code] = false; });
  addEventListener("mousemove", function (e) {
    mouse.x = (e.clientX / innerWidth - 0.5) * 2;
    mouse.y = (e.clientY / innerHeight - 0.5) * 2;
  });
  addEventListener("resize", function () {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
  $("startBtn").addEventListener("click", startRun);
  $("againBtn").addEventListener("click", startRun);
  $("guideBtn").addEventListener("click", function () { $("guide").classList.add("hidden"); });

  function startRun() {
    SR.Audio.init();
    var keepCam = S.camMode;
    reset(); S.camMode = keepCam;
    S.mode = "intro"; S.introT = 0;
    $("menu").classList.add("hidden"); $("end").classList.add("hidden");
    $("hud").classList.remove("hidden");
    showMsg("ENGINE START");
  }
  function showMsg(txt) { $("msg").textContent = txt; S.msgT = 2.2; }

  /* ---------- flight model ---------- */
  var fwd = new T.Vector3(), up = new T.Vector3(), right = new T.Vector3(), tmpQ = new T.Quaternion();
  function rotateLocal(axis, angle) {
    tmpQ.setFromAxisAngle(axis, angle);
    S.quat.multiply(tmpQ).normalize();
  }
  var AX = new T.Vector3(1, 0, 0), AY = new T.Vector3(0, 1, 0), AZ = new T.Vector3(0, 0, 1);
  function stepFlight(dt, auto) {
    var pitchIn, rollIn, yawIn = 0;
    if (auto) { pitchIn = auto.pitch; rollIn = auto.roll; }
    else {
      pitchIn = -mouse.y * 1.15 + (keys.ArrowUp ? 0.9 : 0) - (keys.ArrowDown ? 0.9 : 0);
      rollIn = mouse.x * 1.5 + (keys.ArrowRight ? 1.1 : 0) - (keys.ArrowLeft ? 1.1 : 0);
      yawIn = (keys.KeyA ? 0.55 : 0) - (keys.KeyD ? 0.55 : 0);
      if (keys.KeyW) S.throttle = Math.min(1, S.throttle + dt * 0.55);
      if (keys.KeyS) S.throttle = Math.max(0, S.throttle - dt * 0.55);
    }
    var boosting = !auto && (keys.ShiftLeft || keys.ShiftRight) && S.boost > 0.02;
    if (boosting) S.boost = Math.max(0, S.boost - dt * 0.32);
    else S.boost = Math.min(1, S.boost + dt * 0.07);

    var authority = Math.min(1, S.speed / 46);            /* control authority vs speed */
    rotateLocal(AX, pitchIn * 1.05 * authority * dt);
    rotateLocal(AZ, -rollIn * 1.9 * authority * dt);
    rotateLocal(AY, yawIn * authority * dt);
    /* coordinated turn: bank yaws the nose */
    up.set(0, 1, 0).applyQuaternion(S.quat);
    var bank = Math.asin(Math.max(-1, Math.min(1, up.x)));
    if (S.speed > 8) {
      tmpQ.setFromAxisAngle(AY, bank * 0.62 * authority * dt);
      S.quat.premultiply(tmpQ).normalize();
    }
    fwd.set(0, 0, -1).applyQuaternion(S.quat);
    /* thrust, drag, gravity trade, stall */
    var thrust = (S.throttle * 34 + (boosting ? 30 : 0)) * C.PLANES[selPlane].thrust * (1 + C.refitBonus(career,'thrust') * 0.06) * (S.fuel > 0 ? 1 : 0.25);
    var drag = 0.0016 * S.speed * S.speed + 1.2;
    S.speed += (thrust - drag - fwd.y * 21) * dt;
    S.speed = Math.max(0, Math.min(150, S.speed));
    var lift = Math.min(1, S.speed / 40);
    var sink = (1 - lift) * 17;                            /* stall sink */
    S.pos.addScaledVector(fwd, S.speed * dt);
    if (mission.wind && S.mode === 'fly') S.pos.x += Math.sin(S.t * 0.7) * mission.wind * dt * 2.2;
    S.pos.y -= sink * dt;
    if (S.speed < 34 && S.pos.y > W.heightAt(S.pos.x, S.pos.z) + 6)
      rotateLocal(AX, -0.55 * dt);                         /* nose drops in stall */
    S.vs = Math.max(-60, Math.min(60, S.vs * 0.92 + ((S.pos.y - S.prevY) / Math.max(dt, 0.001)) * 0.08));
    S.prevY = S.pos.y;
    /* ground / terrain collision & landing */
    var ground = W.heightAt(S.pos.x, S.pos.z);
    var agl = S.pos.y - ground;
    if (S.mode === "fly") {
      S.topSpeed = Math.max(S.topSpeed, S.speed);
      if (S.time > 4) S.lowAlt = Math.min(S.lowAlt, agl);
    }
    if (agl < 3.4 && S.mode === "fly") {
      var onStrip = Math.abs(S.pos.x - W.LAND.x) < 26 && Math.abs(S.pos.z - W.LAND.z) < 300;
      var gentle = S.vs > -9 && Math.abs(bank) < 0.45 && S.speed < 62;
      if (onStrip && gentle && S.next >= mission.rings) finish(true);
      else if (onStrip && gentle) { S.pos.y = ground + 3.4; S.speed *= (1 - dt * 0.8); }
      else crash();
    }
    plane.group.position.copy(S.pos);
    plane.group.quaternion.copy(S.quat);
    /* vibration at high throttle + prop spin */
    if (S.throttle > 0.75)
      plane.group.position.y += (Math.random() - 0.5) * 0.09 * S.throttle;
    plane.prop.rotation.z += dt * (4 + S.throttle * 95 + S.speed * 0.25);
    plane.disc.material.opacity = 0.05 + S.throttle * 0.13;
    plane.beacon.material.color.setHex(Math.sin(S.t * 7) > 0.55 ? 0xff5533 : 0x551a0d);
    /* exhaust smoke */
    if (S.throttle > 0.25 && Math.random() < 0.75) {
      var ex = S.pos.clone(); ex.y -= 0.8;
      emit(smoke, ex, fwd.clone().multiplyScalar(-S.speed * 0.35), 0.9, 2.5, 2);
    }
    SR.Audio.update(S.throttle, S.speed / 130, S.mode !== "menu");
    return bank;
  }

  /* ---------- gameplay ---------- */
  function checkRings() {
    var r = rings[S.next];
    if (!r) return;
    var d = S.pos.distanceTo(r.pos);
    if (d < 22) {
      r.done = true; S.ringsHit++; S.combo++;
      S.bestCombo = Math.max(S.bestCombo, S.combo);
      var pts = Math.round(100 * S.combo * (S.sun < 25 ? 2 : 1) * (1 + C.refitBonus(career,'score') * 0.1));
      S.sun = Math.max(0, S.sun - 4.5); W.setDay(mission.day + (1 - S.sun / 100) * 0.22);
      S.score += pts;
      emit(burst, r.pos, new T.Vector3(), 1.1, 42, 130);
      SR.Audio.ring(S.combo);
      showMsg("RING +" + pts + (S.combo > 1 ? "  COMBO ×" + S.combo : ""));
      r.mesh.material = doneMat; r.glow.material.opacity = 0;
      S.next++;
      if (rings[S.next]) { rings[S.next].mesh.material = goldMat; rings[S.next].glow.material.opacity = 0.5; }
      else if (S.next >= mission.rings) { beacon.material.opacity = 0.2; showMsg("ALL RINGS — LAND BY LANTERN-LIGHT"); }
    } else if (S.pos.z < r.pos.z - 46 && d > 30) {
      r.missed = true; S.combo = 0;
      r.mesh.material = dimMat; r.glow.material.opacity = 0;
      showMsg("RING MISSED");
      S.next++;
      if (rings[S.next]) { rings[S.next].mesh.material = goldMat; rings[S.next].glow.material.opacity = 0.5; }
      else beacon.material.opacity = 0.2;
    }
  }
  function checkNearMiss(dt) {
    S.nearCd -= dt;
    var agl = S.pos.y - W.heightAt(S.pos.x, S.pos.z);
    var sideL = W.heightAt(S.pos.x - 26, S.pos.z), sideR = W.heightAt(S.pos.x + 26, S.pos.z);
    var close = agl > 5 && agl < 17 || Math.max(sideL, sideR) > S.pos.y - 4 && Math.abs(S.pos.x - W.centerX(S.pos.z)) > 130;
    if (close && S.speed > 62 && S.nearCd <= 0 && S.time > 5) {
      S.nearCd = 2.4; S.score += 150; S.nearMisses++; if (S.nearMisses >= 5) unlock(4);
      showMsg("NEAR MISS +150");
      SR.Audio.nearMiss();
      emit(burst, S.pos, new T.Vector3(0, -4, 0), 0.55, 26, 36);
    }
  }
  function crash() {
    if (S.mode !== "fly") return;
    S.crashed = true;
    emit(burst, S.pos, new T.Vector3(0, 8, 0), 1.6, 70, 260);
    SR.Audio.crash();
    setTimeout(function () { finish(false); }, 900);
    S.mode = "end";
  }
  function rating() {
    if (S.crashed) return "WRECKED";
    if (S.score >= 5200) return "ACE PILOT";
    if (S.score >= 4000) return "PLATINUM";
    if (S.score >= 2900) return "GOLD";
    if (S.score >= 1800) return "SILVER";
    return "BRONZE";
  }
  function fmtTime(t) {
    var m = Math.floor(t / 60), s = t - m * 60;
    return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
  }
  function finish(landed) {
    if (S.finished) return;
    S.finished = true; S.mode = "end";
    if (landed) {
      var bonus = 500 + Math.max(0, Math.round((170 - S.time) * 6));
      S.score += bonus;
      SR.Audio.fanfare();
    }
    career.flights++; career.rings += S.ringsHit; career.shards += S.shards;
    career.coins += Math.round(S.score / 25);
    if (career.sorties.indexOf(selMission) < 0) career.sorties.push(selMission);
    if (S.score > career.best) career.best = S.score;
    localStorage.setItem("skyRingsBest", String(career.best));
    unlock(0);
    if (S.bestCombo >= 5) unlock(1);
    if (S.bestCombo >= 10) unlock(2);
    if (S.ringsHit === mission.rings && !S.crashed) unlock(3);
    if (S.shards >= 10) unlock(5);
    if (landed && S.sun < 25) unlock(6);
    if (landed && mission.storm) unlock(7);
    if (rating() === "ACE PILOT") unlock(8);
    if (S.topSpeed * 1.94 >= 220) unlock(9);
    if (S.lowAlt * 3.28 <= 30 && S.lowAlt > 0) unlock(10);
    if (selMission === 7 && landed) unlock(14);
    if (career.flights >= 10) unlock(15);
    if (career.rings >= 100) unlock(16);
    if (selMission === 1 && landed) unlock(17);
    if (landed && !S.damaged) unlock(18);
    if (career.sorties.length >= 12) unlock(19);
    if ((selMission === 8 || selMission === 9) && landed) unlock(20);
    if (selMission === 11 && landed) unlock(21);
    if (selPlane === 3 && rating() === "ACE PILOT") unlock(22);
    if (career.flights >= 25) unlock(23);
    C.save(career); buildMenu();
    $("eShards").textContent = S.shards + " ☀";
    $("eAch").textContent = career.ach.length + " / " + C.ACH.length;
    $("eRank").textContent = C.rank(career);
    $("endTitle").textContent = S.crashed ? "CRASHED IN THE CANYON" : "RUN COMPLETE — LANDED";
    $("rating").textContent = rating();
    $("eScore").textContent = S.score.toLocaleString();
    $("eRings").textContent = S.ringsHit + " / " + mission.rings;
    $("eTop").textContent = Math.round(S.topSpeed * 1.94) + " KT";
    $("eLow").textContent = Math.max(0, Math.round(S.lowAlt * 3.28)) + " FT AGL";
    $("eCombo").textContent = "×" + S.bestCombo;
    $("eTime").textContent = fmtTime(S.time);
    $("end").classList.remove("hidden");
    $("hud").classList.add("hidden");
  }

  /* ---------- HUD ---------- */
  var attCtx = $("att").getContext("2d");
  function drawAttitude(pitch, roll) {
    var c = attCtx, w = 118, h = 118;
    c.clearRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h / 2); c.rotate(roll);
    var off = pitch * 46;
    c.fillStyle = "#3d7dc4"; c.fillRect(-w, -h + off, w * 2, h);
    c.fillStyle = "#8a5a34"; c.fillRect(-w, off, w * 2, h);
    c.fillStyle = "#fff"; c.fillRect(-w, off - 1, w * 2, 2);
    c.fillStyle = "rgba(255,255,255,.75)";
    [-30, -15, 15, 30].forEach(function (a) { c.fillRect(-16, off + a * 0.9, 32, 1.6); });
    c.restore();
    c.strokeStyle = "#ffd24d"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(24, h / 2); c.lineTo(46, h / 2); c.lineTo(46, h / 2 + 7);
    c.moveTo(w - 24, h / 2); c.lineTo(w - 46, h / 2); c.lineTo(w - 46, h / 2 + 7); c.stroke();
    c.fillStyle = "#ffd24d"; c.beginPath(); c.arc(w / 2, h / 2, 3.4, 0, 7); c.fill();
  }
  var compassPts = ["N", "030", "060", "E", "120", "150", "S", "210", "240", "W", "300", "330"];
  function updateHUD(bank) {
    fwd.set(0, 0, -1).applyQuaternion(S.quat);
    var hdg = (Math.atan2(fwd.x, -fwd.z) * 180 / Math.PI + 360) % 360;
    var pitch = Math.asin(Math.max(-1, Math.min(1, fwd.y)));
    $("speed").textContent = Math.round(S.speed * 1.94);
    $("alt").textContent = Math.round(S.pos.y * 3.28).toLocaleString();
    var agl = S.pos.y - W.heightAt(S.pos.x, S.pos.z);
    $("agl").textContent = "AGL " + Math.max(0, Math.round(agl * 3.28)) + " FT";
    $("vspeed").textContent = "VS " + (S.vs >= 0 ? "+" : "") + Math.round(S.vs * 197) + " FPM";
    $("time").textContent = fmtTime(S.time);
    $("score").textContent = S.score.toLocaleString();
    $("combo").textContent = S.combo > 1 ? "COMBO ×" + S.combo : "";
    $("rings").textContent = "RINGS " + S.ringsHit + " / " + mission.rings +
      (S.next >= mission.rings ? " · LAND!" : "");
    $("thrFill").style.width = (S.throttle * 100) + "%";
    $("boostFill").style.width = (S.boost * 100) + "%";
    $("sunFill").style.width = S.sun + "%";
    $("fuelFill").style.width = Math.max(0, S.fuel) + "%";
    $("hullFill").style.width = Math.max(0, Math.min(100, S.hull)) + "%";
    $("hdg").textContent = "HDG " + String(Math.round(hdg)).padStart(3, "0") + "°";
    var strip = "";
    for (var i = -4; i <= 4; i++) {
      var idx = ((Math.round(hdg / 30) + i) % 12 + 12) % 12;
      strip += (i === 0 ? "<b>▾" + compassPts[idx] + "▾</b>" : compassPts[idx]) + "&nbsp;&nbsp;";
    }
    $("compass").innerHTML = strip;
    drawAttitude(pitch, -bank);
    /* target arrow toward next ring / beacon */
    var target = (S.next < mission.rings && rings[S.next]) ? rings[S.next].pos : new T.Vector3(W.LAND.x, 40, W.LAND.z);
    var toT = target.clone().sub(S.pos);
    var local = toT.clone().applyQuaternion(S.quat.clone().invert());
    var ang = Math.atan2(local.x, local.y);
    var arrow = $("targetArrow");
    if (local.z < -30 && Math.abs(local.x) < 60 && Math.abs(local.y) < 40) arrow.style.opacity = 0;
    else {
      arrow.style.opacity = 1;
      arrow.style.transform = "translate(-50%,-50%) rotate(" + (ang * 180 / Math.PI - 90) + "deg) translateX(120px)";
    }
    var danger = agl < 26 && S.vs < -4 && S.mode === "fly" && S.time > 3;
    $("pullup").classList.toggle("hidden", !danger);
    if (danger) { S.warnCd -= 0.016; if (S.warnCd <= 0) { S.warnCd = 0.55; SR.Audio.warn(); } }
    $("speedlines").style.opacity = Math.max(0, (S.speed - 88) / 70).toFixed(2);
    if (S.msgT > 0) { S.msgT -= 0.016; if (S.msgT <= 0) $("msg").textContent = ""; }
  }

  /* ---------- camera ---------- */
  var camPos = new T.Vector3(30, 24, 700), camLook = new T.Vector3();
  function updateCamera(dt) {
    var desired, look;
    if (S.mode === "menu") {
      var a = S.t * 0.14;
      desired = new T.Vector3(S.pos.x + Math.sin(a) * 34, S.pos.y + 7 + Math.sin(S.t * 0.3) * 2.5, S.pos.z + Math.cos(a) * 34);
      look = S.pos.clone(); look.y += 2;
      camPos.lerp(desired, 1 - Math.pow(0.001, dt));
    } else if (S.mode === "intro") {
      var k = Math.min(1, S.introT / 5.2);
      var side = new T.Vector3(26 - k * 20, 6 + k * 5, 30 - k * 62).applyQuaternion(S.quat);
      desired = S.pos.clone().add(side);
      look = S.pos.clone(); look.y += 2;
      camPos.lerp(desired, 1 - Math.pow(0.0005, dt));
    } else {
      var back = S.camMode === 1 ? 13 : 22, high = S.camMode === 1 ? 4 : 7.5;
      if (S.camMode === 2) {                       /* cockpit-ish */
        desired = S.pos.clone().add(new T.Vector3(0, 1.9, 1.5).applyQuaternion(S.quat));
        camPos.copy(desired);
      } else {
        desired = S.pos.clone().add(new T.Vector3(0, high, back).applyQuaternion(S.quat));
        var minY = W.heightAt(desired.x, desired.z) + 3;
        if (desired.y < minY) desired.y = minY;
        camPos.lerp(desired, 1 - Math.pow(0.000001, dt));
      }
      look = S.pos.clone().add(new T.Vector3(0, 2.5, -46).applyQuaternion(S.quat));
      /* light shake at speed / boost */
      var shake = Math.max(0, S.speed - 95) * 0.0016 + (keys.ShiftLeft && S.boost > 0 ? 0.05 : 0);
      camPos.x += (Math.random() - 0.5) * shake;
      camPos.y += (Math.random() - 0.5) * shake;
    }
    camera.position.copy(camPos);
    camLook.lerp(look, 1 - Math.pow(0.0000001, dt));
    camera.lookAt(camLook);
    var targetFov = 62 + Math.max(0, S.speed - 80) * 0.14;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov += (targetFov - camera.fov) * dt * 3;
      camera.updateProjectionMatrix();
    }
  }

  /* ---------- intro cinematic ---------- */
  function stepIntro(dt) {
    S.introT += dt;
    var t = S.introT;
    if (t < 1.1) { S.throttle = Math.min(0.32, t * 0.3); }              /* engine start, prop spins up */
    else if (t < 3.4) { S.throttle = Math.min(1, 0.32 + (t - 1.1) * 0.45); } /* takeoff roll */
    else S.throttle = 1;
    var pitch = 0, roll = 0;
    if (t > 3.1 && t < 4.6) pitch = 0.62;                               /* rotate & climb */
    else if (t >= 4.6) pitch = 0.16;
    if (S.speed < 30) {                                                 /* stay on the strip */
      S.speed += S.throttle * 15 * dt;
      S.pos.z -= S.speed * dt;
      S.pos.y = 13.4;
      plane.group.position.copy(S.pos);
      plane.prop.rotation.z += dt * (4 + S.throttle * 95);
      SR.Audio.update(S.throttle, 0, true);
    } else {
      stepFlight(dt, { pitch: pitch, roll: roll });
    }
    if (t >= 5.4) { S.mode = "fly"; S.time = 0; showMsg("FLY THE RINGS!"); }
  }

  /* ---------- screenshot staging ---------- */
  function stageShot(name) {
    $("menu").classList.add("hidden");
    $("hud").classList.remove("hidden");
    if (name === "runway") {
      S.mode = "intro"; S.introT = 1.6; S.throttle = 0.55; S.speed = 16;
      S.pos.set(W.START.x, 13.4, 470);
      camPos.set(24, 19, 512); camLook.copy(S.pos);
    } else if (name === "end") {
      selMission = 1; layoutCourse(); S.score = 5840; S.ringsHit = 15; S.bestCombo = 11; S.topSpeed = 124; S.shards = 9;
      S.lowAlt = 9; S.time = 141.6; S.mode = "fly";
      S.pos.set(W.centerX(-2600), 120, -2600);
      finish(true); $("eScore").textContent = "5,840"; $("rating").textContent = "ACE PILOT";
      camPos.set(S.pos.x + 40, 138, S.pos.z + 60); camLook.copy(S.pos);
    } else if (name === "menu") {
      S.mode = "menu"; $("menu").classList.remove("hidden"); $("hud").classList.add("hidden");
      career.coins = 340; career.flights = 14; career.rings = 96; career.best = 5840;
      career.ach = [0,1,4,5,6,11,12,17,20]; career.guide = [0,1,2,3,4,5,6,8,12,14];
      career.refits = [0,2,4,6,8,12,16]; buildMenu();
      S.pos.set(W.START.x, 13.4, W.START.z); W.setDay(0.68);
      camPos.set(30, 22, 668); camLook.copy(S.pos);
    } else if (name === "storm") {
      selMission = 3; layoutCourse();
      S.mode = "fly"; S.time = 64; S.score = 1980; S.combo = 4; S.ringsHit = 5; S.next = 5;
      S.sun = 46; S.fuel = 71; S.hull = 82; S.shards = 4;
      rings.forEach(function (r, i) {
        if (i < 5) { r.done = true; r.mesh.material = doneMat; }
        if (i === 5) { r.mesh.material = goldMat; r.glow.material.opacity = 0.8; }
      });
      var sp = rings[5].pos;
      S.pos.set(sp.x - 10, sp.y + 6, sp.z + 132);
      S.speed = 96; S.throttle = 0.9;
      S.quat.setFromEuler(new T.Euler(0.02, 0.05, -0.24));
      camPos.copy(S.pos).add(new T.Vector3(2.5, 6.5, 19));
      camLook.copy(sp);
      W.setDay(0.72); showMsg("⛈ STORM FRONT — GUSTS");
    } else {  /* cover / canyon */
      selMission = 1; layoutCourse();
      S.mode = "fly"; S.time = 38; S.score = 2450; S.combo = 5; S.ringsHit = 6; S.next = 6;
      S.sun = 62; S.fuel = 84; S.hull = 100; S.shards = 5;
      W.setDay(0.715);
      rings.forEach(function (r, i) {
        if (i < 6) { r.done = true; r.mesh.material = doneMat; }
        if (i === 6) { r.mesh.material = goldMat; r.glow.material.opacity = 0.85; }
      });
      var rp = rings[6].pos;
      S.pos.set(rp.x - 10, rp.y + 5, rp.z + 104);
      S.speed = 92; S.throttle = 0.88;
      S.quat.setFromEuler(new T.Euler(0.03, 0.06, -0.18));
      camPos.copy(S.pos).add(new T.Vector3(2.5, 6, 18));
      camLook.copy(rp);
      showMsg("☀ SUN SHARD +13 LIGHT");
      if (name === "night") { W.setDay(0.78); S.sun = 12; }
    }
    S.prevY = S.pos.y; S.vs = 0;
    plane.group.position.copy(S.pos);
    plane.group.quaternion.copy(S.quat);
    plane.prop.rotation.z = 0.7;
  }
  if (shot) stageShot(shot);

  /* ---------- main loop ---------- */
  var clock = new T.Clock();
  function loop() {
    requestAnimationFrame(loop);
    var dt = Math.min(clock.getDelta(), 0.05);
    S.t += dt;
    var bank = 0;
    if (!S.paused) {
      if (S.mode === "intro") stepIntro(dt);
      else if (S.mode === "fly") {
        S.time += dt;
        bank = stepFlight(dt, null);
        checkRings(); checkNearMiss(dt);
        S.sun = Math.max(0, S.sun - dt * mission.sun * 0.55);
        S.fuel = Math.max(0, S.fuel - dt * (0.35 + S.throttle * 0.85) / (1 + C.refitBonus(career,'fuel') * 0.35));
        if (S.fuel <= 0 && S.time > 5) showMsg("FUEL EMPTY — GLIDE HOME");
        lanterns.forEach(function (l) { l.material.opacity = 0.2 + (1 - S.sun / 100) * 0.75; });
        shards.forEach(function (s) {
          if (s.taken) return;
          s.mesh.rotation.y += dt * 2.4; s.mesh.rotation.x += dt * 1.1;
          var magnet = 24 + C.refitBonus(career,'magnet') * 16;
          if (S.pos.distanceTo(s.pos) < magnet) {
            s.taken = true; s.mesh.visible = false; S.shards++;
            S.sun = Math.min(100, S.sun + 13); S.score += 75;
            emit(burst, s.pos, new T.Vector3(), 0.9, 34, 70);
            showMsg("☀ SUN SHARD +13 LIGHT");
            SR.Audio.ring(4);
          }
        });
        flock.x += flock.vx * dt;
        if (flock.x > W.centerX(flock.z) + 420) { flock.x = W.centerX(flock.z) - 420; flock.z = S.pos.z - 700 - Math.random() * 900; flock.y = 70 + Math.random() * 90; }
        birds.forEach(function (b) {
          b.mesh.position.set(flock.x + b.off.x, flock.y + b.off.y + Math.sin(S.t * 9 + b.off.z) * 1.4, flock.z + b.off.z);
          if (S.pos.distanceTo(b.mesh.position) < 7 && !S.damaged) {
            S.damaged = true; S.hull -= 18; showMsg("🐦 BIRD STRIKE — HULL " + Math.round(S.hull));
            emit(burst, S.pos, new T.Vector3(), 0.7, 30, 50); SR.Audio.nearMiss();
            if (S.hull <= 0) crash();
          }
        });
        C.GUIDE.forEach(function (g, gi) {
          if (career.guide.indexOf(gi) >= 0) return;
          var gz = g[0].indexOf("Strip") >= 0 || g[0].indexOf("Hangar") >= 0 ? g[1] : g[0] && g[1];
          var gx = g[2] || W.centerX(g[1]);
          if (Math.abs(S.pos.z - g[1]) < 130 && Math.abs(S.pos.x - gx) < 320) {
            career.guide.push(gi); C.save(career);
            toast("📖 FIELD GUIDE — " + g[0] + " (" + career.guide.length + "/" + C.GUIDE.length + ")");
            if (g[0].indexOf("Bridge") >= 0) unlock(11);
            if (g[0].indexOf("Waterfall") >= 0) unlock(12);
            if (g[0].indexOf("Cave") >= 0) unlock(13);
          }
        });
        if (mission.storm) {
          rain.position.set(S.pos.x, S.pos.y - 40, S.pos.z);
          var rp = rain.geometry.attributes.position;
          for (var ri = 0; ri < rp.count; ri++) { var ry = rp.getY(ri) - dt * 190; rp.setY(ri, ry < 0 ? 160 : ry); }
          rp.needsUpdate = true;
          if (Math.random() < dt * 0.22) { S.lightning = 0.14; SR.Audio.warn(); }
        }
        if (S.lightning > 0) { S.lightning -= dt; renderer.toneMappingExposure = 2.1; }
        else renderer.toneMappingExposure = 1.42;
      } else if (S.mode === "menu") {
        plane.prop.rotation.z += dt * 1.2;
      }
      stepPool(burst, dt, 0.94, -6);
      stepPool(smoke, dt, 0.97, 2.5);
      rings.forEach(function (r, i) {
        r.mesh.rotation.z += dt * (i === S.next ? 0.9 : 0.25);
        if (i === S.next) {
          var s = 1 + Math.sin(S.t * 4) * 0.045;
          r.mesh.scale.set(s, s, s);
        }
      });
      beacon.rotation.y += dt * 0.4;
      W.update(dt, S.pos);
      if (S.mode !== "menu") updateHUD(bank);
    }
    updateCamera(dt);
    renderer.render(scene, camera);
  }
  loop();
})();
