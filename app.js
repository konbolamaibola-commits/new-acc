import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const configured = !!SUPABASE_URL && !!SUPABASE_PUBLISHABLE_KEY &&
  !SUPABASE_URL.includes("YOUR_PROJECT_REF") &&
  !SUPABASE_PUBLISHABLE_KEY.includes("YOUR_SUPABASE_PUBLISHABLE_KEY");
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : null;
let currentUser = null, authMode = "signin", toastTimer;

function toast(message) {
  const el = $("#toast"); if (!el) return;
  el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}
function message(el, text, error = false) {
  if (!el) return; el.textContent = text; el.classList.toggle("error", error);
}
function openDialog(el) { if (el && !el.open) el.showModal(); }
function closeDialog(el) { if (el?.open) el.close(); }
function requireSupabase() { if (!configured) toast("Supabase is not configured. Check config.js."); return configured; }
function escapeHtml(v) { return String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function setAuthMode(mode) {
  authMode = mode; const signup = mode === "signup";
  $("#auth-title").innerHTML = signup ? "Create your <em>account.</em>" : "Welcome <em>back.</em>";
  $("#auth-description").textContent = signup ? "Create an account to keep your projects together." : "Sign in to manage your projects.";
  $("#auth-submit").textContent = signup ? "Create account ↗" : "Sign in ↗";
  $("#name-label").hidden = !signup; $("#auth-name").required = signup;
  $("#auth-password").autocomplete = signup ? "new-password" : "current-password";
  $$("[data-auth-mode]").forEach(b => b.classList.toggle("selected", b.dataset.authMode === mode));
  message($("#auth-message"), "");
}
function openAuth(mode = "signin") { setAuthMode(mode); openDialog($("#auth-dialog")); }
function updateAuthUI() {
  const b = $("#auth-open"); if (!b) return;
  b.textContent = currentUser ? (currentUser.user_metadata?.full_name || currentUser.email || "Account").split(" ")[0] : "Sign in";
}
async function refreshSession() {
  if (!configured) return updateAuthUI();
  const {data,error} = await supabase.auth.getSession();
  if (error) console.error(error);
  currentUser = data?.session?.user ?? null; updateAuthUI();
}
$("#google-signin")?.addEventListener("click", async e => {
  if (!requireSupabase()) return;
  const b = e.currentTarget; b.disabled = true;
  message($("#auth-message"), "Opening Google sign-in…");
  try {
    const {error} = await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin}});
    if (error) throw error;
  } catch (err) { message($("#auth-message"), err.message || "Google sign-in failed.", true); b.disabled = false; }
});
$("#auth-form")?.addEventListener("submit", async e => {
  e.preventDefault(); if (!requireSupabase()) return;
  const b = $("#auth-submit"); b.disabled = true;
  message($("#auth-message"), authMode === "signup" ? "Creating account…" : "Signing in…");
  try {
    let result;
    if (authMode === "signup") {
      result = await supabase.auth.signUp({email:$("#auth-email").value.trim(),password:$("#auth-password").value,options:{data:{full_name:$("#auth-name").value.trim()}}});
      if (!result.error && !result.data.session) { message($("#auth-message"),"Account created. Check your email to confirm, then sign in."); return; }
    } else result = await supabase.auth.signInWithPassword({email:$("#auth-email").value.trim(),password:$("#auth-password").value});
    if (result.error) throw result.error;
    currentUser = result.data.user; updateAuthUI(); closeDialog($("#auth-dialog")); toast("You're signed in.");
  } catch (err) { message($("#auth-message"),err.message || "Authentication failed.",true); }
  finally { b.disabled = false; }
});
$$("[data-auth-mode]").forEach(b => b.addEventListener("click",() => setAuthMode(b.dataset.authMode)));

