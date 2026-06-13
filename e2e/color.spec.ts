import { test, expect } from "@playwright/test";

// #fbe39a (Gold) and #a8d4f5 (Sky) as computed rgb.
const GOLD = "rgb(251, 227, 154)";
const SKY = "rgb(168, 212, 245)";

test("assign a color on create and change it from the event header", async ({ page }) => {
  await page.goto("/");

  // Timeline
  await page.getByRole("button", { name: "+ New Timeline" }).click();
  await page.getByLabel("Name").fill("Color World");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Color World" }).last().click();
  await page.waitForURL(/\/timelines\//);

  // Period
  await page.getByRole("button", { name: "+ Add Period" }).click();
  await page.getByLabel("Name").fill("The Age");
  await page.getByRole("button", { name: "Save" }).click();

  // Event with a Gold color
  await page.getByText("The Age").click(); // expand
  await page.getByRole("button", { name: "+ Add Event" }).click();
  await page.getByLabel("Name").fill("The Founding");
  await page.getByRole("radio", { name: "Gold" }).click();
  await page.getByRole("button", { name: "Save" }).click();

  const eventCard = page.locator(".event-card", { hasText: "The Founding" });
  await expect(eventCard).toHaveCSS("background-color", GOLD);

  // Open the event and change its color to Sky from the header picker
  await page.getByRole("link", { name: /The Founding/ }).click();
  await page.waitForURL(/\/events\//);
  await page.getByRole("button", { name: /Color|Gold/ }).click();
  await page.getByRole("radio", { name: "Sky" }).click();

  // Back on the timeline via breadcrumb, re-expand, and confirm the tint changed
  await page.getByRole("link", { name: "Color World" }).click();
  await page.waitForURL(/\/timelines\//);
  await page.getByText("The Age").click(); // expand
  await expect(page.locator(".event-card", { hasText: "The Founding" })).toHaveCSS(
    "background-color",
    SKY,
  );
});
