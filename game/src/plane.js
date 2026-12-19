"use strict";
/* Sky Rings: Canyon Run — the aircraft: built from shaped parts, lit, detailed. */
window.SR = window.SR || {};
SR.Plane = (function () {
  var T = THREE;
  function build() {
    var g = new T.Group();
    var red = new T.MeshStandardMaterial({ color: 0xc22e2e, roughness: 0.32, metalness: 0.25 });
    var cream = new T.MeshStandardMaterial({ color: 0xf3e6cf, roughness: 0.4, metalness: 0.15 });
    var dark = new T.MeshStandardMaterial({ color: 0x22262c, roughness: 0.55, metalness: 0.5 });
    var gold = new T.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.8 });

    /* fuselage: lathe profile, nose toward -Z */
    var pts = [];
    [[0.01, -4.6], [0.85, -4.3], [1.12, -3.4], [1.18, -1.6], [1.05, 0.6],
     [0.82, 2.4], [0.5, 4.2], [0.3, 5.6], [0.12, 6.4]].forEach(function (p) {
      pts.push(new T.Vector2(p[0], p[1]));
    });
    var fus = new T.Mesh(new T.LatheGeometry(pts, 20), red);
    fus.rotation.x = Math.PI / 2; fus.castShadow = true; g.add(fus);
    /* cream cheatline */
    var stripe = new T.Mesh(new T.CylinderGeometry(1.19, 1.1, 3.4, 20, 1, true), cream);
    stripe.rotation.x = Math.PI / 2; stripe.position.z = -0.4; g.add(stripe);
    /* engine cowling + intake */
    var cowl = new T.Mesh(new T.CylinderGeometry(1.02, 1.14, 1.5, 20), dark);
    cowl.rotation.x = Math.PI / 2; cowl.position.z = -4.15; cowl.castShadow = true; g.add(cowl);
    var intake = new T.Mesh(new T.TorusGeometry(0.62, 0.16, 10, 22), gold);
    intake.position.z = -4.92; g.add(intake);

    /* canopy */
    var canopy = new T.Mesh(new T.SphereGeometry(0.92, 20, 14),
      new T.MeshStandardMaterial({ color: 0x9fd4ff, roughness: 0.08, metalness: 0.85,
        transparent: true, opacity: 0.82, emissive: 0x1c3d5c, emissiveIntensity: 0.5 }));
    canopy.scale.set(0.88, 0.72, 1.9); canopy.position.set(0, 0.78, -0.7);
    g.add(canopy);
    var frame = new T.Mesh(new T.TorusGeometry(0.8, 0.07, 8, 20), dark);
    frame.position.set(0, 0.78, -1.9); frame.scale.y = 0.8; g.add(frame);

    /* wings: tapered, slight dihedral, cream tips */
    function wing(side) {
      var shape = new T.Shape();
      shape.moveTo(0, -1.15); shape.lineTo(side * 7.6, -0.55); shape.lineTo(side * 7.6, 0.45);
      shape.lineTo(0, 1.15); shape.closePath();
      var geo = new T.ExtrudeGeometry(shape, { depth: 0.17, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.06, bevelSegments: 1 });
      var w = new T.Mesh(geo, red);
      w.rotation.x = -Math.PI / 2; w.rotation.z = side * 0.045;
      w.position.set(side * 0.7, 0.28, -0.9); w.castShadow = true;
      var tip = new T.Mesh(new T.BoxGeometry(1.5, 0.16, 1.05), cream);
      tip.position.set(side * 7.5, 0.62, -0.95); tip.rotation.z = side * 0.045; g.add(tip);
      return w;
    }
    g.add(wing(1)); g.add(wing(-1));
    /* tailplane + fin + rudder stripe */
    var tail = new T.Mesh(new T.BoxGeometry(4.6, 0.14, 1.25), red);
    tail.position.set(0, 0.42, 5.7); tail.castShadow = true; g.add(tail);
    var finShape = new T.Shape();
    finShape.moveTo(0, 0); finShape.lineTo(0.25, 2.1); finShape.lineTo(1.5, 2.25); finShape.lineTo(1.9, 0); finShape.closePath();
    var fin = new T.Mesh(new T.ExtrudeGeometry(finShape, { depth: 0.14, bevelEnabled: false }), red);
    fin.rotation.y = Math.PI / 2; fin.position.set(0.07, 0.4, 4.15); fin.castShadow = true; g.add(fin);
    var finStripe = new T.Mesh(new T.BoxGeometry(0.18, 0.55, 1.7), gold);
    finStripe.position.set(0, 1.9, 5.15); g.add(finStripe);

    /* propeller: hub, 3 blades, translucent blur disc */
    var prop = new T.Group(); prop.position.z = -5.15;
    var hub = new T.Mesh(new T.ConeGeometry(0.42, 1.1, 14), gold);
    hub.rotation.x = -Math.PI / 2; prop.add(hub);
    for (var i = 0; i < 3; i++) {
      var blade = new T.Mesh(new T.BoxGeometry(0.34, 3.1, 0.09), dark);
      blade.position.y = 1.75;
      var holder = new T.Group(); holder.rotation.z = i * Math.PI * 2 / 3;
      blade.rotation.y = 0.5; holder.add(blade); prop.add(holder);
      var btip = new T.Mesh(new T.BoxGeometry(0.36, 0.5, 0.1),
        new T.MeshStandardMaterial({ color: 0xffd24d, roughness: 0.4 }));
      btip.position.y = 3.05; btip.rotation.y = 0.5; holder.add(btip);
    }
    var disc = new T.Mesh(new T.CircleGeometry(3.35, 36),
      new T.MeshBasicMaterial({ color: 0xdfe9f5, transparent: true, opacity: 0.13, side: T.DoubleSide, depthWrite: false }));
    disc.position.z = 0.06; prop.add(disc);
    g.add(prop);

    /* landing gear */
    [-1.5, 1.5].forEach(function (x) {
      var leg = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 1.7, 8), dark);
      leg.position.set(x, -1.35, -2.1); leg.rotation.z = x > 0 ? -0.25 : 0.25; g.add(leg);
      var wheel = new T.Mesh(new T.TorusGeometry(0.52, 0.24, 10, 18), dark);
      wheel.position.set(x * 1.18, -2.15, -2.1); wheel.rotation.y = Math.PI / 2;
      wheel.castShadow = true; g.add(wheel);
      var spat = new T.Mesh(new T.SphereGeometry(0.62, 12, 10), red);
      spat.scale.set(0.55, 0.9, 1.5); spat.position.set(x * 1.18, -1.95, -2.1); g.add(spat);
    });
    var twheel = new T.Mesh(new T.TorusGeometry(0.3, 0.15, 8, 14), dark);
    twheel.position.set(0, -0.75, 5.9); twheel.rotation.y = Math.PI / 2; g.add(twheel);

    /* navigation lights: red left, green right, white tail, beacon */
    var glowTex = (function(){ var cv=document.createElement("canvas"); cv.width=cv.height=64;
      var cx=cv.getContext("2d"); var gr=cx.createRadialGradient(32,32,2,32,32,32);
      gr.addColorStop(0,"rgba(255,255,255,1)"); gr.addColorStop(0.35,"rgba(255,255,255,.45)");
      gr.addColorStop(1,"rgba(255,255,255,0)"); cx.fillStyle=gr; cx.fillRect(0,0,64,64);
      return new T.CanvasTexture(cv); })();
    function light(color, x, y, z, r) {
      var s = new T.Mesh(new T.SphereGeometry(r || 0.17, 10, 10),
        new T.MeshBasicMaterial({ color: color }));
      s.position.set(x, y, z); g.add(s);
      var glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: color, transparent: true, opacity: 0.55,
        blending: T.AdditiveBlending, depthWrite: false }));
      glow.scale.set(2.6, 2.6, 1); glow.position.copy(s.position); g.add(glow);
      return s;
    }
    light(0xff2a2a, -8.3, 0.66, -0.95);
    light(0x2aff5a, 8.3, 0.66, -0.95);
    light(0xffffff, 0, 0.5, 6.45, 0.13);
    var beacon = light(0xff5533, 0, 2.75, 5.1, 0.15);
    /* landing light beam */
    var beam = new T.SpotLight(0xfff2cc, 0, 260, 0.32, 0.5, 1.2);
    beam.position.set(0, 0, -4.6);
    beam.target.position.set(0, -14, -90);
    g.add(beam); g.add(beam.target);

    /* exhaust stacks */
    [-0.95, 0.95].forEach(function (x) {
      var ex = new T.Mesh(new T.CylinderGeometry(0.13, 0.16, 1.1, 8),
        new T.MeshStandardMaterial({ color: 0x6b5a4a, roughness: 0.6, metalness: 0.7 }));
      ex.rotation.x = Math.PI / 2.4; ex.position.set(x, -0.72, -3.7); g.add(ex);
    });

    g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
    return { group: g, prop: prop, disc: disc, beacon: beacon, beam: beam };
  }
  return { build: build };
})();
