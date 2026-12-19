"use strict";
/* Sky Rings: Canyon Run — synthesized engine, wind and chimes (no audio files). */
window.SR = window.SR || {};
SR.Audio = (function () {
  var ctx = null, engOsc, engOsc2, engGain, windSrc, windGain, windFilter, master, muted = false;
  function init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    /* engine: two detuned saws through a lowpass, pitch follows RPM */
    var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 620; lp.Q.value = 2;
    engGain = ctx.createGain(); engGain.gain.value = 0;
    engOsc = ctx.createOscillator(); engOsc.type = "sawtooth"; engOsc.frequency.value = 42;
    engOsc2 = ctx.createOscillator(); engOsc2.type = "square"; engOsc2.frequency.value = 84;
    var g2 = ctx.createGain(); g2.gain.value = 0.4;
    engOsc.connect(lp); engOsc2.connect(g2); g2.connect(lp);
    lp.connect(engGain); engGain.connect(master);
    engOsc.start(); engOsc2.start();
    /* wind: filtered noise, gain follows airspeed */
    var len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource(); windSrc.buffer = buf; windSrc.loop = true;
    windFilter = ctx.createBiquadFilter(); windFilter.type = "bandpass";
    windFilter.frequency.value = 500; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    windSrc.start();
  }
  function update(throttle, speed01, running) {
    if (!ctx) return;
    var t = ctx.currentTime;
    var rpm = running ? 0.25 + throttle * 0.75 : 0;
    engOsc.frequency.setTargetAtTime(38 + rpm * 105, t, 0.08);
    engOsc2.frequency.setTargetAtTime(76 + rpm * 210, t, 0.08);
    engGain.gain.setTargetAtTime(muted ? 0 : (running ? 0.05 + throttle * 0.1 : 0), t, 0.1);
    windGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.22, speed01 * speed01 * 0.26), t, 0.15);
    windFilter.frequency.setTargetAtTime(320 + speed01 * 900, t, 0.2);
  }
  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ctx || muted) return;
    var t = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol || 0.16, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function ring(combo) {
    var base = 660 * Math.pow(1.059, Math.min(combo, 12));
    tone(base, 0.35, "sine", 0.2); tone(base * 1.5, 0.45, "sine", 0.14, 0.06);
    tone(base * 2, 0.5, "triangle", 0.1, 0.12);
  }
  function nearMiss() { tone(1180, 0.22, "triangle", 0.12, 0, 1760); }
  function warn() { tone(392, 0.16, "square", 0.05); }
  function crash() {
    if (!ctx || muted) return;
    tone(120, 0.9, "sawtooth", 0.3, 0, 34);
    var len = ctx.sampleRate * 0.7, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 480;
    var g = ctx.createGain(); g.gain.value = 0.5;
    src.connect(f); f.connect(g); g.connect(master); src.start();
  }
  function fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) {
      tone(f, 0.42, "triangle", 0.18, i * 0.14);
    });
  }
  function toggleMute() { muted = !muted; return muted; }
  return { init: init, update: update, ring: ring, nearMiss: nearMiss, warn: warn,
           crash: crash, fanfare: fanfare, toggleMute: toggleMute };
})();