async function loadProjects() {
  const list = $("#project-list"); if (!list) return;
  if (!currentUser) { list.innerHTML = '<p class="empty-projects">Sign in to view your project requests.</p>'; return; }
  list.innerHTML = '<p class="loading-row">Loading your projects…</p>';
  const {data,error} = await supabase.from("project_requests").select("id,project_name,service_type,status,created_at,budget,timeline").order("created_at",{ascending:false});
  if (error) { list.innerHTML = `<p class="empty-projects">${escapeHtml(error.message)}</p>`; return; }
  if (!data?.length) { list.innerHTML = '<p class="empty-projects">No requests yet. Start with your first project.</p>'; return; }
  list.innerHTML = data.map(p => `<article class="project-row"><div><h3>${escapeHtml(p.project_name)}</h3><p>${escapeHtml(p.service_type)} · ${new Date(p.created_at).toLocaleDateString()}</p><small>${escapeHtml(p.budget)} · ${escapeHtml(p.timeline)}</small></div><b class="project-status">${escapeHtml(p.status || "received").replaceAll("_"," ").toUpperCase()}</b></article>`).join("");
}
function openRequest(service = "") {
  if (service && $("#request-service")) $("#request-service").value = service;
  message($("#project-message"),""); openDialog($("#request-dialog"));
}
$("#project-form")?.addEventListener("submit", async e => {
  e.preventDefault(); if (!requireSupabase()) return;
  const form = e.currentTarget, fd = new FormData(form), submit = form.querySelector('[type="submit"]');
  const details = String(fd.get("details") || "").trim();
  const payload = {
    user_id: currentUser?.id ?? null,
    project_name: String(fd.get("project_name") || "").trim(),
    service_type: String(fd.get("service_type") || ""),
    budget: String(fd.get("budget") || "Not sure yet"),
    timeline: String(fd.get("timeline") || "Flexible"),
    details: details.slice(0,3000)
  };
  if (payload.project_name.length < 2 || !payload.service_type || details.length < 5) {
    message($("#project-message"),"Add a project name, choose a service, and describe the project in at least 5 characters.",true); return;
  }
  submit.disabled = true; message($("#project-message"),"Sending your enquiry…");
  try {
    // Guest requests are submitted through the server-side Palindroid agent.
    // Signed-in requests are inserted directly so they appear in the customer's workspace.
    let error = null;
    if (currentUser) {
      ({error} = await supabase.from("project_requests").insert(payload));
    } else {
      const {data, error: invokeError} = await supabase.functions.invoke("palindroid-agent", {
        body:{action:"submit_project_request", ...payload, contact_email:String(fd.get("contact_email") || "")}
      });
      error = invokeError || (data?.error ? new Error(data.error) : null);
    }
    if (error) throw error;
    form.reset(); message($("#project-message"),"Your enquiry has been sent. We'll be in touch.");
    toast("Enquiry sent successfully.");
    setTimeout(() => closeDialog($("#request-dialog")),1100);
  } catch (err) { message($("#project-message"),err.message || "Could not send the enquiry.",true); }
  finally { submit.disabled = false; }
});
$("#signout-button")?.addEventListener("click",async () => {
  if (!requireSupabase()) return; const {error} = await supabase.auth.signOut();
  if (error) return toast(error.message);
  currentUser = null; updateAuthUI(); closeDialog($("#dashboard-dialog")); toast("Signed out.");
});

