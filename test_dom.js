// DOM-stub functional test for ai-video-editor — run with: node test_dom.js
// Loads the real index.html script with a minimal DOM stub and drives the UI code paths.
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

let pass = 0, fail = 0;
function eq(a, e, n) { if (JSON.stringify(a) === JSON.stringify(e)) pass++; else { fail++; console.log('FAIL ' + n + ': got ' + JSON.stringify(a) + ' want ' + JSON.stringify(e)); } }
function ok(c, n) { if (c) pass++; else { fail++; console.log('FAIL ' + n); } }

// ---- stubs ----
function makeCtx() {
  return {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', filter: '', globalAlpha: 1,
    fillRect() {}, clearRect() {}, drawImage() {}, fillText() {}, strokeText() {},
    measureText() { return { width: 40 }; }, save() {}, restore() {}, beginPath() {}, closePath() {},
  };
}
function makeEl(tag) {
  const el = {
    tagName: (tag || 'div').toUpperCase(), children: [], style: {}, dataset: {},
    value: '', checked: false, textContent: '', className: '', disabled: false,
    max: 100, min: 0, step: 0.1, src: '', currentTime: 0, volume: 1, muted: false,
    readyState: 4, videoWidth: 640, videoHeight: 360, naturalWidth: 720, naturalHeight: 1280,
    complete: true, width: 0, height: 0, href: '', download: '', _handlers: {}, _qs: {},
    addEventListener(ev, fn) { this._handlers[ev] = fn; },
    appendChild(c) { this.children.push(c); return c; },
    querySelector(sel) { if (!this._qs[sel]) this._qs[sel] = makeEl('span'); return this._qs[sel]; },
    removeAttribute() {}, load() {}, pause() {}, click() {},
    play() { return Promise.resolve(); },
    getContext() { return makeCtx(); },
    captureStream() { return { addTrack() {}, getAudioTracks() { return []; }, getVideoTracks() { return []; } }; },
    toDataURL() { return 'data:image/png;base64,AAAA'; },
  };
  let _html = '';
  Object.defineProperty(el, 'innerHTML', {
    get() { return _html; },
    set(v) { _html = v; el.children = []; },
  });
  return el;
}
const els = {};
const documentStub = {
  readyState: 'complete',
  getElementById(id) { if (!els[id]) els[id] = makeEl('div'); return els[id]; },
  createElement(tag) { return makeEl(tag); },
  addEventListener() {},
};
global.document = documentStub;
global.window = globalThis;
global.URL.createObjectURL = () => 'blob:test';
global.URL.revokeObjectURL = () => {};
global.Image = class { constructor() { this.complete = true; this.naturalWidth = 720; this.naturalHeight = 1280; } };
global.requestAnimationFrame = () => 0;
global.cancelAnimationFrame = () => {};
global.localStorage = (() => { const m = {}; return {
  getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); },
  removeItem: (k) => { delete m[k]; }, clear: () => { for (const k in m) delete m[k]; } }; })();
global.MediaRecorder = class {
  static isTypeSupported(m) { return m.indexOf('webm') >= 0; }
  constructor(stream, opts) { this.stream = stream; this.mimeType = opts.mimeType; this.state = 'inactive'; }
  start() { this.state = 'recording'; if (this.ondataavailable) this.ondataavailable({ data: { size: 2048 } }); }
  stop() { this.state = 'inactive'; if (this.onstop) this.onstop(); }
};
global.Blob = class { constructor(parts, opts) { this.size = (parts || []).reduce((s, p) => s + (p.size || 0), 0); this.type = (opts && opts.type) || ''; } };

