import { test, expect } from "@playwright/test";

// #fbe39a (Gold) and #a8d4f5 (Sky) as computed rgb.
const GOLD = "rgb(251, 227, 154)";
const SKY = "rgb(168, 212, 245)";

test("assign a color on create and change it from the event header", async ({ page }) => {
  const stamp = Date.now();
  const timeline = `Color World ${stamp}`;
  const period = `The Age ${stamp}`;
  const event = `The Founding ${stamp}`;

  await page.goto("/");

  // Timeline
  await page.getByRole("button", { name: "+ New Timeline" }).click();
  await page.getByLabel("Name").fill(timeline);
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: timeline }).last().click();
  await page.waitForURL(/\/timelines\//);

  // Period
  await page.getByRole("button", { name: "+ Add Period" }).click();
  await page.getByLabel("Name").fill(period);
  await page.getByRole("button", { name: "Save" }).click();

  // Event with a Gold color
  await page.getByText(period).click(); // expand
  await page.getByRole("button", { name: "+ Add Event" }).click();
  await page.getByLabel("Name").fill(event);
  await page.getByRole("radio", { name: "Gold" }).click();
  await page.getByRole("button", { name: "Save" }).click();

  const eventCard = page.locator(".event-card", { hasText: event });
  await expect(eventCard).toHaveCSS("background-color", GOLD);

  // Open the event and change its color to Sky from the header picker
  await page.getByRole("link", { name: event }).click();
  await page.waitForURL(/\/events\//);
  await page.getByRole("button", { name: /Color|Gold/ }).click();
  await page.getByRole("radio", { name: "Sky" }).click();

  // Back on the timeline via breadcrumb, re-expand, confirm the tint changed
  await page.getByRole("link", { name: timeline }).click();
  await page.waitForURL(/\/timelines\//);
  await page.getByText(period).click(); // expand
  await expect(page.locator(".event-card", { hasText: event })).toHaveCSS("background-color", SKY);
});
