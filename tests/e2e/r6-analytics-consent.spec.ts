import { test, expect } from "@playwright/test";

for (const lang of ["en","bn"] as const) {
  test("R6D " + lang + " analytics consent withdrawal prevents future first-party events", async ({page})=>{
    await page.addInitScript(()=>{
      if (!sessionStorage.getItem("r6-consent-test-initialized")) {
        localStorage.setItem("gram-consent","yes");
        sessionStorage.setItem("gram-analytics","seeded-test-tab-id");
        sessionStorage.setItem("r6-consent-test-initialized","1");
      }
    });
    await page.goto("/"+lang);
    const withdraw=page.getByRole("button",{
      name:lang==="en"?"Withdraw analytics consent":"পরিসংখ্যানের অনুমতি প্রত্যাহার",
    });
    await withdraw.click();
    expect(await page.evaluate(()=>localStorage.getItem("gram-consent"))).toBe("no");
    expect(await page.evaluate(()=>sessionStorage.getItem("gram-analytics"))).toBe(null);
    const eventRequests:string[]=[];
    page.on("request",(request)=>{
      if(request.method()==="POST"&&new URL(request.url()).pathname==="/api/events")
        eventRequests.push(request.url());
    });
    await page.goto("/"+lang+"/search");
    await expect(page.getByRole("heading",{level:1})).toBeVisible();
    expect(eventRequests).toEqual([]);
    await page.getByRole("button",{
      name:lang==="en"?"Change analytics preference":"পরিসংখ্যানের পছন্দ পরিবর্তন",
    }).click();
    await expect(page.getByRole("button",{
      name:lang==="en"?"No thanks":"না",
      exact:true,
    })).toBeVisible();
  });
}