async function main() {
  // load the real app script in this scope (sloppy eval exposes its top-level fns/vars).
  // NOTE: the app's leading 'use strict' would scope eval declarations, so strip it for the harness only.
  eval(script.replace("'use strict';", ''));

  // init ran during eval
  eq(canvas.width, 720, 'canvas 720 wide');
  eq(canvas.height, 1280, 'canvas 1280 tall');
  ok($('status').textContent.length > 0, 'status set on init');

  // sample project
  loadSample();
  eq(state.clips.length, 3, 'sample 3 clips');
  eq(state.duration, 15, 'sample 15s total');
  ok(state.cues.length > 0, 'sample captions present');
  eq($('timeline').children.length, 3, 'timeline renders 3 clips');
  ok(media[state.clips[0].mediaId], 'sample media registered');

  // preview renders without throwing
  renderFrame(0); renderFrame(7.5); renderFrame(14.9);
  ok(true, 'renderFrame across timeline');

  // select + edit a clip
  selectClip(state.clips[0].id);
  eq($('clipEditor').style.display, 'block', 'editor shows on select');
  $('trimStart').value = '1'; $('trimEnd').value = '4'; $('stillDur').value = '5';
  $('overlayText').value = 'TEST OVERLAY';
  applyClipEdits();
  eq(state.clips[0].overlayText, 'TEST OVERLAY', 'overlay applied');

  // split at playhead (clip 2 is a 5s still; playhead 7.5 -> local 2.5)
  state.playhead = 7.5;
  splitAtPlayhead();
  eq(state.clips.length, 4, 'split makes 4 clips');
  eq(state.duration, 15, 'duration unchanged after split');

  // move + delete
  const firstId = state.clips[0].id;
  selectClip(firstId); moveSelected(1);
  eq(state.clips[1].id, firstId, 'move right works');
  selectClip(firstId); deleteClip(firstId);
  eq(state.clips.length, 3, 'delete works');

  // aspect switch via the real change handler
  $('aspectSel').value = '16:9';
  els.aspectSel._handlers.change.call(els.aspectSel);
  eq(canvas.width, 1280, 'aspect 16:9 width');
  eq(canvas.height, 720, 'aspect 16:9 height');
  $('aspectSel').value = '9:16';
  els.aspectSel._handlers.change.call(els.aspectSel);
  eq(canvas.width, 720, 'aspect back to 9:16');

  // AI breakdown — rule engine (no key)
  $('scriptInput').value = 'Your receptionist costs $1,188 a year. Mine costs $99. Once. CloudTalk charges $99 a month, Goodcall $79, Rosie $49 — every month, forever. Do the twelve-month math.';
  $('groqKey').value = '';
  runBreakdown();
  ok($('sceneOut').innerHTML.indexOf('Rule engine') >= 0, 'breakdown uses rule engine');
  ok($('sceneOut').innerHTML.indexOf('$1,188') >= 0, 'breakdown keeps numbers');

  // auto captions from script
  autoCaptionsFromScript();
  ok(state.cues.length >= 3, 'auto captions from script');

  // SRT import path (pure parse already covered; wire the FileReader path lightly)
  eq(parseSRT('1\n00:00:01,000 --> 00:00:02,000\nHi\n').length, 1, 'srt parse via app fn');

  // save / clear / load
  saveProject();
  ok(global.localStorage.getItem('vq-ai-video-editor'), 'project saved');
  clearAll();
  eq(state.clips.length, 0, 'clear empties clips');
  loadProject();
  eq(state.clips.length, 3, 'load restores 3 clips');
  ok(state.clips[0]._missing, 'loaded clips flagged missing media (honest)');

  // HTML scenes (HyperFrames-style)
  $('sceneHtml').value = '<script>alert(1)</script>';
  $('sceneCss').value = '';
  addHtmlScene();
  eq(state.clips.length, 3, 'scene validation rejects script (no clip added)');
  ok($('sceneError').textContent.length > 0, 'scene error shown');
  $('sceneTpl').value = '1';
  els.sceneTpl._handlers.change.call(els.sceneTpl);
  ok($('sceneHtml').value.indexOf('12-month math') >= 0, 'template 1 fills html');
  const dBefore = state.duration; // note: earlier split/delete tests left the timeline at 10s, not 15s
  addHtmlScene();
  eq(state.clips.length, 4, 'scene adds 4th clip');
  eq(state.clips[3].type, 'html', 'new clip is html type');
  eq(state.duration, dBefore + 5, 'duration grows by scene length');
  eq($('timeline').children.length, 4, 'timeline renders 4 clips');
  previewHtmlScene();
  ok($('status').textContent.indexOf('Scene preview') >= 0, 'preview status');
  let draws = 0;
  const _di = ctx.drawImage.bind(ctx);
  ctx.drawImage = function () { draws++; return _di.apply(this, arguments); };
  state.playhead = state.duration - 2.5; // inside the 5s scene at the timeline end
  renderFrame(state.playhead);
  ok(draws > 0, 'scene frame draws to canvas');
  saveProject();
  clearAll();
  eq(state.clips.length, 0, 'clear empties clips incl scene');
  loadProject();
  eq(state.clips.length, 4, 'load restores 4 clips incl scene');
  ok(!state.clips[3]._missing, 'html scene NOT flagged missing on load');
  ok(state.clips[0]._missing, 'media clips still flagged missing');

  // export flow with stubbed MediaRecorder (timeline now includes an HTML scene)
  loadSample();
  addHtmlScene();
  eq(state.clips.length, 4, 'export timeline has scene clip');
  eq(state.duration, 20, 'export timeline 20s with scene');
  exportVideo();
  ok(exporting, 'exporting flag set');
  ok(recorder && recorder.state === 'recording', 'recorder recording');
  state.playing = false; // simulate playback finishing
  await new Promise(r => setTimeout(r, 1200)); // let the 300ms stop-check fire
  ok(!exporting, 'export finished');
  eq($('downloadArea').children.length, 1, 'download link created');
  ok($('downloadArea').children[0].download.indexOf('.webm') >= 0, 'download is .webm');
  ok($('exportStatus').innerHTML.indexOf('Export done') >= 0, 'export status done');

  console.log('DOM: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
}
main().catch(e => { console.error('DOM HARNESS ERROR', e); process.exit(1); });
