const { test } = require("@playwright/test");

const skipUnlessServiceEnabled = (name) =>
  test.skip(process.env[`${name.toUpperCase()}_SERVICE_ENABLED`] !== "true", `${name} is not part of this run`);

module.exports = { skipUnlessServiceEnabled };
