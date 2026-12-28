/*
 * Isolated UI regression smoke test. No production account or API is used.
 * Requires Playwright and Chromium (install with your usual test setup).
 * Run from the repository root after building shared workspace packages:
 * PLAYWRIGHT_MODULE=playwright node apps/admin/tests/ui-smoke.mjs
 * CHROMIUM_PATH can point to a system Chromium binary.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const timestamp = "2026-12-01T12:00:00.000Z";
const entity = (id) => ({ id, createdAt: timestamp, updatedAt: timestamp });
const admin = { ...entity("admin"), role: "admin", email: "admin@example.test", emailVerified: true, profile: { displayName: "Demo Admin" }, preferences: { units: "metric", timezone: "UTC", notificationsEnabled: true } };
const user = { ...admin, id: "user-1", role: "user", email: "athlete@example.test", profile: { displayName: "Demo Athlete" }, totalCredits: 10, remainingCredits: 7 };
const product = { productId: "product1", storeIdentifier: "fitcrate.monthly", duration: "P1M" };
const pack = { packageId: "pack1", packageLookupKey: "monthly", displayName: "Monthly plan", products: [product], tokens: 100000, dietGenerations: 3, period: "monthly", tokenExpiry: "subscription_end" };
let premium = { offeringId: "offering1", offeringLookupKey: "premium", packs: [pack], freeRepsHistoryDays: 30, freeDietGenerations: 1, freeDietPeriod: "monthly" };
let credits = { offeringId: "offering2", offeringLookupKey: "topup", packs: [{ packageId: "pack2", packageLookupKey: "tokens", displayName: "Starter tokens", tokens: 10000, products: [{productId: "product2", storeIdentifier:"fitcrate.tokens"}] }] };
const offerings = [{ id: "offering1", lookupKey: "premium", displayName: "Premium offering", isCurrent: true, packages: [{id:"pack1", lookupKey: "monthly", displayName: "Monthly plan", products:[product]}] }, { id: "offering2", lookupKey: "topup", displayName: "Top-up offering", isCurrent: false, packages: [{id:"pack2", lookupKey:"tokens", displayName:"Starter tokens", products:credits.packs[0].products }] }];
let settings = { ...entity("settings"), freeChatsLimit: 5, aiPrompts: [{promptCategory:"quote_of_the_day",prompt:"Existing quote prompt",provider:"openai",model:"gpt-4o-mini"}], calorieConfig: { secondsPerSet: 35, categoryMets: {strength:6, cardio:8}, goalAdjustments: {lose_weight:-0.15}, restMetFraction:0 } };
const tinyImage = "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='160'%20height='160'%3E%3Crect%20width='160'%20height='160'%20fill='%23e2e8f0'/%3E%3C/svg%3E";
const originalSteps = [{id:"b0e33faf-59d6-45da-a5ce-c0bbf69ce344",order:0,text:"Stand tall and brace your core.",image:tinyImage}];
let exercise = { ...entity("exercise1"), name: "Barbell Back Squat", category: "strength", equipment: "barbell", primaryMuscles: ["quads","glutes"], secondaryMuscles: ["core"], instructions: "Train your quads and glutes.", instructionSteps: originalSteps, thumbnail: tinyImage, images: [tinyImage], isCustom:false, createdBy:null, logFields:{reps:"required",weightKg:"required",sets:"required",durationSec:"hidden",distanceM:"hidden"} };
let ticket = { ...entity("ticket1"), userId:user.id, userDisplayName:user.profile.displayName, userEmail:user.email, subject:"Demo support request", message:"Please help with a workout.", status:"open", attachments:[], timeline:[], adminNote:"Existing review note" };
const campaign = { ...entity("campaign1"), title:"Demo announcement", body:"New training plans.", targetType:"all", targetPlatform:"all", status:"sent", scheduledAt:timestamp, sentAt:timestamp, recipientCount:2, createdByEmail:admin.email, counts:{pending:0,sent:0,delivered:2,failed:0} };
const page = (items) => ({ items, meta:{page:1,limit:20,total:items.length,totalPages:1,hasNextPage:false,hasPreviousPage:false} });
const mutations = [];
const server = createServer(async (req,res) => {
  const url = new URL(req.url, "http://localhost");
  const route = url.pathname.replace(/^\/api\/v1/, "");
  const method = req.method;
  let result;
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : undefined;
  if (route === "/auth/login") result = {user:admin,tokens:{accessToken:"ui-smoke-token",refreshToken:"fake"}};
  else if(req.headers.authorization !== "Bearer ui-smoke-token") {res.writeHead(401,{"content-type":"application/json"});res.end(JSON.stringify({message:"Unauthorized"}));return;}
  else if (route === "/users/me") result=admin;
  else if (route === "/users") result=page([user]);
  else if (route === "/subscriptions/admin/config") { if(method==="PUT"){await new Promise(resolve=>setTimeout(resolve,900));premium=body;mutations.push({route,body});} result=premium; }
  else if (route === "/chat-credits/admin/config") { if(method==="PUT"){credits=body;mutations.push({route,body});} result=credits; }
  else if (route === "/chat-credits/admin/revenuecat-offerings") result=offerings;
  else if (route === "/chat-credits/admin/purchases") result=page([]);
  else if (route === "/settings") { if(method==="PATCH"){settings={...settings,...body};mutations.push({route,body});} result=settings; }
  else if(route === "/exercises") { if(method==="POST"){exercise={...exercise,...body};mutations.push({route,body});result=exercise;}else result=page([exercise]); }
  else if(route === "/exercises/exercise1" && method==="PATCH"){exercise={...exercise,...body};mutations.push({route,body});result=exercise;}
  else if(route === "/tickets/admin") result=page([ticket]);
  else if(route === "/tickets/admin/ticket1" && method==="PATCH"){ticket={...ticket,...body};mutations.push({route,body});result=ticket;}
  else if(route === "/notifications") result=page([campaign]);
  else {res.writeHead(404,{"content-type":"application/json"});res.end(JSON.stringify({message:"Unmocked route "+route}));return;}
  res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify(result));
});
await new Promise((resolve) => server.listen(0,"127.0.0.1",resolve));
const apiPort=server.address().port;
const port=process.env.ADMIN_SMOKE_PORT || "3101";
const origin=`http://127.0.0.1:${port}`;
const app=spawn("pnpm",["exec","next",process.env.ADMIN_SMOKE_PRODUCTION === "1" ? "start" : "dev","-p",port,"-H","127.0.0.1"],{cwd:fileURLToPath(new URL("..",import.meta.url)),env:{...process.env,API_BASE_URL:`http://127.0.0.1:${apiPort}/api/v1`,NEXT_TELEMETRY_DISABLED:"1"},stdio:"inherit"});
let browser;
try {
  for(let tries=0;tries<100;tries++){try{const r=await fetch(origin+"/login");if(r.ok)break;}catch{} if(tries===99)throw Error("Next server did not start");await new Promise(r=>setTimeout(r,500));}
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
  const context=await browser.newContext({viewport:{width:1366,height:768}});
  const tab=await context.newPage();
  const errors=[];
  tab.on("pageerror",e=>errors.push(e.message));
  await tab.goto(origin+"/login");
  await tab.getByLabel("Email",{exact:true}).fill(admin.email);
  await tab.getByLabel("Password",{exact:true}).fill("mock-password");
  await tab.getByRole("button",{name:"Sign in"}).click();
  await tab.waitForURL("**/users");
  const userEdit=tab.getByRole("button",{name:"Edit User"});
  assert.equal((await userEdit.innerText()).trim(),"","table actions must be icon-only");
  assert.equal(await userEdit.getAttribute("data-variant"),"outline");
  await userEdit.hover();
  await tab.getByRole("tooltip").filter({hasText:"Edit User"}).waitFor();
  await userEdit.click();
  await tab.getByRole("dialog",{name:"Edit user"}).waitFor();
  await tab.keyboard.press("Escape");
  await tab.getByRole("dialog").waitFor({state:"hidden"});
  async function go(path){await tab.goto(origin+path);await tab.locator("#admin-main").waitFor();}
  async function openEditor(label) {
    const trigger=tab.getByRole("button",{name:label,exact:true});
    await trigger.click();
    const dialog=tab.getByRole("dialog",{name:label,exact:true});
    await dialog.waitFor();
    assert.equal(await dialog.getAttribute("aria-modal"),"true",label+" must open a modal");
    assert.equal(await dialog.getAttribute("data-slot"),"dialog-content",label+" must use shadcn Dialog");
    assert.equal(await tab.locator("#admin-main input:not(dialog input), #admin-main textarea:not(dialog textarea)").count(),0);
    return {dialog,trigger};
  }
  async function assertCalorieAlignment() {
    const table=tab.getByRole("table",{name:"Calorie calculation settings",exact:true});
    await table.waitFor();
    const layout=await table.evaluate(table => {
      const mid=e=>{const r=e.getBoundingClientRect();return (r.top+r.bottom)/2;};
      const rows=Array.from(table.querySelectorAll("tbody tr")).filter(row=>row.querySelectorAll("td").length===3);
      return {
        groups:table.tBodies.length,
        scroll:table.parentElement.scrollWidth,
        width:table.parentElement.clientWidth,
        rows:rows.map(row=>{
          const cells=Array.from(row.cells);
          const elements=[cells[1].querySelector("span"),cells[2].querySelector('[data-slot="badge"]'),cells[3].querySelector("button")];
          return {label:cells[0].textContent,columns:cells.map(cell=>{const r=cell.getBoundingClientRect();return [r.left,r.right];}),offsets:elements.map(el=>Math.abs(mid(row)-mid(el)))};
        }),
      };
    });
    assert.equal(layout.groups,4);
    assert.equal(layout.rows.length,21);
    assert.ok(layout.scroll<=layout.width+1,"Calorie settings table must fit its container");
    for(const row of layout.rows) {
      assert.deepEqual(row.columns,layout.rows[0].columns,"All calorie groups must share the same columns: "+row.label);
      assert.ok(row.offsets.every(offset=>offset<=1.5),"Value, status and pencil must be vertically aligned: "+JSON.stringify(row));
    }
  }
  await go("/premium");
  assert.equal(await tab.getByText("What each subscription grants.",{exact:false}).count(),0);
  assert.equal(await tab.getByText("Saved RevenueCat configuration and the benefits",{exact:false}).count(),0);
  assert.equal(await tab.locator("#admin-main input").count(),0,"saved premium must be read-only");
  const canceledPremium=await openEditor("Edit benefits");
  await canceledPremium.dialog.getByLabel("Monthly plan tokens in thousands").fill("999");
  // The underlying saved summary stays mounted while the modal is open.
  assert.equal(await tab.locator("#admin-main :not(dialog *)").filter({hasText:/^100,000$/}).count()>0,true);
  await tab.keyboard.press("Escape");
  await canceledPremium.dialog.waitFor({state:"hidden"});
  assert.equal(await canceledPremium.trigger.evaluate(e=>e===document.activeElement),true);
  assert.equal(premium.packs[0].tokens,100000);
  const premiumEditor=await openEditor("Edit benefits");
  assert.equal(await premiumEditor.dialog.getByLabel("Monthly plan tokens in thousands").inputValue(),"100");
  await premiumEditor.dialog.getByLabel("Monthly plan tokens in thousands").fill("120");
  await premiumEditor.dialog.getByRole("button",{name:"Save benefits"}).click();
  await premiumEditor.dialog.getByRole("button",{name:"Saving…",exact:true}).waitFor();
  assert.equal(await premiumEditor.dialog.getByRole("button",{name:"Close dialog"}).isDisabled(),true);
  await tab.keyboard.press("Escape");
  assert.equal(await premiumEditor.dialog.isVisible(),true,"Escape cannot dismiss an in-flight save");
  await premiumEditor.dialog.waitFor({state:"hidden"});
  await tab.getByText("120,000",{exact:true}).waitFor();
  assert.equal(premium.packs[0].tokens,120000);
  assert.equal(premium.packs[0].products[0].storeIdentifier,product.storeIdentifier);
  assert.equal(await tab.locator("#admin-main input").count(),0);
  await go("/chat-credits");
  assert.equal(await tab.getByText("Token packs users can buy in chat",{exact:false}).count(),0);
  assert.equal(await tab.locator("#admin-main input").count(),0);
  const canceledCredits=await openEditor("Edit token packs");
  await canceledCredits.dialog.getByLabel("Starter tokens credits").fill("15000");
  await canceledCredits.dialog.getByRole("button",{name:"Cancel",exact:true}).click();
  await canceledCredits.dialog.waitFor({state:"hidden"});
  assert.equal(credits.packs[0].tokens,10000);
  const creditsEditor=await openEditor("Edit token packs");
  await creditsEditor.dialog.getByLabel("Starter tokens credits").fill("12000");
  await creditsEditor.dialog.getByRole("button",{name:"Save token packs"}).click();
  await creditsEditor.dialog.waitFor({state:"hidden"});
  await tab.getByText("12,000",{exact:true}).waitFor();
  assert.equal(credits.packs[0].tokens,12000);
  await go("/settings");
  await assertCalorieAlignment();
  assert.equal(await tab.locator("#admin-main input").count(),0);
  assert.equal(await tab.getByRole("button",{name:"Edit settings",exact:true}).count(),0);
  const settingsStart=mutations.length;
  const free=await openEditor("Edit Free AI chats per user");
  assert.equal(await free.dialog.locator('input[type="number"]').count(),1);
  await free.dialog.getByLabel("Free AI chats per user").fill("7");
  await free.dialog.getByRole("button",{name:"Save changes"}).click();
  await free.dialog.waitFor({state:"hidden"});
  assert.equal(settings.freeChatsLimit,7);
  assert.deepEqual(mutations.at(-1).body,{freeChatsLimit:7});
  assert.equal(settings.calorieConfig.secondsPerSet,35);

  const chatTrigger=tab.getByRole("button",{name:"Edit User chat",exact:true});
  assert.equal((await chatTrigger.innerText()).trim(),"","Settings actions must be icon-only");
  await chatTrigger.hover();
  await tab.getByRole("tooltip").filter({hasText:"Edit User chat"}).waitFor();
  const cancelled=await openEditor("Edit User chat");
  await cancelled.dialog.getByLabel("Prompt",{exact:true}).fill("Unsaved isolated prompt");
  await tab.keyboard.press("Escape");
  await cancelled.dialog.waitFor({state:"hidden"});
  assert.equal(mutations.length,settingsStart+1);
  const chat=await openEditor("Edit User chat");
  assert.equal(await chat.dialog.getByLabel("Prompt",{exact:true}).inputValue(),"");
  await chat.dialog.getByRole("button",{name:/Model provider:/}).click();
  await tab.getByRole("button",{name:"OpenAI",exact:true}).click();
  await chat.dialog.getByRole("button",{name:/^Model:/}).click();
  await tab.getByRole("button",{name:"Custom model ID…",exact:true}).click();
  await chat.dialog.getByLabel("Custom model ID",{exact:true}).fill("test-custom-model");
  await chat.dialog.getByLabel("Prompt",{exact:true}).fill("User chat prompt in isolated test.");
  // Simulate another category edited since the page was loaded.
  settings.aiPrompts.push({promptCategory:"diet_plan",prompt:"Concurrent diet prompt"});
  await chat.dialog.getByRole("button",{name:"Save changes"}).click();
  await chat.dialog.waitFor({state:"hidden"});
  assert.deepEqual(Object.keys(mutations.at(-1).body),["aiPrompts"]);
  assert.equal(settings.aiPrompts.find(p=>p.promptCategory==="quote_of_the_day").prompt,"Existing quote prompt");
  assert.equal(settings.aiPrompts.find(p=>p.promptCategory==="diet_plan").prompt,"Concurrent diet prompt");
  assert.deepEqual(settings.aiPrompts.find(p=>p.promptCategory==="user_chat"),{promptCategory:"user_chat",prompt:"User chat prompt in isolated test.",provider:"openai",model:"test-custom-model"});
  await tab.getByText("test-custom-model",{exact:true}).waitFor();

  const numeric=await openEditor("Edit Seconds per set");
  assert.equal(await numeric.dialog.locator('input[type="number"]').count(),1);
  await numeric.dialog.getByLabel("Seconds per set").fill("42");
  await numeric.dialog.getByRole("button",{name:"Save changes"}).click();
  await numeric.dialog.waitFor({state:"hidden"});
  assert.deepEqual(Object.keys(mutations.at(-1).body),["calorieConfig"]);
  assert.equal(settings.calorieConfig.secondsPerSet,42);
  assert.equal(settings.calorieConfig.restMetFraction,0);
  assert.equal(settings.calorieConfig.categoryMets.cardio,8);
  const met=await openEditor("Edit Strength");
  await met.dialog.getByLabel("Strength",{exact:true}).fill("");
  await met.dialog.getByRole("button",{name:"Save changes"}).click();
  await met.dialog.waitFor({state:"hidden"});
  assert.deepEqual(settings.calorieConfig.categoryMets,{cardio:8});
  assert.equal(settings.calorieConfig.secondsPerSet,42);
  assert.equal(settings.freeChatsLimit,7);
  assert.equal(settings.aiPrompts.find(p=>p.promptCategory==="user_chat").model,"test-custom-model");
  assert.equal(mutations.length,settingsStart+4);
  await go("/exercises");
  await tab.getByRole("button",{name:"View",exact:true}).click();
  const preview=tab.getByRole("dialog",{name:exercise.name});
  await preview.waitFor();
  assert.equal(await preview.locator("input, textarea").count(),0);
  await preview.getByRole("button",{name:"Edit exercise"}).click();
  const editor=tab.getByRole("dialog",{name:"Edit exercise"});
  await editor.waitFor();
  const primary=editor.getByRole("button",{name:"Primary muscles *",exact:true});
  const secondary=editor.getByRole("button",{name:"Secondary muscles",exact:true});
  assert.equal(await primary.getAttribute("aria-expanded"),"false");
  assert.equal(await secondary.getAttribute("aria-expanded"),"false");
  assert.equal(await tab.getByRole("checkbox",{name:"Quads",exact:true}).isVisible(),false);
  await primary.click();
  const primarySearch=tab.getByRole("searchbox",{name:"Search primary muscles"});
  await primarySearch.fill("quad");
  const quads=tab.getByRole("checkbox",{name:"Quads",exact:true});
  assert.equal(await quads.isChecked(),true);
  assert.equal(await tab.getByRole("checkbox",{name:"Glutes",exact:true}).isVisible(),false);
  await quads.uncheck();
  await primarySearch.fill("glut");
  await tab.getByRole("checkbox",{name:"Glutes",exact:true}).uncheck();
  await tab.getByRole("button",{name:"Done",exact:true}).click();
  // Only primary muscles are required. No mutation can happen with an empty selection.
  await editor.getByRole("button",{name:"Save Changes"}).click();
  await editor.getByRole("alert").filter({hasText:"Pick at least one primary muscle"}).waitFor();
  assert.equal(mutations.filter(m=>m.route==="/exercises/exercise1").length,0);
  await primary.click();
  await primarySearch.fill("quad");
  await quads.check();
  await primarySearch.fill("ham");
  await tab.getByRole("checkbox",{name:"Hamstrings",exact:true}).check();
  await tab.keyboard.press("Escape");
  assert.equal(await primary.getAttribute("aria-expanded"),"false");
  assert.equal(await editor.isVisible(),true,"Escape closes dropdown, not exercise editor");
  await secondary.click();
  const secondarySearch=tab.getByRole("searchbox",{name:"Search secondary muscles"});
  await secondarySearch.fill("core");
  assert.equal(await tab.getByRole("checkbox",{name:"Core",exact:true}).isChecked(),true);
  await secondarySearch.fill("calves");
  await tab.getByRole("checkbox",{name:"Calves",exact:true}).check();
  await tab.getByRole("button",{name:"Done",exact:true}).click();
  await editor.getByLabel("Description",{exact:true}).fill("Updated description in isolated test.");
  assert.equal(await editor.getByLabel("Step 1 instruction").isVisible(),false);
  await editor.getByRole("button",{name:"Save Changes"}).click();
  await editor.waitFor({state:"hidden"});
  await tab.getByRole("button",{name:"View",exact:true}).waitFor();
  await tab.getByText("Updated description in isolated test.",{exact:false}).waitFor();
  assert.deepEqual(exercise.instructionSteps,originalSteps);
  assert.deepEqual(exercise.images,[tinyImage]);
  assert.equal(exercise.thumbnail,tinyImage);
  assert.deepEqual(exercise.primaryMuscles,["quads","hamstrings"]);
  assert.deepEqual(exercise.secondaryMuscles,["core","calves"]);
  await tab.getByRole("button",{name:"Create Exercise"}).click();
  const createEditor=tab.getByRole("dialog",{name:"Create exercise"});
  await createEditor.waitFor();
  await createEditor.getByRole("button",{name:"Secondary muscles",exact:true}).click();
  const emptySecondary=tab.getByRole("group",{name:"Secondary muscles options"});
  assert.equal(await emptySecondary.getByRole("checkbox",{checked:true}).count(),0);
  await tab.getByRole("button",{name:"Done",exact:true}).click();
  await createEditor.getByRole("button",{name:"Cancel",exact:true}).click();
  await createEditor.waitFor({state:"hidden"});
  await go("/tickets");
  assert.equal(await tab.getByText("Review user-submitted help requests",{exact:false}).count(),0);
  assert.equal(await tab.locator("#admin-main textarea").count(),0);
  const ticketTable=tab.getByRole("table");
  await ticketTable.getByRole("row",{name:/Demo support request/}).waitFor();
  assert.equal(await tab.getByText("Please help with a workout.",{exact:true}).count(),0,"ticket messages belong in the View modal");
  const ticketView=ticketTable.getByRole("button",{name:"View",exact:true});
  assert.equal((await ticketView.innerText()).trim(),"");
  await ticketView.focus();
  await tab.getByRole("tooltip").filter({hasText:"View"}).waitFor();
  await ticketView.click();
  const ticketDetails=tab.getByRole("dialog",{name:"Ticket details"});
  await ticketDetails.getByText("Please help with a workout.",{exact:true}).waitFor();
  await ticketDetails.getByText("Existing review note",{exact:true}).waitFor();
  assert.equal(await ticketDetails.locator("input,textarea,select").count(),0);
  await tab.keyboard.press("Escape");
  await ticketDetails.waitFor({state:"hidden"});
  const reviewEditor=await openEditor("Edit review");
  await reviewEditor.dialog.getByLabel("Ticket status").selectOption("in_review");
  await reviewEditor.dialog.getByLabel("Admin note").fill("Updated in isolated test");
  await reviewEditor.dialog.getByRole("button",{name:"Save review"}).click();
  await reviewEditor.dialog.waitFor({state:"hidden"});
  await ticketTable.getByText("In review",{exact:true}).waitFor();
  assert.equal(ticket.status,"in_review");
  assert.equal(ticket.adminNote,"Updated in isolated test");
  await ticketTable.getByRole("button",{name:"View",exact:true}).click();
  await ticketDetails.getByText("Updated in isolated test",{exact:true}).waitFor();
  await ticketDetails.getByRole("button",{name:"Close dialog"}).click();
  await ticketDetails.waitFor({state:"hidden"});
  await go("/notifications");
  await tab.getByRole("button",{name:"New notification"}).click();
  await tab.getByRole("dialog",{name:"New notification"}).waitFor();
  await tab.keyboard.press("Escape");
  await tab.getByRole("dialog").waitFor({state:"hidden"});
  assert.equal(mutations.length,8);
  await tab.setViewportSize({width:390,height:844});
  for (const route of ["/users","/premium","/chat-credits","/settings","/exercises","/tickets","/notifications"]) {
    await go(route);
    if(route==="/settings") await assertCalorieAlignment();
    const view=await tab.locator("#admin-main").evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth,overflow:e.scrollWidth > e.clientWidth+1 ? Array.from(e.querySelectorAll("*")).filter(x=>x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1 && !x.closest(".admin-table")).slice(0,6).map(x=>({tag:x.tagName,classes:x.className,text:x.textContent?.slice(0,60)})) : []}));
    assert.ok(view.scroll<=view.width+1,`Horizontal page overflow on ${route}: ${JSON.stringify(view)}`);
  }
  await go("/exercises");
  await tab.getByRole("button",{name:"View",exact:true}).click();
  await tab.getByRole("dialog",{name:exercise.name}).getByRole("button",{name:"Edit exercise"}).click();
  const mobileEditor=tab.getByRole("dialog",{name:"Edit exercise"});
  await mobileEditor.getByRole("button",{name:"Primary muscles *",exact:true}).click();
  await tab.getByRole("searchbox",{name:"Search primary muscles"}).fill("ham");
  assert.equal(await tab.getByRole("checkbox",{name:"Hamstrings",exact:true}).isChecked(),true);
  await tab.getByRole("button",{name:"Done",exact:true}).click();
  await mobileEditor.getByRole("button",{name:"Cancel",exact:true}).click();
  await mobileEditor.waitFor({state:"hidden"});
  for (const [route,label] of [["/premium","Edit benefits"],["/chat-credits","Edit token packs"],["/settings","Edit Free AI chats per user"],["/settings","Edit User chat"],["/settings","Edit Seconds per set"],["/tickets","Edit review"]]) {
    await go(route);
    const {dialog,trigger}=await openEditor(label);
    const bounds=await dialog.evaluate(e=>({x:e.getBoundingClientRect().x,right:e.getBoundingClientRect().right,width:e.clientWidth,scroll:e.scrollWidth,height:e.getBoundingClientRect().height,vw:innerWidth,vh:innerHeight}));
    assert.ok(bounds.x>=0 && bounds.right<=bounds.vw && bounds.height<=bounds.vh && bounds.scroll<=bounds.width+1, "Mobile modal overflow: "+label+" "+JSON.stringify(bounds));
    await dialog.getByRole("button",{name:"Close dialog",exact:true}).click();
    await dialog.waitFor({state:"hidden"});
    assert.equal(await trigger.evaluate(e=>e===document.activeElement),true);
  }
  if (process.env.SMOKE_SCREENSHOT_DIR) {
    const out=process.env.SMOKE_SCREENSHOT_DIR;
    await tab.setViewportSize({width:1366,height:768});
    await go("/premium");await tab.screenshot({caret:"initial",path:out+"/premium.png"});
    const {dialog}=await openEditor("Edit benefits");await tab.screenshot({caret:"initial",path:out+"/premium-modal.png"});await tab.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});
    await go("/tickets");await tab.screenshot({caret:"initial",path:out+"/tickets-table.png"});
    await go("/exercises");await tab.screenshot({caret:"initial",path:out+"/exercises.png"});
    await tab.getByRole("button",{name:"View",exact:true}).click();await tab.screenshot({caret:"initial",path:out+"/exercise-details.png"});
    await tab.keyboard.press("Escape");
    await go("/settings");await tab.getByRole("table",{name:"Calorie calculation settings"}).screenshot({path:out+"/calorie-desktop.png"});
    await tab.setViewportSize({width:390,height:844});await go("/settings");await tab.getByRole("table",{name:"Calorie calculation settings"}).screenshot({path:out+"/calorie-mobile.png"});
  }
  assert.deepEqual(errors,[],"browser runtime errors");
  console.log("PASS: shadcn controls, icon-only tooltips, read-only defaults, edit/cancel/save, exact exercise preservation, dialogs and mobile layouts across seven routes (mock API).");
} finally {
  await browser?.close();
  app.kill("SIGTERM");server.close();
}
