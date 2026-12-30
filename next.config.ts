import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // PDF.js and Tesseract load workers, WebAssembly, fonts and language data from disk at runtime.
  serverExternalPackages: ["pdfjs-dist", "tesseract.js", "mongodb"],
  outputFileTracingIncludes: {
    "/api/cron/collect": [
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/pdfjs-dist/cmaps/**",
      "./node_modules/pdfjs-dist/standard_fonts/**",
      "./node_modules/pdfjs-dist/wasm/**",
      "./node_modules/tesseract.js/src/**",
      "./node_modules/tesseract.js-core/tesseract-core{,-simd,-relaxedsimd}{,-lstm}.{js,wasm}",
      "./node_modules/@tesseract.js-data/{ben,eng}/4.0.0_best_int/**",
      // Packages required only inside Tesseract's worker thread, which tracing does not follow.
      "./node_modules/{bmp-js,is-url,node-fetch,regenerator-runtime,wasm-feature-detect,whatwg-url,tr46,webidl-conversions,zlibjs}/**",
    ],
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
