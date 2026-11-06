import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

test("customer can privately export only their own records and request a non-destructive deletion review", async ({page}) => {
  const email="privacy-browser-"+randomUUID()+"@example.test";
  await page.goto("/en/register");
  await page.getByLabel("Name").fill("Privacy Browser Customer");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill("R6-privacy-test-password!");
  await page.getByRole("button",{name:"Create account"}).click();
  await expect(page.getByRole("heading",{name:/Welcome, Privacy Browser Customer/})).toBeVisible();
  const [download]=await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button",{name:"Export my data"}).click(),
  ]);
  expect(download.suggestedFilename()).toBe("gram-bazaar-my-data.json");
  const data=JSON.parse(await readFile(await download.path(),"utf8"));
  expect(data.account.email).toBe(email);
  expect(data.orders).toEqual([]);
  expect(data.account.password).toBeUndefined();
  await page.getByRole("button",{name:"Request account deletion review"}).click();
  await expect(page.getByRole("status").filter({hasText:"No information was deleted"})).toBeVisible();
  await page.getByRole("button",{name:"View my requests"}).click();
  await expect(page.getByRole("list",{name:"My privacy requests"})).toContainText("Account deletion review");
  await page.reload();
  await expect(page.getByRole("heading",{name:/Welcome, Privacy Browser Customer/})).toBeVisible();
});
