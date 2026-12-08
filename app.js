// Palindroid front-end. The page works independently of the database CDN;
// Supabase is loaded only when an account/enquiry feature actually needs it.
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const KEY_PLACEHOLDER = "PASTE_YOUR_SUPABASE_PUBLISHABLE_KEY_HERE";
const configured = Boolean(
  SUPABASE_URL && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(SUPABASE_URL) &&
  SUPABASE_PUBLISHABLE_KEY && !SUPABASE_PUBLISHABLE_KEY.includes("PASTE_") &&
  !SUPABASE_PUBLISHABLE_KEY.includes("YOUR_")
);
let supabase = null;
let supabasePromise = null;
let currentUser = null;
let authMode = "signin";
let toastTimer = null;
let drawerWasOpen = false;

const authDialog = $("#auth-dialog");
const requestDialog = $("#request-dialog");
const dashboardDialog = $("#dashboard-dialog");
const aiDialog = $("#ai-dialog");
const moreButton = $("#more-button");
const sideDrawer = $("#side-drawer");
const drawerBackdrop = $("#drawer-backdrop");

function toast(message, isError = false) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.classList.toggle("error", isError);
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3800);
}
function setMessage(el, message, isError = false) {
  if (!el) return;
  el.textContent = message || "";
  el.classList.toggle("error", Boolean(isError));
}
function openDialog(dialog) {
  if (!dialog) return;
  if (!dialog.open) dialog.showModal();
}
function closeDialog(dialog) {
  if (dialog?.open) dialog.close();
}
function configMessage() {
  return "Supabase is not connected yet. Open config.js and paste your project's publishable key. The menu and website preview still work.";
}
async function getSupabase() {
  if (!configured) throw new Error(configMessage());
  if (supabase) return supabase;
  if (!supabasePromise) {
    supabasePromise = import("https://esm.sh/@supabase/supabase-js@2")
      .then(({ createClient }) => {
        if (typeof createClient !== "function") throw new Error("Supabase client library did not load correctly.");
        supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
        return supabase;
      })
      .catch(error => {
        supabasePromise = null;
        throw new Error(`Could not load the Supabase connection. Check your internet connection and retry. ${error.message || ""}`.trim());
      });
  }
  return supabasePromise;
}
function openAuth(mode = "signin") {
  setAuthMode(mode);
  openDialog(authDialog);
}
function setAuthMode(mode) {
  authMode = mode === "signup" ? "signup" : "signin";
  const signup = authMode === "signup";
  $("#auth-title").innerHTML = signup ? "Create your <em>account.</em>" : "Welcome <em>back.</em>";
  $("#auth-description").textContent = signup
    ? "Create an account to keep your account-linked enquiries together. You can still enquire as a guest."
    : "Sign in to manage your account-linked enquiries. No account is needed to send an enquiry.";
  $("#auth-submit").innerHTML = signup ? "Create account <span>↗</span>" : "Sign in <span>↗</span>";
  $("#name-label").hidden = !signup;
  $("#auth-name").required = signup;
  $("#auth-password").autocomplete = signup ? "new-password" : "current-password";
  $("#forgot-password").hidden = signup;
  $$('[data-auth-mode]').forEach(button => button.classList.toggle("selected", button.dataset.authMode === authMode));
  setMessage($("#auth-message"), "");
}
function updateAuthUI() {
  const button = $("#auth-open");
  if (!button) return;
  if (currentUser) {
    const name = currentUser.user_metadata?.full_name || currentUser.email || "Account";
    button.textContent = name.split(" ")[0];
    button.title = currentUser.email || "Your account";
    if ($("#dashboard-email")) $("#dashboard-email").textContent = currentUser.email || "Signed in";
    const emailInput = $("#project-email");
    if (emailInput && !emailInput.value) emailInput.value = currentUser.email || "";
  } else {
    button.textContent = "Sign in";
    button.title = "Sign in to your account";
  }
}
async function refreshSession() {
  const client = await getSupabase();
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  currentUser = data?.session?.user ?? null;
  updateAuthUI();
  client.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user ?? null;
    updateAuthUI();
  });
}
function openRequest(service = "") {
  if (service) {
    const match = [...$("#request-service").options].find(option =>
      option.textContent.trim().toLowerCase() === service.trim().toLowerCase() ||
      option.value.trim().toLowerCase() === service.trim().toLowerCase()
    );
    if (match) $("#request-service").value = match.value;
  }
  if (currentUser && !$("#project-email").value) $("#project-email").value = currentUser.email || "";
  setMessage($("#project-message"), "");
  updateEstimate();
  closeDrawer();
  openDialog(requestDialog);
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
async function loadProjects() {
  const list = $("#project-list");
  if (!currentUser) {
    list.innerHTML = '<div class="empty-projects">Sign in to view account-linked enquiries. Guest enquiries are still received by the studio.</div>';
    return;
  }
  list.innerHTML = '<div class="loading-row">Loading your enquiries…</div>';
  try {
    const client = await getSupabase();
    const { data, error } = await client.from("project_requests")
      .select("id, project_name, service_type, status, created_at, budget, timeline, quoted_price, plan_name")
      .order("created_at", { ascending: false });
    if (error) throw error;
    if (!data?.length) {
      list.innerHTML = '<div class="empty-projects">No account-linked enquiries yet. You can still send a guest enquiry.</div>';
      return;
    }
    list.innerHTML = data.map(project => {
      const date = new Date(project.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
      const price = Number.isFinite(Number(project.quoted_price)) ? `₹${project.quoted_price}` : escapeHtml(project.budget || "Estimate pending");
      return `<article class="project-row"><div><h3>${escapeHtml(project.project_name)}</h3><p>${escapeHtml(project.service_type)} · ${date}</p><time>${escapeHtml(project.plan_name || "Plan pending")} · ${price} · ${escapeHtml(project.timeline || "Flexible")}</time></div><span class="project-status">${escapeHtml((project.status || "received").replaceAll("_", " ").toUpperCase())}</span></article>`;
    }).join("");
  } catch (error) {
    list.innerHTML = `<div class="empty-projects">Could not load your enquiries.<br><small>${escapeHtml(error.message || "Check your Supabase setup.")}</small></div>`;
  }
}

// Price rules are repeated in the database trigger so changing browser values cannot change the stored quote.
function calculateEstimate() {
  const service = $("#request-service").value;
  const pages = $("#page-count").value;
  const features = $$('input[name="features"]:checked').map(input => input.value);
  if (service === "Information-only website" && pages === "1" && features.length === 0) {
    return { plan: "Information-only", price: 20, description: "One simple information page" };
  }
  if (pages === "7+" || features.length > 0) {
    return { plan: "Premium", price: 200, description: "Premium website · 7+ pages or advanced features" };
  }
  if (pages === "4-6") return { plan: "Standard", price: 100, description: "Standard website · 4–6 pages" };
  return { plan: "Basic", price: 50, description: "Basic website · up to 3 pages" };
}
function updateEstimate() {
  const estimate = calculateEstimate();
  $("#estimate-price").textContent = `₹${estimate.price}`;
  $("#estimate-plan").textContent = estimate.description;
  $("#estimate-plan-value").value = estimate.plan;
  $("#estimate-price-value").value = String(estimate.price);
  return estimate;
}
$("#request-service").addEventListener("change", () => {
  if ($("#request-service").value === "Information-only website" && !$$('input[name="features"]:checked').length) {
    $("#page-count").value = "1";
  }
  updateEstimate();
});
$("#page-count").addEventListener("change", updateEstimate);
$$('input[name="features"]').forEach(input => input.addEventListener("change", updateEstimate));

// Right-edge vertical ellipsis menu (⋮), with a real slide-in panel.
function openDrawer() {
  sideDrawer.classList.add("open");
  sideDrawer.setAttribute("aria-hidden", "false");
  sideDrawer.inert = false;
  drawerBackdrop.hidden = false;
  moreButton.setAttribute("aria-expanded", "true");
  document.body.classList.add("drawer-open");
  const first = $("#drawer-close");
  if (first) first.focus();
}
function closeDrawer() {
  if (!sideDrawer) return;
  sideDrawer.classList.remove("open");
  sideDrawer.setAttribute("aria-hidden", "true");
  sideDrawer.inert = true;
  if (drawerBackdrop) drawerBackdrop.hidden = true;
  if (moreButton) {
    moreButton.setAttribute("aria-expanded", "false");
    if (document.activeElement && sideDrawer.contains(document.activeElement)) moreButton.focus();
  }
  document.body.classList.remove("drawer-open");
}
moreButton.addEventListener("click", () => sideDrawer.classList.contains("open") ? closeDrawer() : openDrawer());
$("#drawer-close").addEventListener("click", closeDrawer);
drawerBackdrop.addEventListener("click", closeDrawer);
document.addEventListener("keydown", event => { if (event.key === "Escape") closeDrawer(); });
sideDrawer.inert = true;
function openNamed(name) {
  closeDrawer();
  if (name === "dashboard") {
    if (!currentUser) { openAuth("signin"); setMessage($("#auth-message"), "Sign in to view your private workspace. Guest enquiries do not require an account."); return; }
    openDialog(dashboardDialog); loadProjects();
  } else if (name === "ai") {
    openDialog(aiDialog);
    window.setTimeout(() => $("#chat-input")?.focus(), 80);
  }
}
$$('[data-open]').forEach(button => button.addEventListener("click", () => openNamed(button.dataset.open)));
sideDrawer.querySelectorAll("a").forEach(link => link.addEventListener("click", closeDrawer));
$("#auth-open").addEventListener("click", () => currentUser ? openNamed("dashboard") : openAuth("signin"));
$("#request-open").addEventListener("click", () => openRequest());
$("#hero-request").addEventListener("click", () => openRequest());
$("#contact-request").addEventListener("click", () => openRequest());
$("#dashboard-new-request").addEventListener("click", () => { closeDialog(dashboardDialog); openRequest(); });
$$('[data-auth-mode]').forEach(button => button.addEventListener("click", () => setAuthMode(button.dataset.authMode)));
$$('.service-request').forEach(button => button.addEventListener("click", () => openRequest(button.dataset.service || "")));
$$('.plan-request').forEach(button => button.addEventListener("click", () => {
  const plan = button.dataset.plan;
  $("#request-service").value = "Business website";
  if (plan === "premium") $("#page-count").value = "7+";
  else if (plan === "standard") $("#page-count").value = "4-6";
  else $("#page-count").value = "2-3";
  $$('input[name="features"]').forEach(input => { input.checked = false; });
  updateEstimate(); openRequest();
}));
$("#focus-search").addEventListener("click", () => { $("#service-search").focus(); $("#catalogue").scrollIntoView({ behavior: "smooth" }); });
$("#mobile-menu").addEventListener("click", () => {
  const nav = $(".primary-nav");
  const expanded = $("#mobile-menu").getAttribute("aria-expanded") === "true";
  nav.classList.toggle("mobile-open", !expanded);
  $("#mobile-menu").setAttribute("aria-expanded", String(!expanded));
});
$$(".primary-nav a").forEach(link => link.addEventListener("click", () => {
  $(".primary-nav").classList.remove("mobile-open");
  $("#mobile-menu").setAttribute("aria-expanded", "false");
}));

// Search/filter catalogue.
let activeFilter = "all";
function filterServices() {
  const term = $("#service-search").value.trim().toLowerCase();
  let visible = 0;
  $$(".service-card").forEach(card => {
    const searchable = `${card.dataset.search || ""} ${card.innerText || ""}`.toLowerCase();
    const show = (activeFilter === "all" || card.dataset.category === activeFilter) && (!term || searchable.includes(term));
    card.hidden = !show;
    if (show) visible += 1;
  });
  $("#empty-services").hidden = visible > 0;
}
$("#service-search").addEventListener("input", filterServices);
$$(".filter-chip").forEach(button => button.addEventListener("click", () => {
  activeFilter = button.dataset.filter;
  $$(".filter-chip").forEach(chip => chip.classList.toggle("active", chip === button));
  filterServices();
}));
document.addEventListener("keydown", event => {
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault(); $("#service-search").focus();
  }
});

// Email/password sign-up and sign-in.
$("#auth-form").addEventListener("submit", async event => {
  event.preventDefault();
  const submit = $("#auth-submit");
  submit.disabled = true;
  setMessage($("#auth-message"), authMode === "signup" ? "Creating your account…" : "Signing in…");
  try {
    const client = await getSupabase();
    const email = $("#auth-email").value.trim();
    const password = $("#auth-password").value;
    const name = $("#auth-name").value.trim();
    if (authMode === "signup") {
      const { data, error } = await client.auth.signUp({ email, password, options: { data: { full_name: name } } });
      if (error) throw error;
      if (data.session) {
        currentUser = data.user; updateAuthUI(); closeDialog(authDialog); toast("Account created successfully.");
      } else {
        setMessage($("#auth-message"), "Account created. Check your email to confirm it, then sign in.");
      }
    } else {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      currentUser = data.user; updateAuthUI(); closeDialog(authDialog); toast("You're signed in.");
    }
  } catch (error) { setMessage($("#auth-message"), error.message || "Could not complete sign in.", true); }
  finally { submit.disabled = false; }
});
$("#google-signin").addEventListener("click", async () => {
  const button = $("#google-signin"); button.disabled = true;
  try {
    const client = await getSupabase();
    const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    if (error) throw error;
  } catch (error) { setMessage($("#auth-message"), error.message || "Google sign-in failed. Check that Google is enabled in Supabase Authentication.", true); }
  finally { button.disabled = false; }
});
$("#forgot-password").addEventListener("click", async () => {
  const email = $("#auth-email").value.trim();
  if (!email) { setMessage($("#auth-message"), "Enter your email address first.", true); return; }
  try {
    const client = await getSupabase();
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) throw error;
    setMessage($("#auth-message"), "Password reset email sent. Check your inbox.");
  } catch (error) { setMessage($("#auth-message"), error.message || "Could not send the reset email.", true); }
});
$("#signout-button").addEventListener("click", async () => {
  try {
    const client = await getSupabase();
    const { error } = await client.auth.signOut();
    if (error) throw error;
    currentUser = null; updateAuthUI(); closeDialog(dashboardDialog); toast("Signed out.");
  } catch (error) { toast(error.message || "Could not sign out.", true); }
});

