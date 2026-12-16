
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

// ==================================================
// PALINDROID — MAIN APPLICATION
// ==================================================

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

let supabase = null;
let currentUser = null;
let authMode = "signin";
let toastTimer;

const configured =
  typeof SUPABASE_URL === "string" &&
  typeof SUPABASE_PUBLISHABLE_KEY === "string" &&
  !SUPABASE_URL.includes("YOUR_PROJECT_REF") &&
  !SUPABASE_PUBLISHABLE_KEY.includes("YOUR_SUPABASE_PUBLISHABLE_KEY") &&
  SUPABASE_PUBLISHABLE_KEY.length > 10;

// ==================================================
// SUPABASE CONNECTION
// ==================================================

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

// ==================================================
// DIALOGS AND HELPERS
// ==================================================

const authDialog = $("#auth-dialog");
const requestDialog = $("#request-dialog");
const dashboardDialog = $("#dashboard-dialog");
const aiDialog = $("#ai-dialog");

function openDialog(dialog) {
  if (dialog && !dialog.open) dialog.showModal();
}

function closeDialog(dialog) {
  if (dialog?.open) dialog.close();
}

function toast(message) {
  const element = $("#toast");
  if (!element) return;

  element.textContent = message;
  element.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    element.classList.remove("show");
  }, 3000);
}

function setMessage(element, message, isError = false) {
  if (!element) return;

  element.textContent = message;
  element.classList.toggle("error", isError);
}

function needSupabase() {
  if (!configured || !supabase) {
    toast("Supabase is not connected. Check config.js.");
    return false;
  }

  return true;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// ==================================================
// AUTHENTICATION
// ==================================================

function setAuthMode(mode = "signin") {
  authMode = mode;

  const signup = mode === "signup";

  const title = $("#auth-title");
  const description = $("#auth-description");
  const submit = $("#auth-submit");
  const nameLabel = $("#name-label");
  const nameInput = $("#auth-name");
  const passwordInput = $("#auth-password");

  if (title) {
    title.innerHTML = signup
      ? "Create your <em>account.</em>"
      : "Welcome <em>back.</em>";
  }

  if (description) {
    description.textContent = signup
      ? "Create an account to keep your project requests together."
      : "Sign in to manage your project requests.";
  }

  if (submit) {
    submit.innerHTML = signup
      ? "Create account <span>↗</span>"
      : "Sign in <span>↗</span>";
  }

  if (nameLabel) nameLabel.hidden = !signup;
  if (nameInput) nameInput.required = signup;

  if (passwordInput) {
    passwordInput.autocomplete = signup
      ? "new-password"
      : "current-password";
  }

  $$("[data-auth-mode]").forEach((button) => {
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

// ==================================================
// GOOGLE SIGN-IN
// ==================================================

async function signInWithGoogle() {
  if (!needSupabase()) return;

  const button = $("#google-signin");

  if (button) button.disabled = true;

  setMessage(
    $("#auth-message"),
    "Connecting to Google…"
  );

  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin
      }
    });

    if (error) throw error;

    // Supabase redirects the browser to Google.
  } catch (error) {
    console.error("Google sign-in error:", error);

    setMessage(
      $("#auth-message"),
      error.message || "Google sign-in could not start.",
      true
    );

    if (button) button.disabled = false;
  }
}

$("#google-signin")?.addEventListener(
  "click",
  signInWithGoogle
);

// ==================================================
// USER SESSION AND ACCOUNT BUTTON
// ==================================================

function updateAuthUI() {
  const button = $("#auth-open");
  if (!button) return;

  if (currentUser) {
    const first = (
      currentUser.user_metadata?.full_name ||
      currentUser.user_metadata?.name ||
      currentUser.email ||
      "Account"
    ).split(" ")[0];

    button.textContent = first;
    button.title = currentUser.email || "My account";
  } else {
    button.textContent = "Sign in";
    button.title = "Sign in to your account";
  }
}

async function refreshSession() {
  if (!needSupabase()) {
    updateAuthUI();
    return;
  }

  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    currentUser = data?.session?.user ?? null;
    updateAuthUI();
  } catch (error) {
    console.error("Session error:", error);
    updateAuthUI();
  }
}