const moreButton = $("#more-button"), moreMenu = $("#more-menu");
function closeMore() { if (moreMenu) moreMenu.hidden = true; moreButton?.setAttribute("aria-expanded","false"); }
moreButton?.addEventListener("click",e => { e.stopPropagation(); const open = moreMenu.hidden; moreMenu.hidden = !open; moreButton.setAttribute("aria-expanded",String(open)); });
document.addEventListener("click",e => { if (moreMenu && !moreMenu.contains(e.target) && !moreButton?.contains(e.target)) closeMore(); });
document.addEventListener("keydown",e => { if (e.key === "Escape") closeMore(); });
function openNamed(name) {
  closeMore();
  if (name === "dashboard") {
    if (!currentUser) return openAuth("signin");
    $("#dashboard-email").textContent = currentUser.email || "Signed in"; loadProjects(); openDialog($("#dashboard-dialog"));
  } else if (name === "ai") openDialog($("#ai-dialog"));
}
$$("[data-open]").forEach(b => b.addEventListener("click",() => openNamed(b.dataset.open)));
$("#auth-open")?.addEventListener("click",() => currentUser ? openNamed("dashboard") : openAuth("signin"));
["#request-open","#hero-request","#contact-request"].forEach(s => $(s)?.addEventListener("click",() => openRequest()));
$("#dashboard-new-request")?.addEventListener("click",() => {closeDialog($("#dashboard-dialog"));openRequest();});
$$(".service-request").forEach(b => b.addEventListener("click",() => openRequest(b.dataset.service)));
$$(".plan-request").forEach(b => b.addEventListener("click",() => {openRequest("Custom project");$("#project-form textarea").value = `I'm interested in the ${b.dataset.plan} project approach. Please help me understand the scope and quote.`;}));

const mobileButton = $("#mobile-menu"), nav = $(".primary-nav");
mobileButton?.addEventListener("click",() => {
  const open = mobileButton.getAttribute("aria-expanded") !== "true";
  mobileButton.setAttribute("aria-expanded",String(open)); nav.classList.toggle("nav-open",open);
});
nav?.querySelectorAll("a").forEach(a => a.addEventListener("click",() => {nav.classList.remove("nav-open");mobileButton?.setAttribute("aria-expanded","false");}));

let activeFilter = "all";
function filterServices() {
  const term = ($("#service-search")?.value || "").trim().toLowerCase(); let visible = 0;
  $$(".service-card").forEach(card => {
    const show = (activeFilter === "all" || card.dataset.category === activeFilter) &&
      (!term || `${card.dataset.search || ""} ${card.innerText}`.toLowerCase().includes(term));
    card.hidden = !show; if (show) visible++;
  });
  $("#empty-services").hidden = visible > 0;
}
$("#service-search")?.addEventListener("input",filterServices);
$$(".filter-chip").forEach(b => b.addEventListener("click",() => {
  activeFilter = b.dataset.filter || "all";
  $$(".filter-chip").forEach(x => x.classList.toggle("active",x === b)); filterServices();
}));
document.addEventListener("keydown",e => {
  if (e.key === "/" && !["INPUT","TEXTAREA"].includes(document.activeElement?.tagName)) { e.preventDefault(); $("#service-search")?.focus(); }
});
$("#focus-search")?.addEventListener("click",() => $("#service-search")?.focus());

function addChat(text,role) {
  const box = $("#chat-window"), el = document.createElement("div");
  el.className = `chat-bubble ${role === "user" ? "user-bubble" : "assistant-bubble"}`; el.textContent = text; box.append(el); box.scrollTop = box.scrollHeight;
}
$("#chat-form")?.addEventListener("submit",async e => {
  e.preventDefault(); if (!requireSupabase()) return;
  const form = e.currentTarget, input = $("#chat-input"), send = form.querySelector("button"), prompt = input.value.trim();
  if (!prompt) return; addChat(prompt,"user"); input.value = ""; send.disabled = true; message($("#chat-message"),"Palindroid Assist is thinking…");
  try {
    const {data,error} = await supabase.functions.invoke("ai-assistant",{body:{message:prompt}});
    if (error) throw error; if (!data?.reply) throw new Error("AI returned no reply.");
    addChat(data.reply,"assistant"); message($("#chat-message"),"");
  } catch (err) { message($("#chat-message"),err.message || "AI request failed.",true); }
  finally { send.disabled = false; }
});
if (configured) {
  supabase.auth.onAuthStateChange((_event,session) => { currentUser = session?.user ?? null; updateAuthUI(); });
  refreshSession();
} else updateAuthUI();
$("#year").textContent = new Date().getFullYear();
filterServices();
