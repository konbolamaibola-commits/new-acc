// Supabase connection
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const configured =
  !SUPABASE_URL.includes("YOUR_PROJECT_REF") &&
  !SUPABASE_PUBLISHABLE_KEY.includes("YOUR_SUPABASE_PUBLISHABLE_KEY");

let supabase = null;

if (configured) {
  try {
    const { createClient } = await import(
      "https://esm.sh/@supabase/supabase-js@2"
    );
    supabase = createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY
    );
  } catch (error) {
    console.error("Supabase loading error:", error);
  }
}

const authDialog = $("#auth-dialog");
const requestDialog = $("#request-dialog");
const dashboardDialog = $("#dashboard-dialog");
const aiDialog = $("#ai-dialog");

let authMode = "signin";
let currentUser = null;
let toastTimer;

function toast(message) {
  const el = $("#toast");
  if (!el) {
    console.info(message);
    return;
  }

  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 3000);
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
  if (!configured || !supabase) {
    toast("Supabase is not connected.");
    return false;
  }
  return true;
}

function openAuth(mode = "signin") {
  setAuthMode(mode);
  openDialog(authDialog);
}

function openRequest(service = "") {
  if (!currentUser) {
    openAuth("signin");
    setMessage(
      $("#auth-message"),
      "Sign in first, then submit your project request."
    );
    return;
  }

  if (service) $("#request-service").value = service;
  setMessage($("#project-message"), "");
  openDialog(requestDialog);
}

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === "signup";

  $("#auth-title").innerHTML = signup
    ? "Create your <em>account.</em>"
    : "Welcome <em>back.</em>";

  $("#auth-description").textContent = signup
    ? "Create an account to keep your project requests together."
    : "Sign in to manage your project requests.";

  $("#auth-submit").innerHTML = signup
    ? "Create account <span>↗</span>"
    : "Sign in <span>↗</span>";

  $("#name-label").hidden = !signup;
  $("#auth-name").required = signup;
  $("#auth-password").autocomplete = signup
    ? "new-password"
    : "current-password";

  $$("[data-auth-mode]").forEach(button =>
    button.classList.toggle(
      "selected",
      button.dataset.authMode === mode
    )
  );

  setMessage($("#auth-message"), "");
}

function updateAuthUI() {
  const button = $("#auth-open");
  if (!button) return;

  if (currentUser) {
    const first = (
      currentUser.user_metadata?.full_name ||
      currentUser.email ||
      "Account"
    ).split(" ")[0];

    button.textContent = first;
    button.title = currentUser.email;
  } else {
    button.textContent = "Sign in";
    button.title = "Sign in to your account";
  }
}

async function refreshSession() {
  if (!configured || !supabase) {
    updateAuthUI();
    return;
  }

  const { data, error } = await supabase.auth.getSession();

  if (error) console.error("Session check:", error.message);

  currentUser = data?.session?.user ?? null;
  updateAuthUI();
}

async function loadProjects() {
  const list = $("#project-list");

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
    list.textContent = "Could not load your requests.";
    return;
  }

  if (!data?.length) {
    list.textContent = "No requests yet.";
    return;
  }

  list.innerHTML = data.map(project => `
    <article class="project-row">
      <div>
        <h3>${escapeHtml(project.project_name)}</h3>
        <p>${escapeHtml(project.service_type)}</p>
      </div>
      <span class="project-status">
        ${escapeHtml((project.status || "received").toUpperCase())}
      </span>
    </article>
  `).join("");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// More menu
const moreButton = $("#more-button");
const moreMenu = $("#more-menu");

if (moreButton && moreMenu) {
  moreButton.addEventListener("click", () => {
    const isOpen = moreMenu.hidden;
    moreMenu.hidden = !isOpen;
    moreButton.setAttribute("aria-expanded", String(isOpen));
  });

  document.addEventListener("click", event => {
    if (
      !moreMenu.contains(event.target) &&
      !moreButton.contains(event.target)
    ) {
      moreMenu.hidden = true;
      moreButton.setAttribute("aria-expanded", "false");
    }
  });
}

// Open buttons
function openNamed(name) {
  if (moreMenu) moreMenu.hidden = true;

  if (name === "dashboard") {
    if (!currentUser) {
      openAuth("signin");
      return;
    }

    $("#dashboard-email").textContent =
      currentUser.email || "Signed in";

    loadProjects();
    openDialog(dashboardDialog);
  }

  if (name === "ai") {
    openDialog(aiDialog);
  }
}

$$("[data-open]").forEach(button => {
  button.addEventListener("click", () => {
    openNamed(button.dataset.open);
  });
});

$("#auth-open")?.addEventListener("click", () => {
  if (currentUser) openNamed("dashboard");
  else openAuth("signin");
});

$("#request-open")?.addEventListener("click", () => openRequest());
$("#hero-request")?.addEventListener("click", () => openRequest());
$("#contact-request")?.addEventListener("click", () => openRequest());

$("#dashboard-new-request")?.addEventListener("click", () => {
  closeDialog(dashboardDialog);
  openRequest();
});

// Authentication mode buttons
$$("[data-auth-mode]").forEach(button => {
  button.addEventListener("click", () => {
    setAuthMode(button.dataset.authMode);
  });
});

// Service buttons
$$(".service-request").forEach(button => {
  button.addEventListener("click", () => {
    openRequest(button.dataset.service);
  });
});

$$(".plan-request").forEach(button => {
  button.addEventListener("click", () => {
    const plan = button.dataset.plan;
    openRequest("Custom project");

    if (currentUser) {
      const textarea = $("#project-form textarea");
      textarea.value =
        `I'm interested in the ${plan} project approach.\n\n`;
      textarea.focus();
    }
  });
});