// ==================================================
// CUSTOMER DASHBOARD
// ==================================================

async function loadProjects() {
  const list = $("#project-list");
  if (!list) return;

  if (!currentUser) {
    list.innerHTML =
      '<div class="empty-projects">Sign in to view your project requests.</div>';
    return;
  }

  if (!needSupabase()) return;

  list.innerHTML =
    '<div class="loading-row">Loading your projects…</div>';

  try {
    const { data, error } = await supabase
      .from("project_requests")
      .select(
        "id, project_name, service_type, status, created_at, budget, timeline"
      )
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!data?.length) {
      list.innerHTML =
        '<div class="empty-projects">No requests yet. Start with an idea and your first request will appear here.</div>';
      return;
    }

    list.innerHTML = data.map((project) => {
      const date = new Date(
        project.created_at
      ).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric"
      });

      return `
        <article class="project-row">
          <div>
            <h3>${escapeHtml(project.project_name)}</h3>
            <p>${escapeHtml(project.service_type)} · ${date}</p>
            <time>
              ${escapeHtml(project.budget || "Budget not set")}
              ·
              ${escapeHtml(project.timeline || "Flexible")}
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

  } catch (error) {
    console.error("Project loading error:", error);

    list.innerHTML = `
      <div class="empty-projects">
        Could not load requests.
        <small>${escapeHtml(error.message)}</small>
      </div>
    `;
  }
}

// ==================================================
// PROJECT REQUESTS
// ==================================================

function openRequest(service = "") {
  if (!currentUser) {
    openAuth("signin");

    setMessage(
      $("#auth-message"),
      "Sign in first, then submit your project request."
    );

    return;
  }

  const serviceInput = $("#request-service");

  if (service && serviceInput) {
    serviceInput.value = service;
  }

  setMessage($("#project-message"), "");
  openDialog(requestDialog);
}

// ==================================================
// NAVIGATION AND MENUS
// ==================================================

const moreButton = $("#more-button");
const moreMenu = $("#more-menu");

if (moreButton && moreMenu) {
  moreButton.addEventListener("click", () => {
    const isOpen = moreMenu.hidden;

    moreMenu.hidden = !isOpen;

    moreButton.setAttribute(
      "aria-expanded",
      String(isOpen)
    );
  });

  document.addEventListener("click", (event) => {
    if (
      !moreMenu.contains(event.target) &&
      !moreButton.contains(event.target)
    ) {
      moreMenu.hidden = true;
      moreButton.setAttribute("aria-expanded", "false");
    }
  });
}

function openNamed(name) {
  if (moreMenu) moreMenu.hidden = true;

  if (moreButton) {
    moreButton.setAttribute("aria-expanded", "false");
  }

  if (name === "dashboard") {
    if (!currentUser) {
      openAuth("signin");
      return;
    }

    const email = $("#dashboard-email");

    if (email) {
      email.textContent = currentUser.email || "Signed in";
    }

    loadProjects();
    openDialog(dashboardDialog);
  }

  if (name === "ai") {
    openDialog(aiDialog);
  }
}

$$("[data-open]").forEach((button) => {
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

$("#request-open")?.addEventListener("click", () => openRequest());
$("#hero-request")?.addEventListener("click", () => openRequest());
$("#contact-request")?.addEventListener("click", () => openRequest());

$("#dashboard-new-request")?.addEventListener("click", () => {
  closeDialog(dashboardDialog);
  openRequest();
});

$$("[data-auth-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    setAuthMode(button.dataset.authMode);
  });
});

$$(".service-request").forEach((button) => {
  button.addEventListener("click", () => {
    openRequest(button.dataset.service);
  });
});

$$(".plan-request").forEach((button) => {
  button.addEventListener("click", () => {
    const plan = button.dataset.plan;

    openRequest("Custom project");

    if (currentUser) {
      const textarea = $("#project-form textarea");

      if (textarea) {
        textarea.value =
          `I'm interested in the ${plan} project approach. Please help me understand the scope and quote.\n\n`;

        textarea.focus();
      }
    }
  });
});

