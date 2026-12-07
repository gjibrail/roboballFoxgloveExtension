const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const Module = require("node:module");
const typescript = require("typescript");

test("loads each bundled font once per document and retries failures independently", async () => {
  const originalLoad = Module._load;
  const originalTs = require.extensions[".ts"];
  const originalFontFace = global.FontFace;
  let fontCount = 0;
  let shouldFail = false;
  const additions = [];
  try {
    Module._load = function (request, ...args) {
      if (request.endsWith(".otf")) return "data:font/otf;base64,Zm9udA==";
      return originalLoad.call(this, request, ...args);
    };
    require.extensions[".ts"] = (module, filename) =>
      module._compile(
        typescript.transpileModule(fs.readFileSync(filename, "utf8"), {
          compilerOptions: { module: typescript.ModuleKind.CommonJS, esModuleInterop: true },
        }).outputText,
        filename,
      );
    global.FontFace = class {
      constructor(family, source) {
        this.family = family;
        this.source = source;
        fontCount++;
      }
      load() {
        return shouldFail ? Promise.reject(new Error("bad font")) : Promise.resolve(this);
      }
    };
    const { loadBundledFont } = require("../src/bundledFonts.ts");
    const doc = { fonts: { add: (font) => additions.push(font) } };
    const first = loadBundledFont(doc, "numeric");
    const second = loadBundledFont(doc, "numeric");
    await Promise.all([first, second]);
    assert.equal(fontCount, 1);
    assert.equal(additions.length, 1);
    assert.equal(additions[0].family, "RAD Nasalization MonoNumeric");
    assert.equal(additions[0].source, 'url("data:font/otf;base64,Zm9udA==")');
    await loadBundledFont(doc, "numeric");
    assert.equal(fontCount, 1);
    await loadBundledFont(doc, "label");
    assert.equal(fontCount, 2);
    assert.equal(additions[1].family, "RAD Nasalization");

    const otherDoc = { fonts: { add: (font) => additions.push(font) } };
    shouldFail = true;
    await assert.rejects(loadBundledFont(otherDoc, "numeric"), /bad font/);
    assert.equal(additions.length, 2);
    shouldFail = false;
    await loadBundledFont(otherDoc, "numeric");
    assert.equal(fontCount, 4);
    assert.equal(additions.length, 3);
  } finally {
    Module._load = originalLoad;
    require.extensions[".ts"] = originalTs;
    global.FontFace = originalFontFace;
  }
});

test("waits for the font before switching and ignores completion after unmount", async () => {
  const React = require("react");
  const dispatcher = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
  const originalFontFace = global.FontFace;
  let resolveFont;
  let state;
  let effect;
  const doc = { fonts: { add() {} } };
  try {
    global.FontFace = class {
      load() { return new Promise((resolve) => { resolveFont = () => resolve(this); }); }
    };
    const { useBundledFont } = require("../src/bundledFonts.ts");
    dispatcher.current = {
      useState: () => [state, (value) => { state = value; }],
      useEffect: (fn) => { effect = fn; },
    };
    const fallback = '"Cascadia Code", "IBM Plex Mono", monospace';
    assert.equal(useBundledFont(doc, "numeric"), fallback);
    const cleanup = effect();
    cleanup();
    resolveFont();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(state, undefined);
    assert.equal(useBundledFont(doc, "numeric"), fallback);
    effect();
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(state, { doc, kind: "numeric" });
    assert.equal(useBundledFont(doc, "numeric"), `"RAD Nasalization MonoNumeric", ${fallback}`);
    assert.equal(useBundledFont(doc, "label"), fallback);
  } finally {
    dispatcher.current = null;
    global.FontFace = originalFontFace;
  }
});