// Enquiry submission is guest-first. Sign-in is optional; guest rows have user_id = null.
$("#project-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('button[type="submit"]');
  const formData = new FormData(form);
  const estimate = updateEstimate();
  const receipt = formData.get("receipt");
  if (receipt && receipt.size > 5 * 1024 * 1024) {
    setMessage($("#project-message"), "Receipt must be 5 MB or smaller.", true); return;
  }
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
  if (receipt && receipt.size && !allowedTypes.includes(receipt.type)) {
    setMessage($("#project-message"), "Use a JPG, PNG, WEBP or PDF receipt.", true); return;
  }
  submit.disabled = true;
  setMessage($("#project-message"), "Connecting securely and sending your enquiry…");
  let receiptPath = null;
  try {
    const client = await getSupabase();
    if (receipt && receipt.size) {
      const safeName = receipt.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-90);
      receiptPath = `guest/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await client.storage.from("payment-receipts").upload(receiptPath, receipt, {
        upsert: false, contentType: receipt.type, cacheControl: "3600"
      });
      if (uploadError) throw new Error(`Receipt upload failed: ${uploadError.message}`);
    }
    const payload = {
      user_id: currentUser?.id || null,
      project_name: String(formData.get("project_name") || "").trim(),
      service_type: String(formData.get("service_type") || ""),
      contact_email: String(formData.get("contact_email") || "").trim(),
      contact_phone: String(formData.get("contact_phone") || "").trim() || null,
      page_count: String(formData.get("page_count") || "2-3"),
      plan_name: estimate.plan,
      quoted_price: estimate.price,
      budget: `₹${estimate.price}`,
      timeline: String(formData.get("timeline") || "Flexible"),
      details: String(formData.get("details") || "").trim(),
      features: formData.getAll("features"),
      receipt_path: receiptPath
    };
    const { error } = await client.from("project_requests").insert(payload);
    if (error) throw error;
    form.reset();
    // Restore the default Basic selection after clearing the form.
    $("#page-count").value = "2-3";
    if (currentUser?.email) $("#project-email").value = currentUser.email;
    updateEstimate();
    setMessage($("#project-message"), `Enquiry sent successfully. Your automatic estimate is ₹${estimate.price} (${estimate.plan}).`);
    toast("Your enquiry has been received.");
    setTimeout(() => closeDialog(requestDialog), 1800);
  } catch (error) {
    setMessage($("#project-message"), error.message || "Could not send the enquiry. Please try again.", true);
  } finally { submit.disabled = false; }
});

// Public Palindroid Assist. Guests can chat without creating an account.
// Conversation history stays in this browser tab and is sent to the Edge Function per turn.
let chatHistory = [];
let chatBusy = false;
function addChatMessage(messageText, role) {
  const message = document.createElement("div");
  message.className = `chat-bubble ${role === "user" ? "user-bubble" : "assistant-bubble"}`;
  message.textContent = messageText;
  message.dataset.role = role;
  $("#chat-window").append(message);
  $("#chat-window").scrollTop = $("#chat-window").scrollHeight;
  return message;
}
function resetAIChat() {
  chatHistory = [];
  const windowEl = $("#chat-window");
  windowEl.replaceChildren();
  addChatMessage("Hi! I'm Palindroid Assist. Tell me what you want to build, and I'll help you turn it into a clear website plan—pages, features, content and a starting budget. You can chat as a guest; no sign-in is needed.", "assistant");
  setMessage($("#chat-message"), "");
}
async function sendAIMessage(text) {
  const message = String(text || "").trim();
  if (!message || chatBusy) return;
  if (message.length > 1200) {
    setMessage($("#chat-message"), "Please keep each message under 1,200 characters.", true);
    return;
  }
  chatBusy = true;
  const send = $("#chat-form button[type='submit']");
  const input = $("#chat-input");
  if (send) send.disabled = true;
  if (input) input.disabled = true;
  addChatMessage(message, "user");
  chatHistory.push({ role: "user", content: message });
  if (input) input.value = "";
  const thinking = addChatMessage("Thinking…", "assistant");
  thinking.classList.add("thinking-bubble");
  setMessage($("#chat-message"), "Connecting to Palindroid Assist…");
  try {
    const client = await getSupabase();
    const { data, error } = await client.functions.invoke("ai-assistant", {
      body: { messages: chatHistory.slice(-12) }
    });
    if (error) throw error;
    if (!data?.reply || typeof data.reply !== "string") {
      throw new Error("The AI service returned an empty reply. Check the ai-assistant Edge Function deployment.");
    }
    thinking.remove();
    chatHistory.push({ role: "assistant", content: data.reply });
    chatHistory = chatHistory.slice(-12);
    addChatMessage(data.reply, "assistant");
    setMessage($("#chat-message"), "Palindroid Assist · Guest chat");
  } catch (error) {
    thinking.remove();
    const messageText = error?.message || "AI request failed.";
    setMessage($("#chat-message"), messageText, true);
    addChatMessage(
      messageText.includes("publishable key") || messageText.includes("Supabase is not connected")
        ? "To switch me on, add your Supabase publishable key in config.js, add OPENAI_API_KEY to Supabase Edge Function Secrets, then deploy supabase/functions/ai-assistant. The setup guide in this package shows each step."
        : "I couldn't reach the AI service just now. Please try again in a moment. If it keeps happening, check that the ai-assistant function is deployed and OPENAI_API_KEY is set in Supabase Edge Function Secrets.",
      "assistant"
    );
  } finally {
    chatBusy = false;
    if (send) send.disabled = false;
    if (input) { input.disabled = false; input.focus(); }
  }
}
$("#chat-form").addEventListener("submit", event => {
  event.preventDefault();
  sendAIMessage($("#chat-input").value);
});
$$("[data-ai-prompt]").forEach(button => button.addEventListener("click", () => {
  sendAIMessage(button.dataset.aiPrompt || button.textContent);
}));
$("#chat-clear").addEventListener("click", resetAIChat);
$("#ai-launcher").addEventListener("click", () => openNamed("ai"));
resetAIChat();

// Load session without blocking or breaking the public site UI.
const status = $("#connection-status");
if (!configured) {
  status.textContent = "Preview ready · Add your Supabase publishable key to receive live enquiries and enable accounts.";
  status.dataset.state = "error";
} else {
  status.textContent = "Connecting to secure enquiry service…";
  getSupabase().then(client => client.auth.getSession()).then(({ data, error }) => {
    if (error) throw error;
    currentUser = data?.session?.user ?? null;
    updateAuthUI();
    supabase.auth.onAuthStateChange((_event, session) => { currentUser = session?.user ?? null; updateAuthUI(); });
    status.textContent = "Enquiry service connected · Guest enquiries welcome";
    status.dataset.state = "ready";
  }).catch(error => {
    status.textContent = `Website preview is ready · Enquiry connection needs attention: ${error.message}`;
    status.dataset.state = "error";
    console.error("Palindroid connection:", error);
  });
}
$("#year").textContent = new Date().getFullYear();
updateEstimate();
