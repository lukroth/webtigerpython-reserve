import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

/**
 * The Git provider was commented out in ProviderMenu.vue alongside OneDrive.
 * Enabling it means three things have to agree: the provider option in the
 * template, the availableProviders list (which also decides whether the
 * selector renders at all), and the saved-selection restore.
 */
test.describe("Git provider", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 1400, height: 900 });
    testInfo.snapshotSuffix = "";
    // OneDrive is gated behind the experimental flag, which has no UI switch.
    await WTPpage.enableExperimentalFeatures();
    await WTPpage.openFileSidebar();
  });

  async function openProviderOptions(page: any) {
    await page.locator(".provider-btn").first().click();
    await page
      .locator(".provider-options")
      .waitFor({ state: "visible", timeout: 5000 });
  }

  test("git and onedrive are both offered as providers", async ({ page }) => {
    // The selector only renders when more than one provider is enabled, so its
    // presence is itself part of the assertion.
    await expect(page.locator(".provider-selector")).toBeVisible();

    await openProviderOptions(page);
    await expect(page.locator(".provider-item-git")).toBeVisible();
    await expect(page.locator(".provider-item-onedrive")).toBeVisible();
  });

  test("selecting git switches to its clone interface", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await openProviderOptions(page);
    await page.locator(".provider-item-git").first().click();

    await expect(page.locator(".provider-btn").first()).toContainText("Git");
    await expect(
      page.locator(".provider-menu button", { hasText: "Clone" }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });

  /** Opens the clone panel and submits a repository URL. */
  async function startClone(page: any, url: string) {
    await openProviderOptions(page);
    await page.locator(".provider-item-git").first().click();
    await page
      .locator(".provider-menu button", { hasText: "Clone" })
      .first()
      .click();
    const input = page.locator(
      'input[placeholder="https://github.com/user/repo.git"]',
    );
    await input.waitFor({ state: "visible", timeout: 5000 });
    await input.fill(url);
    await page.locator(".git-panel button").first().click();
  }

  test("a github url is fetched through the CORS proxy", async ({ page }) => {
    // GitHub serves no CORS headers for the git protocol, so chooseCorsProxy()
    // rewrites the request - getting this wrong makes every clone fail.
    const requested: string[] = [];
    await page.route("https://cors.isomorphic-git.org/**", (route) => {
      requested.push(route.request().url());
      return route.abort("failed");
    });

    await startClone(page, "https://github.com/octocat/Hello-World.git");

    await expect
      .poll(() => requested.length, { timeout: 20000 })
      .toBeGreaterThan(0);
    expect(requested[0]).toContain(
      "cors.isomorphic-git.org/github.com/octocat/Hello-World.git",
    );
    expect(requested[0]).toContain("service=git-upload-pack");
  });

  test("a failed clone leaves the existing workspace intact", async ({
    page,
  }) => {
    // The clone clears the workspace before fetching, so a network failure
    // after that point must not take the user's files with it.
    await page.route("https://cors.isomorphic-git.org/**", (route) =>
      route.abort("failed"),
    );

    await WTPpage.createFile("my_work.py");
    await expect(page.locator(".file-list")).toContainText("my_work.py");

    await startClone(page, "https://github.com/octocat/Hello-World.git");
    await page.waitForTimeout(10000);

    await expect(page.locator(".file-list")).toContainText("my_work.py");
  });

  // Hits github.com through cors.isomorphic-git.org, so it is opt-in: those
  // are two third-party services, and the proxy in particular is a free
  // community instance that is not always reachable.
  test("imports an example GitHub repository", async ({ page }) => {
    test.skip(
      !process.env.E2E_NETWORK,
      "set E2E_NETWORK=1 to allow reaching github.com and cors.isomorphic-git.org",
    );
    test.setTimeout(180000);

    await startClone(page, "https://github.com/octocat/Hello-World.git");

    // The repository's single file shows up in the workspace.
    await expect(page.locator(".file-list")).toContainText("README", {
      timeout: 120000,
    });
  });

  test("the git selection survives a reload", async ({ page }) => {
    await openProviderOptions(page);
    await page.locator(".provider-item-git").first().click();
    await expect(page.locator(".provider-btn").first()).toContainText("Git");

    await page.reload();
    await WTPpage.openFileSidebar();

    await expect(page.locator(".provider-btn").first()).toContainText("Git");
  });
});
