import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";
const $=s=>document.querySelector(s);
const configured=Boolean(SUPABASE_URL&&SUPABASE_PUBLISHABLE_KEY);
const supabase=configured?createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY):null;
const screen=$("#transition-screen");
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function dismissIntro(){await wait(120);screen?.classList.add("orange");await wait(760);screen?.classList.add("hide");}
dismissIntro();
const note=(message)=>$("#auth-note").textContent=message;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function statusLabel(s){return String(s||"received").replaceAll("_"," ").replaceAll("-"," ");}
function renderOrders(rows){
  $("#order-count").textContent=rows.length;
  $("#active-count").textContent=rows.filter(x=>!["completed"].includes(String(x.status).toLowerCase())).length;
  $("#completed-count").textContent=rows.filter(x=>String(x.status).toLowerCase()==="completed").length;
  const host=$("#orders-list");
  if(!rows.length){host.innerHTML='<div class="loading-row">No projects yet. Your submitted enquiries will appear here.</div>';return;}
  host.innerHTML=rows.map(x=>`<article class="order-card"><div><div class="order-meta">ORDER · ${esc(String(x.id).slice(0,8).toUpperCase())} · ${x.created_at?new Date(x.created_at).toLocaleDateString():""}</div><h3>${esc(x.project_name||"Website project")}</h3><div class="order-meta">${esc(x.service_type||"Custom project")} · ${esc(x.timeline||"Flexible")}</div></div><span class="status">${esc(statusLabel(x.status))}</span><div class="order-detail">${esc(x.details||"Your project details are on file.")}<br>Budget: ${esc(x.budget||"Not specified")}</div></article>`).join("");
}
async function showUser(user){$("#auth-panel").hidden=true;$("#workspace-content").hidden=false;$("#signout").hidden=false;$("#customer-email").textContent=user.email||"Signed in";$("#customer-name").textContent=user.user_metadata?.full_name?`, ${user.user_metadata.full_name.split(" ")[0]}.`:".";
  const {data,error}=await supabase.from("project_requests").select("id,project_name,service_type,status,created_at,budget,timeline,details").eq("user_id",user.id).order("created_at",{ascending:false});
  if(error){$("#orders-list").innerHTML=`<div class="loading-row">Could not load your orders: ${esc(error.message)}</div>`;return;}renderOrders(data||[]);
}
async function boot(){if(!configured){note("Supabase configuration is missing. Check config.js.");return;}const {data}=await supabase.auth.getSession();if(data.session?.user)await showUser(data.session.user);supabase.auth.onAuthStateChange((_event,session)=>{if(session?.user)showUser(session.user);else{$("#workspace-content").hidden=true;$("#auth-panel").hidden=false;$("#signout").hidden=true;}})}
$("#login-form").addEventListener("submit",async e=>{e.preventDefault();const b=$("#login-submit");b.disabled=true;b.textContent="Signing in…";note("");try{const {data,error}=await supabase.auth.signInWithPassword({email:$("#email").value.trim(),password:$("#password").value});if(error)throw error;if(data.user)await showUser(data.user);}catch(err){note(err.message||"Sign in failed.");}finally{b.disabled=false;b.textContent="Open my workspace ↗";}});
$("#google-login").addEventListener("click",async()=>{if(!supabase)return;const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:new URL("workspace.html",location.href).toString()}});if(error)note(error.message);});
$("#signout").addEventListener("click",async()=>{await supabase.auth.signOut();});
const object=$("#welcome-object");const shift=()=>object.classList.toggle("shift");object.addEventListener("click",shift);object.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();shift();}});
boot();
