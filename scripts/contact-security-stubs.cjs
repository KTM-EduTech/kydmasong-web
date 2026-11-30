/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS preload for the test runner */
const M=require('module'); const orig=M._load;
globalThis.__calls={insert:0,email:0}; globalThis.__google=null;
const mocks={
 'server-only':{},
 'next/headers':{headers:async()=>({get:(k)=>k==='x-forwarded-for'?'203.0.113.'+(globalThis.__ip=(globalThis.__ip||0)+1):null})},
 '@/lib/supabase/clients':{isSupabaseConfigured:true, anonClient:()=>({from:()=>({insert:async()=>{globalThis.__calls.insert++;return {error:null}}})})},
 '@/lib/data':{getSettings:async()=>({enquiry_types:['Other','EdTech tools']})},
 '@/lib/email/contact-notification':{sendContactNotification:async()=>{globalThis.__calls.email++;return true}},
};
M._load=function(req,...a){ if(req in mocks) return mocks[req]; return orig.call(this,req,...a); };
globalThis.fetch=async(url)=>{ if(String(url).includes('recaptcha/api/siteverify')){ const g=globalThis.__google; if(g==='network') throw Object.assign(new Error('x'),{name:'TimeoutError'}); return {ok:g.status?g.status===200:true,status:g.status||200,json:async()=>g.body}; } throw new Error('unexpected fetch '+url); };
