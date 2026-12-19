
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

const configured =
  SUPABASE_URL &&
  SUPABASE_PUBLISHABLE_KEY &&
  !SUPABASE_URL.includes("YOUR_PROJECT_REF") &&
  !SUPABASE_PUBLISHABLE_KEY.includes("YOUR_SUPABASE_PUBLISHABLE_KEY");

const supabase = configured
  ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
  : null;

const authDialog = $("#auth-dialog");
const requestDialog = $("#request-dialog");
const dashboardDialog = $("#dashboard-dialog");

let authMode = "signin";
let currentUser = null;
let toastTimer;

function toast(message) {
  const el = $("#toast");
  if (!el) return;

  el.textContent = message;
  el.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove("show");
  }, 3000);
}

function setMessage(el, message, isError = false) {
  if (!el) return;

  el.textContent = message;
  el.classList.toggle("error", isError);
}

function openDialog(dialog) {
  if (dialog && !dialog.open) dialog.showModal();
}

function closeDialog(dialog) {
  if (dialog?.open) dialog.close();
}

function needSupabase() {
  if (!configured) {
    toast("Connect Supabase first. Check config.js.");
    return false;
  }

  return true;
}

/* =====================================
   AUTHENTICATION UI
===================================== */

function setAuthMode(mode) {
  authMode = mode;

  const signup = mode === "signup";

  if ($("#auth-title")) {
    $("#auth-title").innerHTML = signup
      ? "Create your <em>account.</em>"
      : "Welcome <em>back.</em>";
  }

  if ($("#auth-description")) {
    $("#auth-description").textContent = signup
      ? "Create an account to keep your projects together."
      : "Sign in to manage your projects.";
  }

  if ($("#auth-submit")) {
    $("#auth-submit").innerHTML = signup
      ? "Create account <span>↗</span>"
      : "Sign in <span>↗</span>";
  }

  if ($("#name-label")) {
    $("#name-label").hidden = !signup;
  }

  if ($("#auth-name")) {
    $("#auth-name").required = signup;
  }

  if ($("#auth-password")) {
    $("#auth-password").autocomplete = signup
      ? "new-password"
      : "current-password";
  }

  $$("[data-auth-mode]").forEach(button => {
    button.classList.toggle(
      "selected",
      button.dataset.authMode === mode
    );
  });

  setMessage($("#auth-message"), "");
}

function openAuth(mode = "signin") {
  setAuthMode(mode);
  openDialog(authDialog);
}

function updateAuthUI() {
  const button = $("#auth-open");
  if (!button) return;

  if (currentUser) {
    const name =
      currentUser.user_metadata?.full_name ||
      currentUser.email ||
      "Account";

    button.textContent = name.split(" ")[0];
    button.title = currentUser.email || "Your account";
  } else {
    button.textContent = "Sign in";
    button.title = "Sign in to your account";
  }
}

/* =====================================
   SESSION
===================================== */

async function refreshSession() {
  if (!configured) {
    updateAuthUI();
    return;
  }

  const { data, error } = await supabase.auth.getSession();

  if (error) {
    console.error("Session check:", error.message);
  }

  currentUser = data?.session?.user ?? null;
  updateAuthUI();
}

/* =====================================
   GOOGLE SIGN-IN
===================================== */

$("#google-signin")?.addEventListener("click", async () => {
  if (!needSupabase()) return;

  const button = $("#google-signin");
  button.disabled = true;

  setMessage($("#auth-message"), "Opening Google sign-in…");

  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin
      }
    });

    if (error) throw error;

  } catch (error) {
    setMessage(
      $("#auth-message"),
      error.message || "Google sign-in could not start.",
      true
    );

    button.disabled = false;
  }
});

/* =====================================
   AUTH FORM
===================================== */

