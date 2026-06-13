import { test, expect } from "@playwright/test";

test("create timeline -> period -> event -> scene and read it", async ({ page }) => {
  await page.goto("/");

  // Create a timeline
  await page.getByRole("button", { name: "+ New Timeline" }).click();
  await page.getByLabel("Name").fill("E2E World");
  await page.getByRole("button", { name: "Save" }).click();

  // Open it — use .last() in case prior runs left duplicate "E2E World" entries
  await page.getByRole("link", { name: "E2E World" }).last().click();
  await page.waitForURL(/\/timelines\//);
  await expect(page.getByRole("heading", { name: "E2E World" })).toBeVisible();

  // Add a period (with a date)
  await page.getByRole("button", { name: "+ Add Period" }).click();
  await page.getByLabel("Name").fill("The Long War");
  await page.getByLabel("Date").fill("Year 400");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("The Long War")).toBeVisible();
  await expect(page.getByText("Year 400")).toBeVisible();

  // Expand the period by clicking the card, then add an event
  await page.getByText("The Long War").click();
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

test("delete a timeline: cancel keeps it, confirm removes it", async ({ page }) => {
  const name = `Doomed World ${Date.now()}`;

  await page.goto("/");
  await page.getByRole("button", { name: "+ New Timeline" }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Save" }).click();

  await page.getByRole("link", { name }).last().click();
  await page.waitForURL(/\/timelines\//);
  await expect(page.getByRole("heading", { name })).toBeVisible();

  // Cancel must NOT delete.
  await page.getByRole("button", { name: "Delete timeline" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();

  // Confirm deletes and returns to the home list.
  await page.getByRole("button", { name: "Delete timeline" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.waitForURL("**/");
  await expect(page.getByRole("link", { name })).toHaveCount(0);
});
