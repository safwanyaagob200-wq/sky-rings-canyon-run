"use strict";
/* Sky Rings: Canyon Run — keyboard and mouse input.
   Mouse position steers pitch and bank; W/S throttle, Shift boost,
   A/D rudder, arrows fly. attach(onKey) reports each fresh key press
   so the game can run its menu and pause actions. */
window.SR = window.SR || {};
SR.Input = (function () {
  var keys = {};                    /* e.code -> held right now */
  var mouse = { x: 0, y: 0 };       /* -1..1 from screen centre */

  function attach(onKey) {
    addEventListener("keydown", function (e) {
      var fresh = !keys[e.code];
      keys[e.code] = true;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].indexOf(e.code) >= 0)
        e.preventDefault();
      if (fresh && onKey) onKey(e);
    });
    addEventListener("keyup", function (e) { keys[e.code] = false; });
    addEventListener("mousemove", function (e) {
      mouse.x = (e.clientX / innerWidth - 0.5) * 2;
      mouse.y = (e.clientY / innerHeight - 0.5) * 2;
    });
    addEventListener("blur", function () {
      for (var code in keys) keys[code] = false;   /* no stuck throttle */
    });
  }

  /* One read of the pilot's hands, shaped for the flight model. */
  function readControls() {
    return {
      pitch: -mouse.y * 1.15 + (keys.ArrowUp ? 0.9 : 0) - (keys.ArrowDown ? 0.9 : 0),
      roll: mouse.x * 1.5 + (keys.ArrowRight ? 1.1 : 0) - (keys.ArrowLeft ? 1.1 : 0),
      yaw: (keys.KeyA ? 0.55 : 0) - (keys.KeyD ? 0.55 : 0),
      throttleUp: !!keys.KeyW,
      throttleDown: !!keys.KeyS,
      boost: !!(keys.ShiftLeft || keys.ShiftRight)
    };
  }

  return { keys: keys, mouse: mouse, attach: attach, readControls: readControls };
})();