$("#auth-form")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!needSupabase()) return;

  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  const name = $("#auth-name")?.value.trim() || "";
  const submit = $("#auth-submit");

  submit.disabled = true;

  setMessage(
    $("#auth-message"),
    authMode === "signup"
      ? "Creating your account…"
      : "Signing in…"
  );

  try {
    if (authMode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name }
        }
      });

      if (error) throw error;

      if (data.session) {
        currentUser = data.user;
        updateAuthUI();
        closeDialog(authDialog);
        toast("Account created. Welcome to Palindroid.");
      } else {
        setMessage(
          $("#auth-message"),
          "Account created. Check your email to confirm, then sign in."
        );
      }

    } else {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email,
          password
        });

      if (error) throw error;

      currentUser = data.user;
      updateAuthUI();
      closeDialog(authDialog);
      toast("You're signed in.");
    }

  } catch (error) {
    setMessage(
      $("#auth-message"),
      error.message || "Could not complete authentication.",
      true
    );

  } finally {
    submit.disabled = false;
  }
});

$$("[data-auth-mode]").forEach(button => {
  button.addEventListener("click", () => {
    setAuthMode(button.dataset.authMode);
  });
});

/* =====================================
   SAFE HTML
===================================== */

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

/* =====================================
   PROJECT DASHBOARD
===================================== */

async function loadProjects() {
  const list = $("#project-list");
  if (!list) return;

  if (!currentUser) {
    list.innerHTML =
      '<div class="empty-projects">Sign in to view your project requests.</div>';
    return;
  }

  list.innerHTML =
    '<div class="loading-row">Loading your projects…</div>';

  const { data, error } = await supabase
    .from("project_requests")
    .select(
      "id, project_name, service_type, status, created_at, budget, timeline"
    )
    .order("created_at", { ascending: false });

  if (error) {
    list.innerHTML = `
      <div class="empty-projects">
        Could not load requests.
        <small>${escapeHtml(error.message)}</small>
      </div>`;
    return;
  }

  if (!data?.length) {
    list.innerHTML =
      '<div class="empty-projects">No requests yet. Start with your first project.</div>';
    return;
  }

  list.innerHTML = data.map(project => {
    const date = new Date(project.created_at).toLocaleDateString(
      undefined,
      { day: "numeric", month: "short", year: "numeric" }
    );

    return `
      <article class="project-row">
        <div>
          <h3>${escapeHtml(project.project_name)}</h3>
          <p>${escapeHtml(project.service_type)} · ${date}</p>
          <time>
            ${escapeHtml(project.budget || "Budget not set")}
            · ${escapeHtml(project.timeline || "Flexible")}
          </time>
        </div>

        <span class="project-status">
          ${escapeHtml(
            (project.status || "received")
              .replaceAll("_", " ")
              .toUpperCase()
          )}
        </span>
      </article>
    `;
  }).join("");
}

/* =====================================
   REQUEST FORM
===================================== */

function openRequest(service = "") {
  if (service && $("#request-service")) {
    $("#request-service").value = service;
  }

  setMessage($("#project-message"), "");

  if (!currentUser) {
    openAuth("signin");

    setMessage(
      $("#auth-message"),
      "Sign in to submit and manage project requests."
    );

    return;
  }

  openDialog(requestDialog);
}

$("#project-form")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!needSupabase()) return;

  if (!currentUser) {
    closeDialog(requestDialog);
    openAuth("signin");

    setMessage(
      $("#auth-message"),
      "Sign in to submit your project request."
    );

    return;
  }

  const form = event.currentTarget;
  const formData = new FormData(form);

  const details = String(
    formData.get("details") || ""
  ).trim();

  const payload = {
    user_id: currentUser.id,
    project_name: String(
      formData.get("project_name") || ""
    ).trim(),
    service_type: String(
      formData.get("service_type") || ""
    ),
    budget: String(
      formData.get("budget") || "Not sure yet"
    ),
    timeline: String(
      formData.get("timeline") || "Flexible"
    ),
    details: (
      details || "No additional details provided."
    ).slice(0, 3000)
  };

  if (!payload.project_name || !payload.service_type) {
    setMessage(
      $("#project-message"),
      "Please enter your project name and service type.",
      true
    );
    return;
  }

  const submit = form.querySelector('button[type="submit"]');

  if (submit) submit.disabled = true;

  setMessage(
    $("#project-message"),
    "Saving your request…"
  );

  try {
    const { error } = await supabase
      .from("project_requests")
      .insert(payload);

    if (error) throw error;

    form.reset();

    setMessage(
      $("#project-message"),
      "Your request has been submitted."
    );

    toast("Project request saved.");

    setTimeout(() => {
      closeDialog(requestDialog);
    }, 900);

  } catch (error) {
    setMessage(
      $("#project-message"),
      error.message || "Could not save the request.",
      true
    );

  } finally {
    if (submit) submit.disabled = false;
  }
});

