import { chromium } from '../../.cache/browser/node_modules/playwright-core/index.mjs';
import chrome from '../../.cache/browser/node_modules/@sparticuz/chromium/build/index.js';
import assert from 'node:assert/strict';
const base=`http://127.0.0.1:${process.env.TEST_PORT || '4186'}`;
const id='33333333-3333-4333-8333-333333333333';const uid='11111111-1111-4111-8111-111111111111';
const jwt=[Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'})).toString('base64url'),'signature'].join('.');
const browser=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath(),headless:true});
for(const width of [390,1280]){
 const context=await browser.newContext({viewport:{width,height:900}});const page=await context.newPage();
 let consent=false,listed=true,active=true,existing=null,saveFailure=false,submitFailure=false,delaySave=false,saves=[],rewardFailure=false;
 let releaseSave;let saveStarted;
 const project={id,title:'A neighbourhood archive',description:'Help us document local stories.',question:'What do you remember about this place?'};
 await page.route('**/auth/v1/**',async route=>{let path=new URL(route.request().url()).pathname;if(path.endsWith('/token'))return route.fulfill({json:{access_token:jwt,token_type:'bearer',expires_in:3600,refresh_token:'fake-refresh-token',user:{id:uid,email:'tester@example.test',aud:'authenticated',role:'authenticated'}}});return route.fulfill({json:{}});});
 await page.route('**/rest/v1/**',async route=>{const path=new URL(route.request().url()).pathname;
  if(path.endsWith('/rpc/hi_public_survey_catalog'))return route.fulfill({json:listed?[{...project,amount:500,currency:'NGN',reward_type:'cash'}]:[]});
  if(path.endsWith('/rpc/hi_has_current_consent'))return route.fulfill({json:consent});
  if(path.endsWith('/rpc/hi_get_active_survey'))return route.fulfill({json:active?[project]:[]});
  if(path.endsWith('/hi_submissions'))return route.fulfill({json:existing});
  if(path.endsWith('/rpc/hi_save_survey_response')){const body=route.request().postDataJSON();saves.push(body);if(body.p_submit&&submitFailure)return route.fulfill({status:500,json:{message:'offline'}});if(!body.p_submit&&saveFailure)return route.fulfill({status:500,json:{message:'offline'}});if(!body.p_submit&&delaySave){delaySave=false;await new Promise(resolve=>{releaseSave=resolve;saveStarted?.();});}existing={answer:body.p_answer,status:body.p_submit?'submitted':'draft'};return route.fulfill({json:'44444444-4444-4444-8444-444444444444'});}
  if(path.endsWith('/rpc/hi_my_submissions'))return route.fulfill({json:existing?[{survey_id:id,survey_title:project.title,survey_status:active?'active':'closed',response_status:existing.status,updated_at:'2026-01-01T00:00:00Z',submitted_at:existing.status==='submitted'?'2026-01-01T00:00:00Z':null}]:[]});
  if(path.endsWith('/rpc/hi_my_rewards'))return rewardFailure?route.fulfill({status:500,json:{message:'offline'}}):route.fulfill({json:[]});
  return route.fulfill({json:[]});
 });
 const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),`horizontal overflow at ${width}`);
 await page.goto(`${base}/participate/${id}`);await page.getByRole('heading',{name:project.title}).waitFor();await page.getByRole('link',{name:'Sign in to start'}).waitFor();assert.equal(await page.getByRole('button',{name:'Start project'}).count(),0);await noOverflow();
 await page.getByRole('link',{name:'Sign in to start'}).click();await page.getByLabel('Email address').fill('tester@example.test');await page.getByLabel('Password').fill('synthetic-password');await page.getByRole('button',{name:'Sign in',exact:false}).first().click();await page.waitForURL(`**/participate/${id}`);await page.getByRole('link',{name:'Review consent'}).waitFor();assert.equal(await page.getByRole('button',{name:'Start project'}).count(),0);
 consent=true;listed=false;active=false;await page.reload();await page.getByRole('heading',{name:'Project unavailable'}).waitFor();assert.equal(await page.getByRole('button',{name:'Start project'}).count(),0);
 active=true;await page.reload();await page.getByRole('button',{name:'Start project'}).click();await page.getByRole('heading',{name:project.question}).waitFor();await noOverflow();
 // A failed save is explicit, and retry preserves the answer.
 saveFailure=true;await page.getByLabel('Your response').fill('First draft');await page.getByRole('alert').waitFor();assert.match(await page.getByRole('alert').innerText(),/could not be saved/);saveFailure=false;await page.getByRole('button',{name:'Retry save'}).click();await page.getByText('Saved to your account',{exact:true}).waitFor();assert.equal(existing.answer,'First draft');
 // Edit again while the first save is in flight; the newest value must be persisted last.
 delaySave=true;const started=new Promise(resolve=>{saveStarted=resolve});await page.getByLabel('Your response').fill('Older version');await started;await page.getByLabel('Your response').fill('Latest version');assert.equal(await page.getByRole('button',{name:'Review response'}).isDisabled(),true);const latestSaved=page.waitForResponse(r=>r.url().includes('/rpc/hi_save_survey_response')&&r.request().postDataJSON()?.p_answer==='Latest version');releaseSave();await latestSaved;await page.getByText('Saved to your account',{exact:true}).waitFor();assert.equal(existing.answer,'Latest version');
 // Unsaved navigation is cancellable.
 await page.getByLabel('Your response').fill('Final version');page.once('dialog',d=>d.dismiss());await page.getByRole('link',{name:'Fieldwork Africa home'}).click();assert.match(page.url(),/participate/);await page.getByText('Saved to your account',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Review response'}).click();await page.getByRole('heading',{name:'Review your contribution.'}).waitFor();await noOverflow();submitFailure=true;await page.getByRole('button',{name:'Submit contribution'}).click();await page.getByRole('alert').waitFor();assert.match(await page.getByRole('alert').innerText(),/Check My projects/);submitFailure=false;await page.getByRole('button',{name:'Submit contribution'}).click();await page.getByRole('heading',{name:'Thank you for taking part.'}).waitFor();assert.equal(existing.status,'submitted');
 // Submitted response remains visible even if the project has closed.
 active=false;await page.reload();await page.getByRole('heading',{name:'Thank you for taking part.'}).waitFor();
 rewardFailure=true;await page.goto(`${base}/my-projects`);await page.getByText('Rewards could not be loaded.',{exact:false}).waitFor();await page.getByRole('button',{name:'Submitted',exact:true}).click();await page.getByText(project.title,{exact:true}).first().waitFor();await noOverflow();
 console.log(`PASS ${width}px participant consent, unavailable project, save failure/race, navigation, submission retry, dashboard`);await context.close();
}
await browser.close();
