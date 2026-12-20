"use strict";
/* Sky Rings: Canyon Run — HUD drawing helpers: the attitude ball,
   the compass ribbon strip and the flight clock format. The DOM
   panels themselves live in index.html; main.js feeds them values. */
window.SR = window.SR || {};
SR.Hud = (function () {
  var COMPASS_PTS = ["N", "030", "060", "E", "120", "150",
                     "S", "210", "240", "W", "300", "330"];

  function fmtTime(t) {
    var m = Math.floor(t / 60), s = t - m * 60;
    return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
  }

  /* Ribbon of compass points centred on the current heading. */
  function compassStrip(hdg) {
    var strip = "";
    for (var i = -4; i <= 4; i++) {
      var idx = ((Math.round(hdg / 30) + i) % 12 + 12) % 12;
      strip += (i === 0 ? "<b>▾" + COMPASS_PTS[idx] + "▾</b>" : COMPASS_PTS[idx]) + "&nbsp;&nbsp;";
    }
    return strip;
  }

  /* Artificial horizon: sky over ground, pitch ladder, fixed wings. */
  function drawAttitude(ctx, pitch, roll) {
    var c = ctx, w = 118, h = 118;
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

  return { fmtTime: fmtTime, compassStrip: compassStrip, drawAttitude: drawAttitude };
})();