/* =====================================
   SIGN OUT
===================================== */

$("#signout-button")?.addEventListener("click", async () => {
  if (!needSupabase()) return;

  const { error } = await supabase.auth.signOut();

  if (error) {
    toast(error.message);
    return;
  }

  currentUser = null;
  updateAuthUI();

  closeDialog(dashboardDialog);
  toast("Signed out.");
});

/* =====================================
   SIDE MENU
===================================== */

const moreButton = $("#more-button");
const moreMenu = $("#more-menu");

function closeMoreMenu() {
  if (!moreMenu || !moreButton) return;

  moreMenu.hidden = true;
  moreButton.setAttribute("aria-expanded", "false");
}

if (moreButton && moreMenu) {
  moreButton.addEventListener("click", () => {
    const open = moreMenu.hidden;

    moreMenu.hidden = !open;
    moreButton.setAttribute("aria-expanded", String(open));
  });

  document.addEventListener("click", event => {
    if (
      !moreMenu.contains(event.target) &&
      !moreButton.contains(event.target)
    ) {
      closeMoreMenu();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeMoreMenu();
  });
}

/* =====================================
   NAVIGATION ACTIONS
===================================== */

function openNamed(name) {
  closeMoreMenu();

  if (name === "dashboard") {
    if (!currentUser) {
      openAuth("signin");
      return;
    }

    if ($("#dashboard-email")) {
      $("#dashboard-email").textContent =
        currentUser.email || "Signed in";
    }

    loadProjects();
    openDialog(dashboardDialog);
  }

  if (name === "ai") {
    window.location.href = "./assist.html";
  }
}

$$("[data-open]").forEach(button => {
  button.addEventListener("click", () => {
    openNamed(button.dataset.open);
  });
});

$("#auth-open")?.addEventListener("click", () => {
  if (currentUser) {
    openNamed("dashboard");
  } else {
    openAuth("signin");
  }
});

$("#request-open")?.addEventListener("click", () => {
  openRequest();
});

$("#hero-request")?.addEventListener("click", () => {
  openRequest();
});

$("#contact-request")?.addEventListener("click", () => {
  openRequest();
});

$("#dashboard-new-request")?.addEventListener("click", () => {
  closeDialog(dashboardDialog);
  openRequest();
});

$$(".service-request").forEach(button => {
  button.addEventListener("click", () => {
    openRequest(button.dataset.service);
  });
});

$$(".plan-request").forEach(button => {
  button.addEventListener("click", () => {
    const plan = button.dataset.plan;

    openRequest("Custom project");

    if (currentUser && $("#project-form textarea")) {
      $("#project-form textarea").value =
        `I'm interested in the ${plan} project approach. Please help me understand the scope and quote.\n\n`;

      $("#project-form textarea").focus();
    }
  });
});

$("#focus-search")?.addEventListener("click", () => {
  $("#service-search")?.focus();
  $("#catalogue")?.scrollIntoView({
    behavior: "smooth"
  });
});

/* =====================================
   MOBILE NAVIGATION
===================================== */

const mobileMenuButton = $("#mobile-menu");
const primaryNav = $(".primary-nav");

function closeMobileMenu() {
  if (!mobileMenuButton || !primaryNav) return;

  primaryNav.style.display = "";
  mobileMenuButton.setAttribute("aria-expanded", "false");
}

mobileMenuButton?.addEventListener("click", () => {
  if (!primaryNav) return;

  const isOpen =
    mobileMenuButton.getAttribute("aria-expanded") === "true";

  if (isOpen) {
    closeMobileMenu();
    return;
  }

  primaryNav.style.display = "flex";
  primaryNav.style.position = "absolute";
  primaryNav.style.top = "68px";
  primaryNav.style.left = "0";
  primaryNav.style.right = "0";
  primaryNav.style.padding = "20px 6%";
  primaryNav.style.background = "#0d150f";
  primaryNav.style.flexDirection = "column";
  primaryNav.style.gap = "20px";
  primaryNav.style.borderBottom =
    "1px solid rgba(184,255,104,.2)";
  primaryNav.style.zIndex = "50";

  mobileMenuButton.setAttribute("aria-expanded", "true");
});

primaryNav?.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", closeMobileMenu);
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 680) {
    closeMobileMenu();
  }
});

