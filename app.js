import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const configured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY &&
  !SUPABASE_URL.includes("YOUR_PROJECT_REF") &&
  !SUPABASE_PUBLISHABLE_KEY.includes("YOUR_SUPABASE_PUBLISHABLE_KEY"));
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : null;
let currentUser = null;
let authMode = "signin";
let toastTimer;

function toast(message) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
}
function setMessage(el, message, isError = false) {
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("error", isError);
}
function openDialog(selector) {
  const dialog = typeof selector === "string" ? $(selector) : selector;
  if (dialog && !dialog.open) dialog.showModal();
}
function closeDialog(selector) {
  const dialog = typeof selector === "string" ? $(selector) : selector;
  if (dialog?.open) dialog.close();
}
function requireSupabase() {
  if (!configured) toast("Supabase is not configured. Check config.js.");
  return configured;
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[char]);
}

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === "signup";
  $("#auth-title").innerHTML = signup ? "Create your <em>account.</em>" : "Welcome <em>back.</em>";
  $("#auth-description").textContent = signup
    ? "Create an account to keep your projects together."
    : "Sign in to manage your projects.";
  $("#auth-submit").textContent = signup ? "Create account ↗" : "Sign in ↗";
  $("#name-label").hidden = !signup;
  $("#auth-name").hidden = !signup;
  $("#auth-name").required = signup;
  $("#auth-password").autocomplete = signup ? "new-password" : "current-password";
  $$('[data-auth-mode]').forEach((button) => button.classList.toggle("selected", button.dataset.authMode === mode));
  setMessage($("#auth-message"), "");
}
function openAuth(mode = "signin") {
  setAuthMode(mode);
  openDialog("#auth-dialog");
}
function updateAuthUI() {
  const button = $("#auth-open");
  if (!button) return;
  button.textContent = currentUser
    ? (currentUser.user_metadata?.full_name || currentUser.email || "Account").split(" ")[0]
    : "Sign in";
  $("#menu-signout").hidden = !currentUser;
}
async function refreshSession() {
  if (!configured) return updateAuthUI();
  const { data, error } = await supabase.auth.getSession();
  if (error) console.error("Session restore failed:", error.message);
  currentUser = data?.session?.user ?? null;
  updateAuthUI();
}

$("#google-signin")?.addEventListener("click", async (event) => {
  if (!requireSupabase()) return;
  const button = event.currentTarget;
  button.disabled = true;
  setMessage($("#auth-message"), "Opening Google sign-in…");
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: new URL("/", location.href).toString() }
    });
    if (error) throw error;
  } catch (error) {
    setMessage($("#auth-message"), error.message || "Google sign-in failed.", true);
    button.disabled = false;
  }
});

$("#auth-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requireSupabase()) return;
  const button = $("#auth-submit");
  button.disabled = true;
  setMessage($("#auth-message"), authMode === "signup" ? "Creating account…" : "Signing in…");
  try {
    let result;
    if (authMode === "signup") {
      result = await supabase.auth.signUp({
        email: $("#auth-email").value.trim(),
        password: $("#auth-password").value,
        options: { data: { full_name: $("#auth-name").value.trim() } }
      });
      if (result.error) throw result.error;
      if (!result.data.session) {
        setMessage($("#auth-message"), "Account created. Check your email to confirm, then sign in.");
        return;
      }
    } else {
      result = await supabase.auth.signInWithPassword({
        email: $("#auth-email").value.trim(),
        password: $("#auth-password").value
      });
      if (result.error) throw result.error;
    }
    currentUser = result.data.user;
    updateAuthUI();
    closeDialog("#auth-dialog");
    toast("You're signed in.");
  } catch (error) {
    setMessage($("#auth-message"), error.message || "Authentication failed.", true);
  } finally {
    button.disabled = false;
  }
});
$$('[data-auth-mode]').forEach((button) => button.addEventListener("click", () => setAuthMode(button.dataset.authMode)));

async function loadProjects() {
  const list = $("#project-list");
  if (!list) return;
  if (!currentUser) {
    list.innerHTML = '<p class="empty-projects">Sign in to view projects linked to your account.</p>';
    return;
  }
  list.innerHTML = '<p class="loading-row">Loading your projects…</p>';
  const { data, error } = await supabase.from("project_requests")
    .select("id,project_name,service_type,status,created_at,budget,timeline")
    .order("created_at", { ascending: false });
  if (error) {
    list.innerHTML = `<p class="empty-projects">${escapeHtml(error.message)}</p>`;
    return;
  }
  if (!data?.length) {
    list.innerHTML = '<p class="empty-projects">No requests yet. Start with your first project.</p>';
    return;
  }
  list.innerHTML = data.map((project) => `
    <article class="project-row">
      <div><h3>${escapeHtml(project.project_name)}</h3>
      <p>${escapeHtml(project.service_type)} · ${new Date(project.created_at).toLocaleDateString()}</p>
      <small>${escapeHtml(project.budget || "Not sure yet")} · ${escapeHtml(project.timeline || "Flexible")}</small></div>
      <b class="project-status">${escapeHtml(project.status || "received").replaceAll("_", " ").toUpperCase()}</b>
    </article>`).join("");
}

function openRequest(service = "") {
  if (service && $("#request-service")) $("#request-service").value = service;
  setMessage($("#project-message"), "");
  openDialog("#request-dialog");
}

