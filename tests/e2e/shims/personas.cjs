const { test, expect } = require("@playwright/test");

const requireDotenvValue = (raw, name) => {
  if (!raw) {
    throw new Error(`${name} is empty`);
  }
  return raw;
};

const expectHstsWhenTls = (headers, baseUrl, label) => {
  const hsts = expect(headers["strict-transport-security"], `${label} sends HSTS only over TLS`);
  return /^https:/i.test(baseUrl) ? hsts.toBeTruthy() : hsts.toBeFalsy();
};

const ownResponseHeaders = async (response) => {
  let request = response.request();
  while (request.redirectedFrom()) {
    request = request.redirectedFrom();
  }
  return ((await request.response()) || response).headers();
};

const coreOnly = () => test.skip(true, "persona flows need a core deploy with its login stack");

module.exports = {
  requireDotenvValue,
  decodeDotenvQuotedValue: (value) => value ?? "",
  normalizeBaseUrl: (value) => value.replace(/\/$/, ""),
  gotoOnion: (page, url, options) => page.goto(url, options),
  expectHstsWhenTls,
  ownResponseHeaders,
  runGuestFlow: coreOnly,
  runBiberFlow: coreOnly,
  runAdminFlow: coreOnly,
};
