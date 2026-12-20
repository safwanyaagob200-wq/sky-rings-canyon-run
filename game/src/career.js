"use strict";
/* Sky Rings: Canyon Run — sorties, aircraft, refits, achievements, career.
   The hook: chase the setting sun. Every ring pushes the sun down the
   canyon wall; sun shards buy back daylight; the last landing is by
   lantern-light. */
window.SR = window.SR || {};
SR.Career = (function () {
  var MISSIONS = [
    { name: "DAWN RUN",      rings: 12, day: 0.30, sun: 0.55, wind: 0,   storm: 0, par: 150, desc: "first light · 12 rings · gentle river" },
    { name: "GOLDEN HOUR",   rings: 16, day: 0.67, sun: 1.0,  wind: 0,   storm: 0, par: 175, desc: "the sun is falling · grab shards ☀" },
    { name: "RIVER SLALOM",  rings: 18, day: 0.38, sun: 0.8,  wind: 2,   storm: 0, par: 190, desc: "tight gates between the bridges" },
    { name: "STORM FRONT",   rings: 14, day: 0.44, sun: 0.7,  wind: 9,   storm: 1, par: 180, desc: "gusts, rain, lightning over the falls" },
    { name: "EMBER DUSK",    rings: 16, day: 0.70, sun: 1.25, wind: 3,   storm: 0, par: 175, desc: "race the last light down the canyon" },
    { name: "LANTERN NIGHT", rings: 12, day: 0.76, sun: 0.25, wind: 1,   storm: 0, par: 165, desc: "rings glow · land by lantern-light" },
    { name: "CANYON ACE",    rings: 20, day: 0.64, sun: 1.1,  wind: 5,   storm: 0, par: 205, desc: "every gate, every near-miss counts" },
    { name: "ECLIPSE RUN",   rings: 24, day: 0.56, sun: 1.5,  wind: 8,   storm: 1, par: 230, desc: "boss sortie · storm + sunset + 24 rings" },
    { name: "CONTRACT: MAIL", rings: 14, day: 0.62, sun: 0.9,  wind: 2,   storm: 0, par: 170, desc: "contract · deliver before dark" },
    { name: "CONTRACT: RESCUE", rings: 16, day: 0.66, sun: 1.1, wind: 4,  storm: 0, par: 185, desc: "contract · beacon strip rescue" },
    { name: "DAMAGE CHECK",  rings: 18, day: 0.60, sun: 1.0,  wind: 6,   storm: 1, par: 195, desc: "fly her home hurt · hull matters" },
    { name: "FINAL LIGHT",   rings: 24, day: 0.70, sun: 1.8,  wind: 5,   storm: 0, par: 240, desc: "grand finale · outrun the night" }
  ];
  var PLANES = [
    { name: "Crimson Dart",  color: 0xc22e2e, thrust: 1.0,  hull: 100, desc: "balanced" },
    { name: "Solar Falcon",  color: 0xe08a12, thrust: 1.14, hull: 82,  desc: "fast, fragile" },
    { name: "River Otter",   color: 0x1d7a8c, thrust: 0.92, hull: 130, desc: "tough, steady" },
    { name: "Violet Comet",  color: 0x7a3fd1, thrust: 1.22, hull: 70,  desc: "ace only · glass cannon" }
  ];
  var REFITS = [
    ["Turbocharger", "thrust", 60], ["Racing prop", "thrust", 90],
    ["Long-range tank", "fuel", 50], ["Drop tank", "fuel", 80],
    ["Boost injectors", "boost", 70], ["Nitro lines", "boost", 110],
    ["Reinforced frame", "hull", 60], ["Armoured belly", "hull", 95],
    ["Golden livery", "score", 120], ["Lantern kit", "score", 85],
    ["Shard magnet", "magnet", 100], ["Echo horn", "magnet", 75],
    ["Sun-cell wings", "fuel", 130], ["Afterburner ring", "boost", 150],
    ["Titanium spar", "hull", 140], ["Contract radio", "score", 95],
    ["Recorder black box", "score", 65], ["Twin shard coils", "magnet", 160]
  ];
  var ACH = [
    "First Flight", "Ring Runner ×5 combo", "Combo ×10", "Perfect Course",
    "Near-Miss Artist ×5", "Sun Keeper (10 shards)", "Night Landing",
    "Storm Survivor", "Ace Pilot rating", "Speed Demon 220 KT",
    "Low Rider 30 FT AGL", "Bridge Threader", "Waterfall Skimmer",
    "Cave Diver", "Eclipse Runner", "Career 10 flights",
    "100 career rings", "Golden Hour hero", "No-damage landing",
    "All 12 sorties flown", "Contract pilot", "Final Light survivor",
    "Violet Comet ace", "Flight recorder full"
  ];
  var GUIDE = [
    ["Takeoff Strip", 0, 330], ["Hangar & Tower", 85, 450],
    ["First Waterfall", -1050, 0], ["Rope Bridge I", -1500, 0],
    ["Echo Cave", -1900, 0], ["Second Waterfall", -2350, 0],
    ["Rope Bridge II", -3100, 0], ["Lantern Cave", -3500, 0],
    ["Third Waterfall", -3750, 0], ["Rope Bridge III", -4300, 0],
    ["Beacon Strip", -4950, 0], ["Golden River Bend", -2700, 0],
    ["Sun Shard Hollow", -800, 0], ["Contract Post", -2050, 0],
    ["Rescue Beacon", -3300, 0], ["Last Light Ridge", -4600, 0]
  ];
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem("skyRingsCareer") || "{}");
      d.flights = d.flights || 0; d.rings = d.rings || 0; d.shards = d.shards || 0;
      d.coins = d.coins || 0; d.ach = d.ach || []; d.guide = d.guide || [];
      d.refits = d.refits || []; d.sorties = d.sorties || []; d.best = d.best || 0;
      return d;
    } catch (e) { return { flights: 0, rings: 0, shards: 0, coins: 0, ach: [], guide: [], refits: [], sorties: [], best: 0 }; }
  }
  function save(d) { localStorage.setItem("skyRingsCareer", JSON.stringify(d)); }
  function rank(d) {
    var pts = d.flights * 2 + d.rings + d.ach.length * 5;
    if (pts >= 220) return "Ace of the Canyon";
    if (pts >= 140) return "Sun Chaser";
    if (pts >= 80) return "Canyon Pilot";
    if (pts >= 35) return "River Runner";
    if (pts >= 10) return "Wingman";
    return "Cadet";
  }
  function refitBonus(d, kind) {
    var n = 0;
    REFITS.forEach(function (r, i) { if (r[1] === kind && d.refits.indexOf(i) >= 0) n++; });
    return n;
  }
  return { MISSIONS: MISSIONS, PLANES: PLANES, REFITS: REFITS, ACH: ACH, GUIDE: GUIDE,
           load: load, save: save, rank: rank, refitBonus: refitBonus };
})();
