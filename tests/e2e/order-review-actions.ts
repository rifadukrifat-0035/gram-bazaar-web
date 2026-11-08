import { expect, type Page, type APIRequestContext } from "@playwright/test";
// Fixture transitions obey the same explicit verification and snapshot contract.
export async function advanceOrder(
  request: APIRequestContext,
  id: string,
  status: string,
) {
  const current = await (
    await request.get("/api/admin/order?id=" + encodeURIComponent(id))
  ).json();
  const response = await request.post("/api/admin/order", {
    headers: { Origin: "http://127.0.0.1:4173" },
    data: {
      id,
      ...(status === "confirmed"
        ? {
            review: {
              action: "approve",
              expectedRevision: current.review_revision,
              checks: { contactVerified: true, productsReady: true },
            },
          }
        : { status, expectedRevision: current.review_revision }),
    },
  });
  expect(response.status(), await response.text()).toBe(200);
}
export async function actOnOrder(page: Page, status: string) {
  const review = page.getByRole("region", {
    name: "Order verification",
    exact: true,
  });
  if (status === "confirmed") {
    await review
      .getByLabel("Customer and delivery details verified", { exact: true })
      .check();
    await review
      .getByLabel("Product availability and preparation readiness verified", {
        exact: true,
      })
      .check();
  }
  const response = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/admin/order" &&
      r.request().method() === "POST",
  );
  await review
    .getByRole("button", {
      name: status === "confirmed" ? "Approve order" : "Move to " + status,
      exact: true,
    })
    .click();
  const saved = await response;
  expect(saved.status(), await saved.text()).toBe(200);
}
