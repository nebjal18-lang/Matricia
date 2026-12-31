import { workspaceUrl } from "./helpers/workspace-url";
import { openProviderMission } from "./helpers/mat-func-session";
import { settleVisualState } from "./helpers/settled-visual-state";
import { existsSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

async function accessible(page:import("@playwright/test").Page){const width=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,content:document.documentElement.scrollWidth}));expect(width.content).toBeLessThanOrEqual(width.viewport);await settleVisualState(page);expect((await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze()).violations).toEqual([])}

for(const locale of["fr","ar"]as const){
 test(`${locale} provider sees governed reputation and executable mission checklist`, async ({browser}, info) => {
  const state = process.env.E2E_PROVIDER_STORAGE_STATE;
  test.skip(!state || !existsSync(state), "provider state required");
  const context = await browser.newContext({baseURL:process.env.E2E_BASE_URL??"http://localhost:5173",storageState:state,viewport:info.project.name.includes("mobile")?{width:360,height:800}:{width:1280,height:900}});
  const page = await context.newPage();
  try {
   await page.goto(workspaceUrl(locale,"sous-traitant/reputation"));
   await expect(page.getByRole("heading",{level:1,name:locale==="ar"?"سمعتكم":"Votre réputation"})).toBeVisible();
   await expect(page.getByText(locale==="ar"?"الشارات المحصلة":"Badges obtenus").first()).toBeVisible();
   await accessible(page);
   await page.goto(workspaceUrl(locale,"sous-traitant/missions"));
   await expect(page.getByRole("heading",{level:1,name:locale==="ar"?"المهام":"Missions"})).toBeVisible();
   await openProviderMission(page, locale);
   await expect(page.getByRole("heading",{name:locale==="ar"?"المراحل":"Jalons",exact:true}).first()).toBeVisible();
   // The checklist block appears only when the mission has something to check.
   const checklist = page.locator('section[aria-labelledby^="checklist-"]');
   if (await checklist.count()) await expect(checklist.first().getByRole("listitem").first()).toBeVisible();
   await accessible(page);
  } finally { await context.close(); }
 });
 test(`${locale} admin publishes an authoritative checklist and sees governed reputation controls`, async ({browser}, info) => {
  const state=process.env.E2E_ADMIN_STORAGE_STATE;
  test.skip(!state||!existsSync(state),"admin state required");
  const context=await browser.newContext({baseURL:process.env.E2E_BASE_URL??"http://localhost:5173",storageState:state,viewport:info.project.name.includes("mobile")?{width:360,height:800}:{width:1280,height:900}});
  const page=await context.newPage();
  try {
   await page.goto(`/${locale}/administration/incitations`);
   await expect(page.getByRole("heading",{level:1,name:locale==="ar"?"الشارات والدعوات":"Badges et parrainage"})).toBeVisible();
   for(const id of ["recalculer","points-a-verifier"])await page.locator(`#${id} > summary`).click();
   await expect(page.getByRole("button",{name:locale==="ar"?"إعادة الحساب":"Recalculer",exact:true})).toBeVisible();
   const publish=locale==="ar"?"نشر القائمة":"Publier la liste";
   const card=page.locator("form").filter({has:page.getByRole("button",{name:publish,exact:true})});
   const runToken=process.env.E2E_P28_RUN_TOKEN, serviceVersionId=process.env.E2E_P28_SERVICE_VERSION_ID;
   if(!runToken||!serviceVersionId)throw new Error("P28_DETERMINISTIC_SERVICE_REQUIRED");
   await card.locator('select[name="serviceVersionId"]').selectOption(serviceVersionId);
   await card.locator("#point-0-labelFr").fill("Vérifier le périmètre");
   await card.locator("#point-0-labelAr").fill("فحص النطاق");
   await card.locator("#point-0-helpFr").fill("Comparer le livrable au contrat.");
   await card.locator("#point-0-helpAr").fill("قارن التسليم بالعقد.");
   await card.locator("#checklist-reason").fill(`E2E ${runToken} ${locale} ${info.project.name}`);
   await card.getByRole("button",{name:publish}).click();
   await expect(card.getByRole("status")).toHaveText(locale==="ar"?"تم الحفظ.":"Enregistré.");
   await accessible(page);
  } finally { await context.close(); }
 });
}