// ==================================================
// MOBILE MENU
// ==================================================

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

$$(".primary-nav a").forEach((link) => {
  link.addEventListener("click", () => {
    if (window.innerWidth <= 680) {
      const nav = $(".primary-nav");
      if (nav) nav.style.display = "none";
    }
  });
});

// ==================================================
// SERVICE SEARCH AND FILTERS
// ==================================================

let activeFilter = "all";

function filterServices() {
  const search = $("#service-search");
  const empty = $("#empty-services");

  if (!search) return;

  const term = search.value.trim().toLowerCase();
  let visible = 0;

  $$(".service-card").forEach((card) => {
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

  if (empty) empty.hidden = visible > 0;
}

$("#service-search")?.addEventListener(
  "input",
  filterServices
);

$$(".filter-chip").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;

    $$(".filter-chip").forEach((chip) => {
      chip.classList.toggle("active", chip === button);
    });

    filterServices();
  });
});

$("#focus-search")?.addEventListener("click", () => {
  $("#service-search")?.focus();

  $("#catalogue")?.scrollIntoView({
    behavior: "smooth"
  });
});

document.addEventListener("keydown", (event) => {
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

// ==================================================
// EMAIL SIGN UP AND SIGN IN
// ==================================================

$("#auth-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!needSupabase()) return;

  const email = $("#auth-email")?.value.trim();
  const password = $("#auth-password")?.value;
  const name = $("#auth-name")?.value.trim();

  const submit = $("#auth-submit");

  if (!email || !password || !submit) return;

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
          data: {
            full_name: name
          }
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
      error.message || "Could not complete sign in.",
      true
    );
  } finally {
    submit.disabled = false;
  }
});

// ==================================================
// SIGN OUT
// ==================================================

$("#signout-button")?.addEventListener("click", async () => {
  if (!needSupabase()) return;

  try {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    currentUser = null;
    updateAuthUI();
    closeDialog(dashboardDialog);

    toast("Signed out.");
  } catch (error) {
    toast(error.message || "Could not sign out.");
  }
});

// ==================================================
// PROJECT REQUEST FORM SUBMISSION
// ==================================================

$("#project-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  // Save the form before awaiting anything.
  const form = event.currentTarget;

  if (!form) {
    toast("Project form could not be found.");
    return;
  }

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

  const formData = new FormData(form);

  const detailsText = String(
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
      detailsText || "No additional details provided."
    ).slice(0, 3000)
  };

  const submit = form.querySelector(
    'button[type="submit"]'
  );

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

// ==================================================
// PALINDROID AI ASSISTANT
// ==================================================

function addChatMessage(messageText, role) {
  const chatWindow = $("#chat-window");
  if (!chatWindow) return;

  const message = document.createElement("div");

  message.className =
    `chat-bubble ${
      role === "user"
        ? "user-bubble"
        : "assistant-bubble"
    }`;

  message.textContent = messageText;

  chatWindow.append(message);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

$("#chat-form")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!needSupabase()) return;

  const form = event.currentTarget;
  const input = $("#chat-input");
  const chatWindow = $("#chat-window");

  if (!input || !chatWindow) {
    toast("AI chat elements could not be found.");
    return;
  }

  const message = input.value.trim();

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
          body: {
            message
          }
        }
      );

    if (error) throw error;

    if (!data?.reply) {
      throw new Error(
        "The AI function returned no reply. Check its deployment and logs."
      );
    }

    addChatMessage(data.reply, "assistant");

    setMessage($("#chat-message"), "");

  } catch (error) {
    console.error("AI assistant error:", error);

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

// ==================================================
// RESTORE LOGIN SESSION
// ==================================================

if (supabase) {
  refreshSession();

  supabase.auth.onAuthStateChange(
    (_event, session) => {
      currentUser = session?.user ?? null;
      updateAuthUI();
    }
  );
} else {
  updateAuthUI();

  console.info(
    "Palindroid preview mode. Check config.js to enable Supabase."
  );
}

// ==================================================
// FOOTER YEAR
// ==================================================

const year = $("#year");

if (year) {
  year.textContent = new Date().getFullYear();
}
