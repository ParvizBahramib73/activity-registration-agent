import {test,expect} from '@playwright/test';
const base='http://127.0.0.1:8787';
test('desktop discovery and registration',async({page})=>{
 await page.goto(base+'/sports.html');
 const frame=page.frameLocator('iframe[title="Activity discovery assistant"]');
 await frame.getByRole('button',{name:'Open activity assistant'}).click();
 await frame.getByRole('button',{name:'Soccer for my 8-year-old'}).click();
 await expect(frame.getByText('Soccer Beginners',{exact:true})).toBeVisible();
 await frame.getByRole('button',{name:'Register (demo)',exact:true}).first().click();
 await frame.getByRole('button',{name:'Continue as demo parent'}).click();
 await frame.getByRole('button',{name:'Demo child (11)',exact:true}).click();
 await expect(frame.getByText('Unable to continue')).toBeVisible();
 await frame.getByRole('button',{name:'Choose participant'}).click();
 await frame.getByRole('button',{name:'Demo child (8)',exact:true}).click();
 await expect(frame.getByText('Review demo registration')).toBeVisible();
 await frame.getByRole('button',{name:'Confirm simulation'}).click();
 await expect(frame.getByText('Demo registration confirmed')).toBeVisible();
 await expect(frame.getByText(/No charge. No seat reserved/)).toBeVisible();
});
test('mobile academy, refinement and reset',async({page})=>{
 await page.setViewportSize({width:375,height:667});
 await page.goto(base+'/academy.html');
 const frame=page.frameLocator('iframe[title="Activity discovery assistant"]');
 await frame.getByRole('button',{name:'Open activity assistant'}).click();
 await frame.getByRole('button',{name:'Robotics for my 8-year-old'}).click();
 await expect(frame.getByText('Junior Robotics Lab',{exact:true})).toBeVisible();
 await frame.getByRole('button',{name:'Saturday',exact:true}).click();
 await expect(frame.getByText('Junior Robotics Lab',{exact:true})).toHaveCount(2);
 await frame.getByRole('button',{name:'New conversation'}).click();
 await expect(frame.getByText('Junior Robotics Lab',{exact:true})).toHaveCount(0);
 await frame.getByRole('button',{name:'Close assistant'}).click();
 await expect(frame.getByRole('button',{name:'Open activity assistant'})).toBeVisible();
});

test('V2.1 mobile geometry, preferences and opt-in developer trace',async({page})=>{
 await page.setViewportSize({width:375,height:667});
 await page.goto(base+'/sports.html');
 const host=page.locator('iframe[title="Activity discovery assistant"]');
 const frame=page.frameLocator('iframe[title="Activity discovery assistant"]');
 await frame.getByRole('button',{name:'Open activity assistant'}).click();
 await expect(host).toHaveCSS('width','359px');
 await expect(frame.locator('#developer')).toBeHidden();
 await frame.getByRole('button',{name:'Soccer for my 8-year-old'}).click();
 await expect(frame.locator('#preferences')).toContainText('Age 8');
 await expect(frame.locator('#preferences')).toContainText('soccer');
 await frame.getByRole('button',{name:'New conversation'}).click();
 await expect(frame.locator('#preferences')).toBeHidden();
 await page.goto(base+'/sports.html?debug=1');
 await frame.getByRole('button',{name:'Open activity assistant'}).click();
 await expect(frame.locator('#developer')).toBeVisible();
});

test('public widget never exposes private controls or sends bearer header',async({page})=>{
 await page.goto(base+'/sports.html');
 const frame=page.frameLocator('iframe[title="Activity discovery assistant"]');
 await frame.getByRole('button',{name:'Open activity assistant'}).click();
 await expect(frame.locator('#private-controls')).toBeHidden();
 const pending=page.waitForRequest(r=>r.url().endsWith('/api/demo/brightkids/chat'));
 await frame.getByRole('button',{name:'Soccer for my 8-year-old'}).click();
 expect((await pending).headers().authorization).toBeUndefined();
 await expect(frame.getByText('Why it matches')).toBeVisible();
});