/* =====================================
   SERVICE SEARCH AND FILTERS
===================================== */

let activeFilter = "all";

function filterServices() {
  const search = $("#service-search");
  const empty = $("#empty-services");

  if (!search) return;

  const term = search.value.trim().toLowerCase();
  let visible = 0;

  $$(".service-card").forEach(card => {
    const matchesFilter =
      activeFilter === "all" ||
      card.dataset.category === activeFilter;

    const matchesSearch =
      !term ||
      `${card.dataset.search || ""} ${card.innerText}`
        .toLowerCase()
        .includes(term);

    const show = matchesFilter && matchesSearch;

    card.hidden = !show;

    if (show) visible++;
  });

  if (empty) {
    empty.hidden = visible > 0;
  }
}

$("#service-search")?.addEventListener(
  "input",
  filterServices
);

$$(".filter-chip").forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter || "all";

    $$(".filter-chip").forEach(chip => {
      chip.classList.toggle("active", chip === button);
    });

    filterServices();
  });
});

document.addEventListener("keydown", event => {
  if (
    event.key === "/" &&
    !["INPUT", "TEXTAREA"].includes(
      document.activeElement?.tagName
    )
  ) {
    event.preventDefault();
    $("#service-search")?.focus();
  }
});

/* =====================================
   HOMEPAGE AI CHAT
===================================== */

function addChatMessage(messageText, role) {
  const windowEl = $("#chat-window");
  if (!windowEl) return;

  const message = document.createElement("div");

  message.className =
    `chat-bubble ${
      role === "user"
        ? "user-bubble"
        : "assistant-bubble"
    }`;

  message.textContent = messageText;

  windowEl.append(message);
  windowEl.scrollTop = windowEl.scrollHeight;
}

$("#chat-form")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!needSupabase()) return;

  if (!currentUser) {
    openAuth("signin");

    setMessage(
      $("#auth-message"),
      "Sign in to use the homepage chat."
    );

    return;
  }

  const form = event.currentTarget;
  const input = $("#chat-input");
  const message = input?.value.trim();

  if (!message) return;

  addChatMessage(message, "user");
  input.value = "";

  const send = form.querySelector("button");

  if (send) send.disabled = true;

  setMessage(
    $("#chat-message"),
    "Palindroid Assist is thinking…"
  );

  try {
    const { data, error } =
      await supabase.functions.invoke(
        "ai-assistant",
        {
          body: { message }
        }
      );

    if (error) throw error;

    if (!data?.reply) {
      throw new Error(
        "The AI function returned no reply."
      );
    }

    addChatMessage(data.reply, "assistant");

    setMessage($("#chat-message"), "");

  } catch (error) {
    addChatMessage(
      "I couldn't connect just now. Please try again.",
      "assistant"
    );

    setMessage(
      $("#chat-message"),
      error.message || "AI request failed.",
      true
    );

  } finally {
    if (send) send.disabled = false;
  }
});

/* =====================================
   AUTH STATE LISTENER
===================================== */

if (configured) {
  supabase.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user ?? null;
    updateAuthUI();
  });

  refreshSession();

} else {
  updateAuthUI();

  console.info(
    "Palindroid preview mode: add Supabase values in config.js."
  );
}

/* =====================================
   FOOTER YEAR
===================================== */

if ($("#year")) {
  $("#year").textContent = new Date().getFullYear();
}

/* =====================================
   INITIAL SERVICE FILTER
===================================== */

filterServices();
