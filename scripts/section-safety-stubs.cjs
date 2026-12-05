/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS preload for the test runner */
// "server-only" throws outside a Next.js server; the rich-text renderer is pure, so stub it.
const M = require("module");
const orig = M._load;
M._load = function (req, ...a) {
  if (req === "server-only") return {};
  return orig.call(this, req, ...a);
};
