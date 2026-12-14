(() => {
  'use strict';
  const CFG = __MAAM_FINGERPRINT_CONFIG__;
  if (window.__maamFingerprintV1) return;
  try { Object.defineProperty(window, '__maamFingerprintV1', { value: CFG.seed }); } catch (_) {}
  const hash = (value) => {
    let h = 2166136261 >>> 0;
    const text = String(value);
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  };
  const define = (target, name, value) => {
    try { Object.defineProperty(target, name, { configurable: true, enumerable: true, get: () => value }); } catch (_) {}
  };
  const maskNative = (fn, name) => {
    try { Object.defineProperty(fn, 'toString', { configurable: true, value: () => `function ${name}() { [native code] }` }); } catch (_) {}
    return fn;
  };
  const nav = window.navigator;
  define(nav, 'userAgent', CFG.userAgent);
  define(nav, 'appVersion', CFG.appVersion);
  define(nav, 'platform', CFG.platform);
  define(nav, 'vendor', CFG.vendor);
  define(nav, 'hardwareConcurrency', CFG.hardwareConcurrency);
  define(nav, 'maxTouchPoints', CFG.maxTouchPoints);
  if (CFG.deviceMemory !== null) define(nav, 'deviceMemory', CFG.deviceMemory);
  if (CFG.language) {
    define(nav, 'language', CFG.language);
    define(nav, 'languages', Object.freeze([CFG.language, CFG.language.split('-')[0]]));
  }
  if (CFG.userAgentData && nav.userAgentData) {
    const nativeData = nav.userAgentData;
    const low = { brands: CFG.userAgentData.brands, mobile: CFG.userAgentData.mobile, platform: CFG.userAgentData.platform };
    const data = {
      get brands() { return low.brands; }, get mobile() { return low.mobile; }, get platform() { return low.platform; },
      getHighEntropyValues: maskNative(async function getHighEntropyValues(hints) {
        let nativeHigh = {};
        try { nativeHigh = await nativeData.getHighEntropyValues(hints); } catch (_) {}
        const result = Object.assign({}, low, nativeHigh);
        for (const key of (Array.isArray(hints) ? hints : [])) {
          if (Object.prototype.hasOwnProperty.call(CFG.userAgentData.highEntropy, key)) result[key] = CFG.userAgentData.highEntropy[key];
        }
        return result;
      }, 'getHighEntropyValues'),
      toJSON: maskNative(function toJSON() { return low; }, 'toJSON'),
    };
    try { Object.defineProperty(nav, 'userAgentData', { configurable: true, value: data }); } catch (_) {}
  }
  for (const target of [window.screen]) {
    if (!target) continue;
    define(target, 'width', CFG.screen.width); define(target, 'height', CFG.screen.height);
    define(target, 'availWidth', CFG.screen.availWidth); define(target, 'availHeight', CFG.screen.availHeight);
    define(target, 'colorDepth', CFG.screen.colorDepth); define(target, 'pixelDepth', CFG.screen.colorDepth);
  }
  define(window, 'devicePixelRatio', CFG.screen.pixelRatio);
  if (CFG.language && window.Intl) {
    for (const key of ['DateTimeFormat', 'NumberFormat', 'Collator', 'PluralRules', 'RelativeTimeFormat', 'ListFormat', 'Locale']) {
      const Native = window.Intl[key];
      if (typeof Native !== 'function') continue;
      const Wrapped = function (locales, options) { return new Native(locales == null ? [CFG.language] : locales, options); };
      Wrapped.prototype = Native.prototype;
      try { Object.setPrototypeOf(Wrapped, Native); } catch (_) {}
      try {
        Object.defineProperty(Wrapped, 'supportedLocalesOf', { configurable: true, value: Native.supportedLocalesOf ? Native.supportedLocalesOf.bind(Native) : undefined });
        Object.defineProperty(window.Intl, key, { configurable: true, writable: true, value: Wrapped });
      } catch (_) {}
    }
  }
  const noisyCanvas = new WeakSet();
  const applyCanvasNoise = (canvas) => {
    if (!canvas || noisyCanvas.has(canvas) || canvas.width < 2 || canvas.height < 2) return;
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    const width = Math.min(canvas.width, 48), height = Math.min(canvas.height, 48);
    const x = hash(CFG.seed + ':canvas:x') % (canvas.width - width + 1);
    const y = hash(CFG.seed + ':canvas:y') % (canvas.height - height + 1);
    const image = ctx.getImageData(x, y, width, height), pixels = image.data;
    for (let i = 0; i < pixels.length; i += 16) {
      const h = hash(CFG.seed + ':canvas:' + i), delta = (h % 3) - 1;
      pixels[i] = Math.max(0, Math.min(255, pixels[i] + delta));
      if ((h & 1) === 0) pixels[i + 2] = Math.max(0, Math.min(255, pixels[i + 2] + (delta === 0 ? 1 : -delta)));
    }
    ctx.putImageData(image, x, y); noisyCanvas.add(canvas);
  };
  const wrapCanvasRead = (proto, name) => {
    if (!proto || typeof proto[name] !== 'function') return;
    const original = proto[name];
    const wrapped = function (...args) { try { applyCanvasNoise(this); } catch (_) {} return original.apply(this, args); };
    maskNative(wrapped, name); try { proto[name] = wrapped; } catch (_) {}
  };
  wrapCanvasRead(window.HTMLCanvasElement && window.HTMLCanvasElement.prototype, 'toDataURL');
  wrapCanvasRead(window.HTMLCanvasElement && window.HTMLCanvasElement.prototype, 'toBlob');
  if (window.OffscreenCanvas && window.OffscreenCanvas.prototype) {
    const original = window.OffscreenCanvas.prototype.convertToBlob;
    if (typeof original === 'function') {
      const wrapped = async function (...args) {
        try {
          const ctx = this.getContext('2d');
          if (ctx && !noisyCanvas.has(this) && this.width > 0 && this.height > 0) {
            const image = ctx.getImageData(0, 0, Math.min(this.width, 32), Math.min(this.height, 32));
            if (image.data.length >= 4) { image.data[0] = Math.max(0, Math.min(255, image.data[0] + (hash(CFG.seed + ':offscreen') % 3) - 1)); ctx.putImageData(image, 0, 0); noisyCanvas.add(this); }
          }
        } catch (_) {}
        return original.apply(this, args);
      };
      maskNative(wrapped, 'convertToBlob'); try { window.OffscreenCanvas.prototype.convertToBlob = wrapped; } catch (_) {}
    }
  }
  const wrapWebGL = (proto) => {
    if (!proto) return;
    const getParameter = proto.getParameter;
    if (typeof getParameter === 'function') {
      const wrapped = function (parameter) {
        const debug = this.getExtension('WEBGL_debug_renderer_info');
        if (debug && parameter === debug.UNMASKED_VENDOR_WEBGL) return CFG.webgl.vendor;
        if (debug && parameter === debug.UNMASKED_RENDERER_WEBGL) return CFG.webgl.renderer;
        if (parameter === 7936) return 'WebKit'; if (parameter === 7937) return 'WebKit WebGL';
        return getParameter.call(this, parameter);
      };
      maskNative(wrapped, 'getParameter'); try { proto.getParameter = wrapped; } catch (_) {}
    }
    const readPixels = proto.readPixels;
    if (typeof readPixels === 'function') {
      const wrapped = function (...args) {
        const result = readPixels.apply(this, args);
        try {
          const pixels = args[6];
          if (pixels && pixels.length >= 4) { const index = (hash(CFG.seed + ':webgl:' + args[0] + ':' + args[1]) % Math.max(1, Math.floor(pixels.length / 4))) * 4; pixels[index] = (pixels[index] + 1 + (hash(CFG.seed + ':webgl:delta') % 2)) & 255; }
        } catch (_) {}
        return result;
      };
      maskNative(wrapped, 'readPixels'); try { proto.readPixels = wrapped; } catch (_) {}
    }
  };
  wrapWebGL(window.WebGLRenderingContext && window.WebGLRenderingContext.prototype);
  wrapWebGL(window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype);
  if (window.AudioBuffer && window.AudioBuffer.prototype) {
    const original = window.AudioBuffer.prototype.getChannelData, audioState = new WeakSet();
    const wrapped = function (...args) {
      const channel = original.apply(this, args);
      try { if (!audioState.has(this) && channel.length > 32) { const index = hash(CFG.seed + ':audio:' + args[0]) % 32; channel[index] += (hash(CFG.seed + ':audio:delta') % 2 === 0 ? 1 : -1) * 1e-7; audioState.add(this); } } catch (_) {}
      return channel;
    };
    maskNative(wrapped, 'getChannelData'); try { window.AudioBuffer.prototype.getChannelData = wrapped; } catch (_) {}
  }
  const isHostCandidate = (text) => /(?:a=)?candidate:/i.test(text || '') && / typ host(?: |$)/i.test(text || '');
  const cleanSdp = (sdp) => typeof sdp === 'string' ? sdp.split(/\r?\n/).filter((line) => !isHostCandidate(line)).join('\r\n') : sdp;
  const wrapDescription = (description) => {
    if (!description || !description.sdp || cleanSdp(description.sdp) === description.sdp) return description;
    try { return window.RTCSessionDescription ? new window.RTCSessionDescription({ type: description.type, sdp: cleanSdp(description.sdp) }) : { type: description.type, sdp: cleanSdp(description.sdp) }; }
    catch (_) { return { type: description.type, sdp: cleanSdp(description.sdp) }; }
  };
  const wrapRtcProto = (proto) => {
    if (!proto) return;
    for (const name of ['createOffer', 'createAnswer']) {
      const original = proto[name]; if (typeof original !== 'function') continue;
      const wrapped = async function (...args) { return wrapDescription(await original.apply(this, args)); };
      maskNative(wrapped, name); try { proto[name] = wrapped; } catch (_) {}
    }
    const nativeAdd = proto.addEventListener;
    if (typeof nativeAdd === 'function') {
      const wrapped = function (type, listener, options) {
        if (type !== 'icecandidate' || !listener) return nativeAdd.call(this, type, listener, options);
        const wrappedListener = function (event) {
          if (event && event.candidate && isHostCandidate(event.candidate.candidate)) return;
          if (typeof listener === 'function') return listener.call(this, event);
          if (listener && typeof listener.handleEvent === 'function') return listener.handleEvent(event);
        };
        return nativeAdd.call(this, type, wrappedListener, options);
      };
      maskNative(wrapped, 'addEventListener'); try { proto.addEventListener = wrapped; } catch (_) {}
    }
    try {
      const descriptor = Object.getOwnPropertyDescriptor(proto, 'onicecandidate');
      if (descriptor && descriptor.get && descriptor.set) {
        const nativeGet = descriptor.get, nativeSet = descriptor.set;
        Object.defineProperty(proto, 'onicecandidate', {
          configurable: true, enumerable: descriptor.enumerable,
          get: function () { return nativeGet.call(this); },
          set: function (handler) {
            if (typeof handler !== 'function') return nativeSet.call(this, handler);
            const wrapped = function (event) { if (event && event.candidate && isHostCandidate(event.candidate.candidate)) return; return handler.call(this, event); };
            return nativeSet.call(this, wrapped);
          },
        });
      }
    } catch (_) {}
  };
  wrapRtcProto(window.RTCPeerConnection && window.RTCPeerConnection.prototype);
  wrapRtcProto(window.webkitRTCPeerConnection && window.webkitRTCPeerConnection.prototype);
})();
