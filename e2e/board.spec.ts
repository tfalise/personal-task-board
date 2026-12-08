import { expect, test } from "@playwright/test";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

test("built standalone file opens offline and supports task creation and moving", async ({ page }) => {
  await page.goto(pathToFileURL(resolve("dist/personal-task-board.html")).href);
  await expect(page.getByRole("heading", { name: "To Do" })).toBeVisible();
  await page.getByRole("button", { name: /New task/i }).click();
  await page.getByLabel("What needs doing?").fill("Offline smoke test");
  await page.getByRole("button", { name: "Create task" }).click();
  const card = page.locator(".task-card").filter({ hasText: "Offline smoke test" });
  await expect(card).toBeVisible();
  await card.getByLabel(/Move "Offline smoke test" to column/).selectOption("inprogress");
  await expect(page.locator("#app-message")).toContainText("Task moved");
  await card.getByRole("button", { name: "Edit task: Offline smoke test" }).click();
  await page.getByRole("textbox", { name: "Description" }).fill("A task created in the standalone file.");
  await page.getByLabel("Due date").fill("2026-12-31");
  await page.getByLabel("Hashtags").fill("work, personal");
  await page.getByLabel("Add a comment").fill("First note");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.locator("#comment-list")).toContainText("First note");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator('[data-list="inprogress"]')).toContainText("A task created in the standalone file.");
  await page.getByLabel("More options").click();
  await page.getByLabel("Show task descriptions").uncheck();
  await expect(card.locator(".card-description")).toHaveCount(0);
  await page.getByLabel("Show task descriptions").check();
  await expect(card.locator(".card-description")).toHaveText("A task created in the standalone file.");
  await page.getByLabel("More options").click();
  await page.getByRole("button", { name: "#work" }).click();
  await page.getByLabel("Search tasks").fill("offline smoke");
  await expect(page.locator(".task-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Clear filters" }).click();
  const storageAvailable = await page.evaluate(() => {
    try { return localStorage.getItem("personal-task-board") !== null; }
    catch { return false; }
  });
  if (storageAvailable) {
    await page.reload();
    await expect(page.locator('[data-list="inprogress"]')).toContainText("Offline smoke test");
  }
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^personal-task-board-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(page.locator("#app-message")).toContainText("Backup exported");
});
