import { expect, test } from "@playwright/test";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

test.describe("FemSense AI End-to-End Portal Smoke & Journey Checks", () => {
  test("Landing page renders FemSense AI branding, three portals, and privacy isolation notice", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Empowering Menstrual Health/i })).toBeVisible();
    await expect(page.getByText(/USER PORTAL/i)).toBeVisible();
    await expect(page.getByText(/NGO FIELD PORTAL/i)).toBeVisible();
    await expect(page.getByText(/GOVERNMENT PORTAL/i)).toBeVisible();
    await expect(page.getByText(/femsense_health/i).first()).toBeVisible();
    await expect(page.getByText(/femsense_welfare/i).first()).toBeVisible();
  });

  test("Protected routes redirect unauthenticated users to login", async ({ page }) => {
    for (const path of ["/user", "/ngo", "/government"]) {
      await page.goto(path);
      await page.waitForURL(/\/auth\/login/);
    }
    await expect(page.getByRole("button", { name: /Sign In/i })).toBeVisible();

    await page.goto("/auth/register");
    await expect(
      page.getByRole("heading", { name: /Create Personal Health Account/i })
    ).toBeVisible();
  });

  test("Full authenticated USER journey across profile, cycles, symptoms, live Gemini assessment, and cleanup", async ({
    page,
    request,
  }) => {
    const ready = await request.get(`${BACKEND_URL}/api/readiness`);
    test.skip(!ready.ok(), "MySQL readiness unavailable; skipping live DB E2E journey.");

    const uniqueEmail = `e2e.user.${Date.now()}@example.com`;
    await page.goto("/auth/register");
    await page.getByLabel("Full Name").fill("E2E Test User");
    await page.getByLabel("Email Address").fill(uniqueEmail);
    await page.getByLabel("Password", { exact: true }).fill("StrongPass123");
    await page.getByLabel("Confirm Password").fill("StrongPass123");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /Create Account/i }).click();

    await page.waitForURL(/\/user$/);
    await expect(page.getByText(/Welcome back, E2E Test User/i)).toBeVisible();

    // Health Profile
    await page.getByRole("link", { name: /My Health Profile/i }).click();
    await page.waitForURL(/\/user\/profile/);
    await page.getByLabel(/Age \(12/i).fill("24");
    await page.getByLabel(/Height \(cm\)/i).fill("160");
    await page.getByLabel(/Weight \(kg\)/i).fill("64");
    await page.getByRole("button", { name: /Save Health Profile/i }).click();
    await expect(page.getByText(/BMI: 25\.00 kg\/m/i)).toBeVisible();

    // Period Tracker
    await page.getByRole("link", { name: /Period Tracker/i }).click();
    await page.waitForURL(/\/user\/cycles/);
    await page.getByLabel("Period Start Date").fill("2026-11-01");
    await page.getByLabel("Period End Date").fill("2026-11-05");
    await page.getByRole("button", { name: /Save Cycle Record/i }).click();
    await expect(page.getByText(/5 d/)).toBeVisible();

    // Symptom Tracker
    await page.getByRole("link", { name: /Symptom Tracker/i }).click();
    await page.waitForURL(/\/user\/symptoms/);
    await page.getByRole("button", { name: /Save Symptom Log/i }).click();
    await expect(page.getByRole("cell", { name: "Irregular periods" }).first()).toBeVisible();

    // AI Health Assessment (grant consent & invoke live Gemini + ChromaDB)
    await page.getByRole("link", { name: /AI Health Assessment/i }).click();
    await page.waitForURL(/\/user\/assessment/);
    await page.getByRole("button", { name: /Grant AI Consent/i }).click();
    await expect(page.getByText("Consent Granted", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Analyse My Health/i }).click();
    await expect(page.getByText(/Verified Medical References/i)).toBeVisible({ timeout: 45000 });

    // Clean up temporary test user via Settings
    await page.getByRole("link", { name: /Settings/i }).click();
    await page.waitForURL(/\/user\/settings/);
    await page.getByLabel("Confirm Email").fill(uniqueEmail);
    await page.getByLabel("Confirm Password").fill("StrongPass123");
    await page.getByRole("button", { name: /Delete Account & All Health Data/i }).click();
    await page.waitForURL(/\/$/);
  });

  test("NGO Field Portal & Government Monitoring Portal live navigation checks", async ({
    page,
  }) => {
    const ngoEmail = process.env.E2E_NGO_EMAIL;
    const ngoPwd = process.env.E2E_NGO_PASSWORD;
    const govEmail = process.env.E2E_GOV_EMAIL;
    const govPwd = process.env.E2E_GOV_PASSWORD;
    test.skip(!ngoEmail || !ngoPwd || !govEmail || !govPwd, "Portal E2E env credentials not supplied.");

    // NGO login & pages
    await page.goto("/auth/login?portal=NGO");
    await page.getByLabel("Email Address").fill(ngoEmail!);
    await page.getByLabel("Password").fill(ngoPwd!);
    await page.getByRole("button", { name: /Sign In/i }).click();
    await page.waitForURL(/\/ngo$/);
    await expect(page.getByText(/NGO Welfare Operations/i)).toBeVisible();

    await page.getByRole("link", { name: /My Activities/i }).click();
    await page.waitForURL(/\/ngo\/activities/);
    await page.getByRole("link", { name: /Profile/i }).click();
    await page.waitForURL(/\/ngo\/profile/);
    await page.getByRole("button", { name: /Logout/i }).click();
    await page.waitForURL(/\/auth\/login/);

    // Government login & pages
    await page.goto("/auth/login?portal=GOVERNMENT");
    await page.getByLabel("Email Address").fill(govEmail!);
    await page.getByLabel("Password").fill(govPwd!);
    await page.getByRole("button", { name: /Sign In/i }).click();
    await page.waitForURL(/\/government$/);
    await expect(page.getByText(/Authorized Administrative Jurisdiction/i)).toBeVisible();

    await page.getByRole("link", { name: /Pending Verification/i }).click();
    await page.waitForURL(/\/government\/verification/);
    await page.getByRole("link", { name: /Activity Map/i }).click();
    await page.waitForURL(/\/government\/map/);
    await page.getByRole("link", { name: /Reports/i }).click();
    await page.waitForURL(/\/government\/reports/);
    await expect(page.getByRole("button", { name: /Export CSV Report/i })).toBeVisible();
    await page.getByRole("button", { name: /Logout/i }).click();
    await page.waitForURL(/\/auth\/login/);
  });
});
