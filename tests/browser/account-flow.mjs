import { chromium } from '../../.cache/browser/node_modules/playwright-core/index.mjs';
import chrome from '../../.cache/browser/node_modules/@sparticuz/chromium/build/index.js';
import assert from 'node:assert/strict';
const base=`http://127.0.0.1:${process.env.TEST_PORT || '4184'}`;
const browser=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath(),headless:true});
const jwt = [Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:'11111111-1111-4111-8111-111111111111',exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'})).toString('base64url'),'signature'].join('.');
for (const width of [1280,390]) {
 const context=await browser.newContext({viewport:{width,height:900}});const page=await context.newPage();
 let allowAdmin=true;let loginCalls=0;let logoutCalls=0;let denyLogin=true;let denyLogout=true;let surveyStatus='active';let pauseCalls=0;
 await page.route('**/auth/v1/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path.endsWith('/token')){loginCalls++;if(denyLogin)return route.fulfill({status:400,json:{error:'invalid_grant',error_description:'Invalid login credentials'}});return route.fulfill({status:200,json:{access_token:jwt,token_type:'bearer',expires_in:3600,refresh_token:'fake-refresh-token',user:{id:'11111111-1111-4111-8111-111111111111',email:'tester@example.test',aud:'authenticated',role:'authenticated'}}});}
  if(path.endsWith('/logout')) {logoutCalls++;if(denyLogout)return route.fulfill({status:500,json:{message:'Service unavailable'}});return route.fulfill({status:204,body:''});}
  return route.fulfill({status:200,json:{}});
 });
 await page.route('**/rest/v1/**',async route=>{
  const url=route.request().url();
  if(url.includes('/rpc/hi_is_platform_admin'))return route.fulfill({status:200,json:allowAdmin});
  if(url.includes('/rpc/hi_platform_overview'))return route.fulfill({status:200,json:[{organizations:1,surveys:1,active_surveys:surveyStatus==='active'?1:0,submitted_responses:0}]});
  if(url.includes('/rpc/hi_platform_surveys'))return route.fulfill({status:200,json:[{id:'33333333-3333-4333-8333-333333333333',organization_name:'Synthetic organization',title:'Example survey',status:surveyStatus,created_at:'2026-01-01T00:00:00Z'}]});
  if(url.includes('/rpc/hi_platform_pause_survey')){pauseCalls++;surveyStatus='paused';return route.fulfill({status:204,body:''});}
  if(url.includes('/hi_platform_control_audit')){const before=Number(new URL(url).searchParams.get('id')?.replace('lt.','')||13);const rows=Array.from({length:12},(_,i)=>12-i).filter(id=>id<before).slice(0,11).map(id=>({id,actor_id:'11111111-1111-4111-8111-111111111111',action:'pause_survey',survey_id:'33333333-3333-4333-8333-333333333333',reason:`Synthetic reason ${id}`,occurred_at:'2026-01-01T00:00:00Z'}));return route.fulfill({status:200,json:rows});}
  if(url.includes('/hi_profiles'))return route.fulfill({status:200,json:[]});
  return route.fulfill({status:200,json:[]});
 });
 await page.goto(`${base}/account`);
 await page.getByRole('heading',{name:'Welcome back'}).waitFor();
 assert.equal(await page.locator('input[type=password]').getAttribute('minlength'),null,'existing passwords must not be restricted');
 await page.getByRole('button',{name:'Create an account'}).click();
 await page.getByRole('heading',{name:'Create your account'}).waitFor();
 assert.equal(await page.locator('input[type=password]').getAttribute('minlength'),'6');
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await page.getByRole('button',{name:'Forgot password?'}).click();
 await page.getByRole('heading',{name:'Reset your password'}).waitFor();
 await page.getByRole('button',{name:'Back to sign in'}).click();
 await page.goto(`${base}/admin`);
 await page.getByRole('heading',{name:'Administrator sign in'}).waitFor();
 await page.getByRole('link',{name:'Sign in',exact:true}).click();
 await page.getByLabel('Email address').fill('tester@example.test');await page.getByLabel('Password').fill('synthetic-password');
 await page.getByRole('button',{name:'Sign in',exact:false}).first().click();
 await page.getByRole('alert').waitFor(); assert.match(await page.getByRole('alert').innerText(),/Invalid login credentials/i); denyLogin=false; await page.getByLabel('Password').fill('synthetic-password');await page.getByRole('button',{name:'Sign in',exact:false}).first().click();
 await page.waitForURL('**/admin'); await page.getByRole('heading',{name:'Surveys & responses'}).waitFor();assert.equal(loginCalls,2);
 await page.getByText('Example survey',{exact:true}).waitFor();
 await page.getByLabel('Search loaded surveys').fill('does not match');await page.getByText('No loaded surveys match these filters.',{exact:false}).waitFor();
 await page.getByLabel('Search loaded surveys').fill('Example');await page.getByText('Example survey',{exact:true}).waitFor();
 await page.getByLabel('Filter loaded surveys by status').selectOption('draft');await page.getByText('No loaded surveys match these filters.',{exact:false}).waitFor();
 await page.getByLabel('Filter loaded surveys by status').selectOption('all');
 await page.getByRole('button',{name:'Load older actions'}).click();await page.getByText('Synthetic reason 1',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Load older actions'}).count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1),'admin layout should not overflow horizontally');
 await page.getByRole('button',{name:'Pause survey'}).click();
 await page.getByLabel('Reason (recorded in the platform audit)').fill('Synthetic safety test');page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Confirm pause'}).click();await page.getByText('Survey paused. This action was recorded in the platform audit.').waitFor();assert.equal(pauseCalls,1);assert.equal(await page.getByRole('button',{name:'Pause survey'}).count(),0);
 await page.goto(`${base}/account`); await page.getByRole('button',{name:'Sign out',exact:true}).waitFor();
 await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('alert').waitFor();assert.match(await page.getByRole('alert').innerText(),/Signed out on this device, but/);assert.equal(logoutCalls,1);denyLogout=false;await page.goto(`${base}/admin`);await page.getByRole('link',{name:'Sign in',exact:true}).click();await page.getByLabel('Email address').fill('tester@example.test');await page.getByLabel('Password').fill('synthetic-password');await page.getByRole('button',{name:'Sign in',exact:false}).first().click();await page.waitForURL('**/admin');await page.goto(`${base}/account`);await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL(`${base}/`);assert.equal(logoutCalls,2);
 await page.goto(`${base}/admin`);await page.getByRole('heading',{name:'Administrator sign in'}).waitFor();
 // A signed-in non-admin must not see controls.
 allowAdmin=false;await page.getByRole('link',{name:'Sign in',exact:true}).click();await page.getByLabel('Email address').fill('tester@example.test');await page.getByLabel('Password').fill('synthetic-password');await page.getByRole('button',{name:'Sign in',exact:false}).first().click();await page.waitForURL('**/admin');await page.getByRole('heading',{name:'Access restricted'}).waitFor();assert.equal(await page.getByRole('link',{name:'Manage documents'}).count(),0);
 console.log(`PASS ${width}px signup/recovery, mocked login, admin allow/deny, sign-out`);await context.close();
}
await browser.close();