$("#project-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requireSupabase()) return;
  const form = event.currentTarget;
  const formData = new FormData(form);
  const submit = form.querySelector('[type="submit"]');
  const contactName = String(formData.get("contact_name") || "").trim();
  const contactEmail = String(formData.get("contact_email") || "").trim();
  const rawDetails = String(formData.get("details") || "").trim();
  const details = `Contact: ${contactName}
Email: ${contactEmail}

${rawDetails}`.slice(0, 3000);
  const payload = {
    project_name: String(formData.get("project_name") || "").trim(),
    service_type: String(formData.get("service_type") || ""),
    budget: String(formData.get("budget") || "Not sure yet"),
    timeline: String(formData.get("timeline") || "Flexible"),
    details
  };
  if (payload.project_name.length < 3 || !payload.service_type || rawDetails.length < 5 || !contactEmail) {
    setMessage($("#project-message"), "Add your name, email, project name, service and a short description.", true);
    return;
  }
  submit.disabled = true;
  setMessage($("#project-message"), "Sending your enquiry…");
  try {
    if (currentUser) {
      const { error } = await supabase.from("project_requests").insert({ ...payload, user_id: currentUser.id });
      if (error) throw error;
    } else {
      const { data, error } = await supabase.functions.invoke("palindroid-agent", {
        body: { mode: "execute", action: "submit_project_request", payload }
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "The enquiry could not be submitted.");
    }
    form.reset();
    setMessage($("#project-message"), "Your enquiry has been sent. Thank you — we’ll be in touch.");
    toast("Enquiry sent successfully.");
    setTimeout(() => closeDialog("#request-dialog"), 1400);
  } catch (error) {
    console.error("Project enquiry failed:", error);
    setMessage($("#project-message"), error.message || "Could not send the enquiry. Please try again.", true);
  } finally {
    submit.disabled = false;
  }
});

$("#signout-button")?.addEventListener("click", async () => {
  if (!requireSupabase()) return;
  const { error } = await supabase.auth.signOut();
  if (error) return toast(error.message);
  currentUser = null;
  updateAuthUI();
  closeDialog("#dashboard-dialog");
  toast("Signed out.");
});
$("#menu-signout")?.addEventListener("click", async () => {
  closeMore();
  if (!currentUser) return openAuth("signin");
  if (!requireSupabase()) return;
  const { error } = await supabase.auth.signOut();
  if (error) return toast(error.message);
  currentUser = null;
  updateAuthUI();
  toast("Signed out.");
});

const moreButton = $("#more-button");
const moreMenu = $("#more-menu");
function closeMore() {
  if (moreMenu) moreMenu.hidden = true;
  moreButton?.setAttribute("aria-expanded", "false");
}
moreButton?.addEventListener("click", (event) => {
  event.stopPropagation();
  const open = moreMenu.hidden;
  moreMenu.hidden = !open;
  moreButton.setAttribute("aria-expanded", String(open));
});
$("#more-close")?.addEventListener("click", closeMore);
document.addEventListener("click", (event) => {
  if (moreMenu && !moreMenu.contains(event.target) && !moreButton?.contains(event.target)) closeMore();
});
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMore(); });

function openNamed(name) {
  closeMore();
  if (name === "dashboard") {
    if (!currentUser) return openAuth("signin");
    $("#dashboard-email").textContent = currentUser.email || "Signed in";
    loadProjects();
    openDialog("#dashboard-dialog");
  } else if (name === "ai") openDialog("#ai-dialog");
}
$$('[data-open]').forEach((button) => button.addEventListener("click", () => openNamed(button.dataset.open)));
$("#auth-open")?.addEventListener("click", () => currentUser ? openNamed("dashboard") : openAuth("signin"));
["#request-open", "#hero-request", "#contact-request"].forEach((selector) => $(selector)?.addEventListener("click", () => openRequest()));
$("#dashboard-new-request")?.addEventListener("click", () => {
  closeDialog("#dashboard-dialog");
  openRequest();
});
$$(".service-request").forEach((button) => button.addEventListener("click", () => openRequest(button.dataset.service)));
$$(".plan-request").forEach((button) => button.addEventListener("click", () => {
  openRequest("Custom project");
  $("#request-details").value = `I'm interested in the ${button.dataset.plan} project approach. Please help me confirm the scope and quote.`;
}));

const mobileButton = $("#mobile-menu");
const nav = $("#main-nav");
mobileButton?.addEventListener("click", () => {
  const isOpen = mobileButton.getAttribute("aria-expanded") !== "true";
  mobileButton.setAttribute("aria-expanded", String(isOpen));
  mobileButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  nav?.classList.toggle("open", isOpen);
});
nav?.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
  nav.classList.remove("open");
  mobileButton?.setAttribute("aria-expanded", "false");
}));

let activeFilter = "all";
function filterServices() {
  const term = ($("#service-search")?.value || "").trim().toLowerCase();
  let visible = 0;
  $$(".service-card").forEach((card) => {
    const show = (activeFilter === "all" || card.dataset.category === activeFilter) &&
      (!term || `${card.dataset.search || ""} ${card.innerText}`.toLowerCase().includes(term));
    card.hidden = !show;
    if (show) visible += 1;
  });
  $("#empty-services").hidden = visible > 0;
}
$("#service-search")?.addEventListener("input", filterServices);
$$(".filter-chip").forEach((button) => button.addEventListener("click", () => {
  activeFilter = button.dataset.filter || "all";
  $$(".filter-chip").forEach((chip) => chip.classList.toggle("active", chip === button));
  filterServices();
}));
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
    event.preventDefault();
    $("#service-search")?.focus();
  }
});

if (configured) {
  supabase.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user ?? null;
    updateAuthUI();
  });
  refreshSession();
} else updateAuthUI();
$("#year").textContent = new Date().getFullYear();
filterServices();
