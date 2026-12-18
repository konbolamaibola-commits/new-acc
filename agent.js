import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Palindroid Assist Agent bridge.
// This capture-phase handler replaces the old chat submit handler without
// modifying app.js. Add this module AFTER app.js in index.html.

const form = document.querySelector("#chat-form");
const input = document.querySelector("#chat-input");
const chatWindow = document.querySelector("#chat-window");
const status = document.querySelector("#chat-message");

if (form && input && chatWindow && SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const history = [];
  let busy = false;

  function setStatus(message, isError = false) {
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("error", isError);
  }

  function addMessage(text, role = "assistant") {
    const node = document.createElement("div");
    node.className = `chat-bubble ${role === "user" ? "user-bubble" : "assistant-bubble"}`;
    node.textContent = String(text ?? "");
    chatWindow.append(node);
    chatWindow.scrollTop = chatWindow.scrollHeight;
    return node;
  }

  function addProposal(proposal) {
    if (!proposal || typeof proposal !== "object") return;
    const card = document.createElement("div");
    card.className = "chat-bubble assistant-bubble";

    const heading = document.createElement("strong");
    heading.textContent = proposal.title || "Action needs your approval";
    const summary = document.createElement("p");
    summary.textContent = proposal.summary || "Review this action before it is carried out.";
    const approve = document.createElement("button");
    approve.type = "button";
    approve.className = "button button-solid button-small";
    approve.textContent = proposal.buttonLabel || "Approve action";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "button button-quiet button-small";
    cancel.style.marginLeft = "8px";
    cancel.textContent = "Cancel";

    approve.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      approve.disabled = true;
      cancel.disabled = true;
      approve.textContent = "Working…";
      setStatus("Carrying out the approved action…");
      try {
        const { data, error } = await supabase.functions.invoke("palindroid-agent", {
          body: {
            mode: "execute",
            action: proposal.action,
            payload: proposal.payload
          }
        });
        if (error) throw error;
        if (!data?.success) throw new Error(data?.error || "The action could not be completed.");
        addMessage(data.reply || "Done. The approved action was completed.", "assistant");
        card.remove();
        if (data.record?.id) {
          addMessage(`Reference: ${data.record.id}`, "assistant");
        }
        setStatus("");
      } catch (error) {
        approve.disabled = false;
        cancel.disabled = false;
        approve.textContent = proposal.buttonLabel || "Try approval again";
        setStatus(error.message || "Action failed. Please try again.", true);
      } finally {
        busy = false;
      }
    });

    cancel.addEventListener("click", () => {
      card.remove();
      addMessage("No action was taken.", "assistant");
    });

    card.append(heading, summary, approve, cancel);
    chatWindow.append(card);
    chatWindow.scrollTop = chatWindow.scrollHeight;
  }

  function renderData(data) {
    if (!data || typeof data !== "object") return;
    if (data.kind === "projects" || data.kind === "enquiries") {
      const items = Array.isArray(data.items) ? data.items : [];
      if (!items.length) {
        addMessage(data.kind === "projects" ? "I couldn't find any projects linked to your account." : "There are no enquiries to show.");
        return;
      }
      const rows = items.slice(0, 20).map((item, index) => {
        const name = item.project_name || "Untitled project";
        const statusText = String(item.status || "received").replaceAll("_", " ");
        const service = item.service_type ? ` · ${item.service_type}` : "";
        return `${index + 1}. ${name}${service} — ${statusText} (ID: ${item.id})`;
      });
      addMessage(`${data.kind === "projects" ? "Your projects" : "Recent enquiries"}:\n${rows.join("\n")}`);
    } else if (data.kind === "estimate") {
      addMessage(`Estimate: ₹${data.amount}. ${data.tier}. ${data.reason}`);
    } else if (data.kind === "blueprint" && data.blueprint) {
      const b = data.blueprint;
      const lines = [
        `Website blueprint: ${b.websiteName || "New website"}`,
        `Purpose: ${b.purpose || "Not specified"}`,
        `Audience: ${b.audience || "Not specified"}`,
        `Pages: ${(b.pages || []).join(", ")}`,
        `Features: ${(b.features || []).join(", ")}`,
        `Visual direction: ${b.visualDirection || "Not specified"}`,
        b.homepageCopy ? `Homepage copy:\n${b.homepageCopy}` : "",
        b.buildNotes ? `Build notes:\n${b.buildNotes}` : ""
      ].filter(Boolean);
      addMessage(lines.join("\n"));
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (busy) return;
    const message = input.value.trim();
    if (!message) return;

    busy = true;
    const send = form.querySelector('button[type="submit"], button');
    if (send) send.disabled = true;
    addMessage(message, "user");
    input.value = "";
    history.push({ role: "user", content: message });
    setStatus("Palindroid Assist is planning what to do…");

    try {
      const { data, error } = await supabase.functions.invoke("palindroid-agent", {
        body: { mode: "chat", message, history: history.slice(-10) }
      });
      if (error) throw error;
      if (!data?.reply) throw new Error(data?.error || "The agent returned no reply.");
      addMessage(data.reply, "assistant");
      history.push({ role: "assistant", content: data.reply });
      if (data.data) renderData(data.data);
      if (Array.isArray(data.proposals)) data.proposals.forEach(addProposal);
      else if (data.proposal) addProposal(data.proposal);
      setStatus("");
    } catch (error) {
      console.error("Palindroid agent error:", error);
      setStatus(error.message || "Could not reach Palindroid Assist.", true);
      addMessage("I couldn't complete that request. Please check the agent deployment and try again.");
    } finally {
      busy = false;
      if (send) send.disabled = false;
      input.focus();
    }
  }, true);
}
