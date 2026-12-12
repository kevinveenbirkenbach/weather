const { test, expect } = require("@playwright/test");
const { appBaseUrl } = require("./_shared");

test.use({ ignoreHTTPSErrors: true });

test.beforeEach(async ({ page }) => {
  expect(appBaseUrl, "APP_BASE_URL must be set").toBeTruthy();
  await page.context().clearCookies();
});

require("./test-library");
require("./test-cache");
require("./test-page");
require("./test-panel");
require("./test-modes");
require("./test-personas");