// Search button
$("#focus-search")?.addEventListener("click", () => {
  $("#service-search")?.focus();
  $("#catalogue")?.scrollIntoView({ behavior: "smooth" });
});

// Mobile menu
$("#mobile-menu")?.addEventListener("click", () => {
  const nav = $(".primary-nav");
  if (!nav) return;

  const isVisible = getComputedStyle(nav).display !== "none";
  nav.style.display = isVisible ? "none" : "flex";
  nav.style.position = "absolute";
  nav.style.top = "68px";
  nav.style.left = "0";
  nav.style.right = "0";
  nav.style.padding = "20px 6%";
  nav.style.background = "#0d150f";
  nav.style.flexDirection = "column";
});

$$(".primary-nav a").forEach(link => {
  link.addEventListener("click", () => {
    if (window.innerWidth <= 680) {
      $(".primary-nav").style.display = "none";
    }
  });
});

// Catalogue search and filters
let activeFilter = "all";

function filterServices() {
  const search = $("#service-search");
  if (!search) return;

  const term = search.value.trim().toLowerCase();
  let visible = 0;

  $$(".service-card").forEach(card => {
    const matchesFilter =
      activeFilter === "all" ||
      card.dataset.category === activeFilter;

    const matchesSearch =
      !term ||
      (card.dataset.search + " " + card.innerText)
        .toLowerCase()
        .includes(term);

    const show = matchesFilter && matchesSearch;
    card.hidden = !show;

    if (show) visible++;
  });

  const empty = $("#empty-services");
  if (empty) empty.hidden = visible > 0;
}

$("#service-search")?.addEventListener("input", filterServices);

$$(".filter-chip").forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;

    $$(".filter-chip").forEach(chip => {
      chip.classList.toggle("active", chip === button);
    });

    filterServices();
  });
});

// Keyboard search shortcut
document.addEventListener("keydown", event => {
  if (
    event.key === "/" &&
    !["INPUT", "TEXTAREA"].includes(
      document.activeElement.tagName
    )
  ) {
    event.preventDefault();
    $("#service-search")?.focus();
  }
});

// Sign up and sign in
$("#auth-form")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!needSupabase()) return;

  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  const name = $("#auth-name").value.trim();
  const submit = $("#auth-submit");

  submit.disabled = true;

  try {
    if (authMode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name } }
      });

      if (error) throw error;

      if (data.session) {
        currentUser = data.user;
        updateAuthUI();
        closeDialog(authDialog);
        toast("Account created.");
      } else {
        setMessage(
          $("#auth-message"),
          "Account created. Check your email to confirm."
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
      error.message || "Could not sign in.",
      true
    );
  } finally {
    submit.disabled = false;
  }
});

// Sign out
$("#signout-button")?.addEventListener("click", async () => {
  if (!supabase) return;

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

// Submit project request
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

  const formData = new FormData(event.currentTarget);

  const payload = {
    user_id: currentUser.id,
    project_name: String(formData.get("project_name") || "").trim(),
    service_type: String(formData.get("service_type") || ""),
    budget: String(formData.get("budget") || "Not sure yet"),
    timeline: String(formData.get("timeline") || "Flexible"),
    details: String(formData.get("details") || "").trim()
  };

  const submit = event.currentTarget.querySelector(
    'button[type="submit"]'
  );

  submit.disabled = true;

  try {
    const { error } = await supabase
      .from("project_requests")
      .insert(payload);

    if (error) throw error;

    event.currentTarget.reset();
    setMessage(
      $("#project-message"),
      "Your request has been submitted."
    );

    toast("Project request saved.");
    setTimeout(() => closeDialog(requestDialog), 900);
  } catch (error) {
    setMessage(
      $("#project-message"),
      error.message || "Could not save the request.",
      true
    );
  } finally {
    submit.disabled = false;
  }
});

// AI assistant
function addChatMessage(messageText, role) {
  const message = document.createElement("div");

  message.className =
    `chat-bubble ${
      role === "user" ? "user-bubble" : "assistant-bubble"
    }`;

  message.textContent = messageText;

  $("#chat-window").append(message);
  $("#chat-window").scrollTop =
    $("#chat-window").scrollHeight;
}

$("#chat-form")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!needSupabase()) return;

  if (!currentUser) {
    openAuth("signin");
    setMessage(
      $("#auth-message"),
      "Sign in to use Palindroid Assist."
    );
    return;
  }

  const input = $("#chat-input");
  const message = input.value.trim();

  if (!message) return;

  addChatMessage(message, "user");
  input.value = "";

  const send = event.currentTarget.querySelector("button");
  send.disabled = true;

  try {
    const { data, error } =
      await supabase.functions.invoke("ai-assistant", {
        body: { message }
      });

    if (error) throw error;

    if (!data?.reply) {
      throw new Error("The AI function returned no reply.");
    }

    addChatMessage(data.reply, "assistant");
  } catch (error) {
    addChatMessage(
      "I couldn't connect just now. Please check the AI connection.",
      "assistant"
    );

    setMessage(
      $("#chat-message"),
      error.message || "AI request failed.",
      true
    );
  } finally {
    send.disabled = false;
  }
});

// Restore session
if (configured && supabase) {
  refreshSession();

  supabase.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user ?? null;
    updateAuthUI();
  });
} else {
  updateAuthUI();
}

if ($("#year")) {
  $("#year").textContent = new Date().getFullYear();
}
