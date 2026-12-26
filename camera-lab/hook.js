/* Lab instrumentation. Added around the engine by the harness; the engine files themselves are not changed.
   Every simulated video frame carries its number as a bar code in the top-left corner (outside the face). */
(function () {
  var c = document.createElement('canvas'); c.width = 130; c.height = 10; var g = c.getContext('2d', { willReadFrequently: true });
  var LAB = window.LAB = { t0: performance.now(), det: [], show: [], ev: {}, fit: null, tracks: [] };
  LAB.code = function (v) {
    try { g.drawImage(v, 0, 0, 130, 10, 0, 0, 130, 10); var d = g.getImageData(0, 5, 130, 1).data, b = [], i; for (i = 0; i < 13; i++) b.push(d[(i * 10 + 5) * 4] > 125 ? 1 : 0);
      if (b[0] !== 1 || b[1] !== 0) return -1; var n = 0, p = 0; for (i = 0; i < 10; i++) if (b[i + 2]) { n |= 1 << i; p ^= 1; } return p === b[12] ? n : -1; } catch (e) { return -2; }
  };
  function dom() {
    var L = document.querySelectorAll('.bo-tp-stage .bo-tp-l'), f = L[L.length - 1]; if (!f) return null;
    var arm = function (e) { return { o: +e.style.opacity, tr: e.style.transform, w: parseFloat(e.style.width) || 0, h: parseFloat(e.style.height) || 0, clip: (e.parentNode.style.clipPath || '').length > 60 }; };
    return { o: +f.style.opacity, m: f.style.transform, l: L[1] ? arm(L[1]) : null, r: L[2] ? arm(L[2]) : null };
  }
  LAB.dom = dom;
  LAB.wrapFit = function (F) {
    var o = {}; Object.getOwnPropertyNames(F).forEach(function (k) { o[k] = F[k]; });
    o.solveLayers = function (m, s) { var r = F.solveLayers(m, s); LAB.fit = { pd: m.pdMm, k: m.pxPerMm, y: m.yawDeg, p: m.pitchDeg, r: m.rollDeg, d: m.distMm, fl: m.flags, seat: r.info.seatMm, near: [r.left && r.left.near, r.right && r.right.near] }; return r; };
    return o;
  };
  LAB.wrapLandmarker = function (P) {
    var od = P.detectForVideo, oi = P.detect;
    P.detectForVideo = function (v, ts) {
      var id = LAB.code(LAB.src || v), t = performance.now(), r = od.call(this, v instanceof HTMLVideoElement ? LAB.src || v : v, ts), dt = performance.now() - t, lm = r.faceLandmarks && r.faceLandmarks[0], e = { id: id, t: t, dt: dt, n: lm ? 1 : 0, vw: v.videoWidth, vh: v.videoHeight };
      if (lm) e.lm = [468, 469, 470, 471, 472, 473, 474, 475, 476, 477, 168, 6, 33, 263, 234, 454].map(function (k) { return [+lm[k].x.toFixed(5), +lm[k].y.toFixed(5)]; });
      if (lm && window.LAB_FULL) { var q = new Int16Array(478 * 3); for (var i = 0; i < 478; i++) { q[i * 3] = Math.round(lm[i].x * 16000); q[i * 3 + 1] = Math.round(lm[i].y * 16000); q[i * 3 + 2] = Math.round(lm[i].z * 16000); } e.full = btoa(String.fromCharCode.apply(null, new Uint8Array(q.buffer))); }
      LAB.fit = null; if (!LAB.ev.det) LAB.ev.det = t;
      queueMicrotask(function () { e.d = dom(); e.fit = LAB.fit; e.ms = performance.now() - t; if (e.d && e.d.o > .5 && !LAB.ev.glasses) LAB.ev.glasses = performance.now(); LAB.det.push(e); });
      return r;
    };
    return P;
  };
  // engine v5 runs the tracker in a worker: watch the messages instead (picture number when it is sent, drawing when the answer has been used)
  var W0 = window.Worker; if (W0) { window.Worker = function (u, o) {
    var w = new W0(u, o), sent = {}, post = w.postMessage.bind(w);
    w.postMessage = function (d, tr) { if (d && d.t === 'f') LAB.sent = (LAB.sent || 0) + 1, sent[d.id] = { id: LAB.code(d.b), t: performance.now(), vw: d.b.width, vh: d.b.height }; return post(d, tr); };
    w.addEventListener('message', function (ev) { var d = ev.data; if (d.t === 'ready') { LAB.ev.model = performance.now(); LAB.delegate = 'worker ' + d.dg; } if (d.t === 'dead') (LAB.err = LAB.err || []).push('worker: ' + d.e); if (d.t !== 'r') return;
      var e = sent[d.id]; delete sent[d.id]; if (!e) return; e.dt = performance.now() - e.t; e.n = d.lm ? 1 : 0; LAB.delegate = 'worker ' + d.dg; if (!LAB.ev.det) LAB.ev.det = performance.now(); LAB.fit = null;
      setTimeout(function () { e.d = dom(); e.fit = LAB.fit; if (e.d && e.d.o > .5 && !LAB.ev.glasses) LAB.ev.glasses = performance.now(); LAB.det.push(e); }, 0); });
    return w; }; }
  // longest time the page itself was stuck
  LAB.stall = 0; (function () { var l = performance.now(); setInterval(function () { var n = performance.now(); if (LAB.ev.tap && n - l > LAB.stall) LAB.stall = n - l; l = n; }, 20); document.addEventListener('click', function (e) { if (e.isTrusted || e.target.id === 'b') LAB.ev.tap = LAB.ev.tap || performance.now(); }, true); })();
  var md = navigator.mediaDevices;
  if (md && md.getUserMedia) { var gum = md.getUserMedia.bind(md); md.getUserMedia = function (q) {
    LAB.ev.ask = performance.now(); LAB.ask = JSON.stringify(q);
    var wait = window.LAB_WAIT ? new Promise(function (r) { var k = setInterval(function () { if (LAB.ev.model) { clearInterval(k); r(); } }, 50); }) : Promise.resolve();
    return wait.then(function () { return window.LAB_STREAM ? window.LAB_STREAM(q) : gum(window.LAB_CAM ? { video: { width: { ideal: LAB_CAM[0] }, height: { ideal: LAB_CAM[1] } } } : q); }).then(function (s) { s.getTracks().forEach(function (t) { LAB.tracks.push(t); }); LAB.ev.cam = performance.now(); return s; });
  }; }
  LAB.watch = function () { // what a person sees: which video frame is on screen together with which drawing
    var v = document.querySelector('.bo-tp video'); if (!v || v.dataset.lab) return; v.dataset.lab = 1; v.addEventListener('playing', function () { LAB.ev.play = LAB.ev.play || performance.now(); });
    (function f() { if (!v.isConnected) return; var d = dom(); if (v.videoWidth) LAB.show.push([LAB.code(v), performance.now(), d && d.o > .5 ? d.m : null]); requestAnimationFrame(f); })();
  };
  /* Lock-step camera: the engine gets frame i at the clock time a phone would, whatever the speed of this computer.
     cfg = { url, fps, n, rate (face measurements per second), w, h }. Only the clock, the stream and the frame callback are replaced. */
  LAB.lockstep = function (cfg) {
    var cv = document.createElement('canvas'), cb = null, vt = 0, cur = -1, real = performance.now.bind(performance), st; cv.width = cfg.w; cv.height = cfg.h; var x = cv.getContext('2d');
    HTMLVideoElement.prototype.requestVideoFrameCallback = function (f) { cb = f; return 1; };
    Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { get: function () { return cur < 0 ? 0 : 1 + cur / cfg.fps; }, set: function () {}, configurable: true });
    var img = function (i) { return fetch(cfg.url + i + '.jpg').then(function (r) { return r.blob(); }).then(createImageBitmap); };
    window.LAB_STREAM = function () { return img(0).then(function (b) { x.drawImage(b, 0, 0); st = cv.captureStream(0); var k = setInterval(function () { x.drawImage(b, 0, 0); st.getVideoTracks()[0].requestFrame(); if (cur >= 0) clearInterval(k); }, 40); return st; }); };
    // the engine copies the video picture: in lock-step it must get the frame of this very step
    var D0 = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (i) { if (i instanceof HTMLVideoElement) arguments[0] = cv; return D0.apply(this, arguments); };
    LAB.src = cv; LAB.ready = function () { return !!cb && !!LAB.ev.model; };
    var base = null, step = 0;
    LAB.go = async function (t1) {   // run until clip time t1 (s)
      if (base === null) { base = real(); performance.now = function () { return base + vt; }; }
      for (; step / cfg.rate < t1; step++) {
        var i = Math.floor(step / cfg.rate * cfg.fps + 1e-6); if (i >= cfg.n) return false; if (i === cur) continue;
        var b = await img(i); x.drawImage(b, 0, 0); b.close(); cur = i; vt = step / cfg.rate * 1000 + 1; st.getVideoTracks()[0].requestFrame(); var f = cb; cb = null; if (f) f(); await null; await null;
        if (!cb) return 'loop ended';
      }
      return true;
    };
  };
  new MutationObserver(function () { LAB.watch(); }).observe(document, { childList: true, subtree: true });
})();
