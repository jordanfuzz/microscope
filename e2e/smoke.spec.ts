import { test, expect } from "@playwright/test";

test("create timeline -> period -> event -> scene and read it", async ({ page }) => {
  await page.goto("/");

  // Create a timeline
  await page.getByRole("button", { name: "+ New Timeline" }).click();
  await page.getByLabel("Name").fill("E2E World");
  await page.getByRole("button", { name: "Save" }).click();

  // Open it — use .last() in case prior runs left duplicate "E2E World" entries
  await page.getByRole("link", { name: "E2E World" }).last().click();
  // InlineEditableText renders the timeline name with role="button", not a heading.
  // Use URL + "+ Add Period" button presence as the "page loaded" check instead.
  await expect(page).toHaveURL(/\/timelines\//);
  await expect(page.getByRole("button", { name: "+ Add Period" })).toBeVisible();

  // Add a period
  await page.getByRole("button", { name: "+ Add Period" }).click();
  await page.getByLabel("Name").fill("The Long War");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("The Long War")).toBeVisible();

  // Expand and add an event
  await page.getByRole("button", { name: /expand/i }).click();
  await page.getByRole("button", { name: "+ Add Event" }).click();
  await page.getByLabel("Name").fill("The Betrayal");
  await page.getByRole("button", { name: "Save" }).click();

  // Open the event, add a scene
  await page.getByRole("link", { name: /The Betrayal/ }).click();
  await page.getByRole("button", { name: "+ Add Scene" }).click();
  await page.getByLabel("Title").fill("The last council");
  await page.getByRole("button", { name: "Save" }).click();

  // Open the scene, write a body
  await page.getByRole("link", { name: /The last council/ }).click();
  await page.getByRole("button", { name: "Edit script" }).click();
  await page.getByRole("textbox", { name: "Scene body" }).fill("**ALICE:** We are undone.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("We are undone.")).toBeVisible();
});