test('configuration studio customizes the actual widget and emits safe embed code',async({page})=>{
 await page.goto(base+'/studio.html');
 await page.getByLabel('Assistant name').fill('Adventure Guide');
 await page.getByLabel('Brand color').selectOption('#2563eb');
 await page.getByLabel('Welcome message').fill('Welcome to our fictional club!');
 await page.getByRole('button',{name:'Apply preview'}).click();
 const frame=page.frameLocator('#preview-frame');
 await frame.getByRole('button',{name:'Open activity assistant'}).click();
 await expect(frame.locator('header strong')).toHaveText('Adventure Guide');
 await expect(frame.getByText('Welcome to our fictional club!',{exact:true})).toBeVisible();
 await expect(frame.locator('header')).toHaveCSS('background-color','rgb(37, 99, 235)');
 await expect(frame.locator('#private-controls')).toBeHidden();
 await expect(page.getByLabel('Installation code')).toHaveValue(/data-name="Adventure Guide"/);
 await frame.getByRole('button',{name:'Soccer for my 8-year-old'}).click();
 await expect(frame.getByText('Soccer Beginners',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Reset defaults'}).click();
 await expect(page.getByLabel('Assistant name')).toHaveValue('Activity assistant');
});

test('executive demo landing provides mobile navigation and explicit simulation disclosure',async({page})=>{
 await page.setViewportSize({width:375,height:667});
 await page.goto(base+'/');
 await expect(page.getByRole('heading',{name:'Find their next adventure.'})).toBeVisible();
 await expect(page.getByText('Fictional data. Public demo uses Mock mode.',{exact:false})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
 await page.getByRole('link',{name:'Open sports club'}).click();
 await expect(page).toHaveURL(/sports\.html/);
 await page.goto(base+'/');
 await page.getByRole('link',{name:'Open Widget Studio'}).click();
 await expect(page.getByRole('heading',{name:'Widget settings'})).toBeVisible();
});

test('V3.1 mobile age correction cancels old registration and undo restores preferences',async({page})=>{
 await page.setViewportSize({width:375,height:667});
 await page.goto(base+'/sports.html');
 const frame=page.frameLocator('iframe[title="Activity discovery assistant"]');
 await frame.getByRole('button',{name:'Open activity assistant'}).click();
 await frame.getByRole('textbox',{name:'Your message'}).fill('Soccer for my 8-year-old on Saturday under $150');
 await frame.getByRole('button',{name:'Send',exact:true}).click();
 await expect(frame.getByText('Soccer Beginners',{exact:true})).toBeVisible();
 await frame.getByRole('button',{name:'Register (demo)',exact:true}).click();
 await expect(frame.getByText('Demo sign-in',{exact:true})).toBeVisible();
 await frame.getByRole('button',{name:'Edit age',exact:true}).click();
 await frame.getByLabel('Change age',{exact:true}).selectOption('11');
 await frame.locator('#preferences').getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(frame.locator('#preferences')).toContainText('Age 8');
 await expect(frame.getByText('Demo sign-in',{exact:true})).toBeVisible();
 await frame.getByRole('button',{name:'Edit age',exact:true}).click();
 await frame.getByLabel('Change age',{exact:true}).selectOption('11');
 const req=page.waitForRequest(r=>r.url().endsWith('/api/demo/brightkids/preferences'));
 await frame.getByRole('button',{name:'Update',exact:true}).click();
 const edit=await req;
 expect(edit.headers().authorization).toBeUndefined();
 expect(edit.postDataJSON()).toEqual({context:{age:11,activity:'soccer',day:'Saturday',maxPriceMinor:15000}});
 await expect(frame.locator('#preferences')).toContainText('Age 11');
 await expect(frame.locator('#preferences')).toContainText('Saturday');
 await expect(frame.locator('#preferences')).toContainText('150');
 await expect(frame.getByText('Demo sign-in',{exact:true})).toHaveCount(0);
 await expect(frame.getByRole('button',{name:'Previous match',exact:true}).first()).toBeDisabled();
 await frame.getByRole('button',{name:'Undo last change',exact:true}).click();
 await expect(frame.locator('#preferences')).toContainText('Age 8');
 await expect(frame.getByRole('button',{name:'Register (demo)',exact:true})).toBeEnabled();
 await expect(frame.getByRole('button',{name:'Undo last change',exact:true})).toHaveCount(0);
});

test('V3.1 natural age correction, optional filter removal and reset',async({page})=>{
 await page.goto(base+'/sports.html');
 const frame=page.frameLocator('iframe[title="Activity discovery assistant"]');
 await frame.getByRole('button',{name:'Open activity assistant'}).click();
 const send=async message=>{
  await frame.getByRole('textbox',{name:'Your message'}).fill(message);
  await frame.getByRole('button',{name:'Send',exact:true}).click();
 };
 await send('Soccer for my 8-year-old on Saturday under $150');
 await expect(frame.getByText('Soccer Beginners',{exact:true})).toBeVisible();
 await send("Sorry, he's actually 11.");
 await expect(frame.getByText(/age updated from 8 to 11/)).toBeVisible();
 await expect(frame.locator('#preferences')).toContainText('Age 11');
 await frame.getByRole('button',{name:'Edit day',exact:true}).click();
 await frame.getByLabel('Change day',{exact:true}).selectOption('');
 await frame.getByRole('button',{name:'Update',exact:true}).click();
 await expect(frame.locator('#preferences')).toContainText('Any day');
 await expect(frame.locator('#preferences')).toContainText('Age 11');
 await expect(frame.getByText('Soccer Skills',{exact:true})).toBeVisible();
 await frame.getByRole('button',{name:'New conversation'}).click();
 await expect(frame.locator('#preferences')).toBeHidden();
 await expect(frame.getByText('Soccer Skills',{exact:true})).toHaveCount(0);
});
