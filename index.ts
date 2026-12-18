import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY")!;
const OPENAI_MODEL = Deno.env.get("OPENAI_MODEL") || "gpt-4.1-mini";
const OWNER_EMAIL = (Deno.env.get("PALINDROID_OWNER_EMAIL") || "").trim().toLowerCase();
const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const recentRequests = new Map<string, { count: number; resetAt: number }>();
const ALLOWED_SERVICES = new Set([
  "Business website", "Online store", "Portfolio website", "Landing page", "Custom project",
]);
const ALLOWED_STATUSES = new Set(["received", "reviewing", "in_progress", "completed", "cancelled"]);
const ALLOWED_BUDGETS = new Set([
  "Not sure yet", "Under ₹10,000", "₹10,000–₹25,000", "₹25,000–₹50,000", "₹50,000+",
]);
const ALLOWED_TIMELINES = new Set([
  "Flexible", "Within 2–4 weeks", "Within 1–2 months", "More than 2 months",
]);

type User = { id: string; email?: string } | null;
type Proposal = { title: string; summary: string; buttonLabel: string; action: string; payload: Record<string, unknown> };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function estimate(input: Record<string, unknown>) {
  const pages = Math.max(1, Math.min(50, Number(input.pages || 1)));
  const advanced = ["onlineStore", "accounts", "booking", "payments", "database", "integrations"]
    .some((key) => input[key] === true);
  const informationOnly = input.informationOnly === true;
  if (informationOnly && pages === 1 && !advanced) {
    return { kind: "estimate", amount: 20, tier: "Information-only", reason: "One simple information page without advanced features." };
  }
  if (advanced || pages >= 7) {
    return { kind: "estimate", amount: 200, tier: "Premium", reason: "Seven or more pages or an advanced feature is included." };
  }
  if (pages >= 4) {
    return { kind: "estimate", amount: 100, tier: "Standard", reason: "A website with four to six pages." };
  }
  return { kind: "estimate", amount: 50, tier: "Basic", reason: "A website with up to three pages." };
}

async function identifyUser(request: Request): Promise<User> {
  const header = request.headers.get("Authorization") || "";
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email || undefined };
}

function isOwner(user: User) {
  return !!user?.email && !!OWNER_EMAIL && user.email.toLowerCase() === OWNER_EMAIL;
}

function cleanProject(input: Record<string, unknown>) {
  const projectName = String(input.project_name || "").trim().slice(0, 90);
  const details = String(input.details || "").trim().slice(0, 3000);
  const service = String(input.service_type || "Custom project");
  const budget = String(input.budget || "Not sure yet");
  const timeline = String(input.timeline || "Flexible");
  if (projectName.length < 3) throw new Error("Please provide a project name with at least 3 characters.");
  if (details.length < 5) throw new Error("Please provide at least a short project description.");
  if (!ALLOWED_SERVICES.has(service)) throw new Error("Please choose a valid Palindroid service.");
  if (!ALLOWED_BUDGETS.has(budget)) throw new Error("Please choose a valid budget range.");
  if (!ALLOWED_TIMELINES.has(timeline)) throw new Error("Please choose a valid timeline.");
  return { project_name: projectName, service_type: service, budget, timeline, details };
}

async function executeAction(action: string, payload: Record<string, unknown>, user: User) {
  if (action === "submit_project_request") {
    const clean = cleanProject(payload);
    const row = { ...clean, user_id: user?.id || null };
    const { data, error } = await db.from("project_requests")
      .insert(row)
      .select("id, project_name, service_type, status, created_at")
      .single();
    if (error) throw new Error(`Could not submit the request: ${error.message}`);
    return { success: true, reply: "Your project enquiry has been submitted to Palindroid.", record: data };
  }

  if (action === "update_enquiry_status") {
    if (!isOwner(user)) throw new Error("Only the Palindroid site owner can update enquiry statuses.");
    const id = String(payload.id || "");
    const status = String(payload.status || "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("The enquiry ID is not valid.");
    if (!ALLOWED_STATUSES.has(status)) throw new Error("Choose a supported status: received, reviewing, in progress, completed, or cancelled.");
    const { data, error } = await db.from("project_requests")
      .update({ status })
      .eq("id", id)
      .select("id, project_name, status")
      .maybeSingle();
    if (error) throw new Error(`Could not update the enquiry: ${error.message}`);
    if (!data) throw new Error("No enquiry with that ID was found.");
    return { success: true, reply: `The enquiry status for “${data.project_name}” is now ${String(data.status).replaceAll("_", " ")}.`, record: data };
  }

  throw new Error("That action is not available.");
}

const tools = [
  {
    type: "function", function: {
      name: "calculate_estimate", description: "Calculate the Palindroid starting estimate using the fixed price rules. Call when the visitor asks for a price or describes page count/features.",
      parameters: { type: "object", properties: {
        pages: { type: "integer", minimum: 1, maximum: 50 }, informationOnly: { type: "boolean" }, onlineStore: { type: "boolean" }, accounts: { type: "boolean" }, booking: { type: "boolean" }, payments: { type: "boolean" }, database: { type: "boolean" }, integrations: { type: "boolean" },
      }, required: ["pages", "informationOnly", "onlineStore", "accounts", "booking", "payments", "database", "integrations"], additionalProperties: false },
    },
  },
  {
    type: "function", function: {
      name: "draft_project_request", description: "Prepare a project enquiry for the visitor to review. Never submit it now; the visitor must click the approval button.",
      parameters: { type: "object", properties: {
        project_name: { type: "string" }, service_type: { type: "string", enum: [...ALLOWED_SERVICES] }, budget: { type: "string", enum: [...ALLOWED_BUDGETS] }, timeline: { type: "string", enum: [...ALLOWED_TIMELINES] }, details: { type: "string" },
      }, required: ["project_name", "service_type", "budget", "timeline", "details"], additionalProperties: false },
    },
  },
  {
    type: "function", function: {
      name: "get_my_projects", description: "Read project requests belonging to the currently signed-in customer. Requires sign-in.",
      parameters: { type: "object", properties: {}, required: [], additionalProperties: false },
    },
  },
  {
    type: "function", function: {
      name: "get_admin_enquiries", description: "Read recent enquiries for the Palindroid site owner only. Requires owner authorization.",
      parameters: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 30 } }, required: ["limit"], additionalProperties: false },
    },
  },
  {
    type: "function", function: {
      name: "draft_status_update", description: "Prepare an enquiry status update for the Palindroid owner to review. Never update the database until the owner clicks approval.",
      parameters: { type: "object", properties: { id: { type: "string" }, status: { type: "string", enum: [...ALLOWED_STATUSES] } }, required: ["id", "status"], additionalProperties: false },
    },
  },
  {
    type: "function", function: {
      name: "prepare_website_blueprint", description: "Prepare a website blueprint with page list, features, visual direction, homepage copy and build notes. This does not publish or deploy a site.",
      parameters: { type: "object", properties: {
        websiteName: { type: "string" }, purpose: { type: "string" }, audience: { type: "string" }, pages: { type: "array", items: { type: "string" } }, features: { type: "array", items: { type: "string" } }, visualDirection: { type: "string" }, homepageCopy: { type: "string" }, buildNotes: { type: "string" },
      }, required: ["websiteName", "purpose", "audience", "pages", "features", "visualDirection", "homepageCopy", "buildNotes"], additionalProperties: false },
    },
  },
];

async function runTool(name: string, args: Record<string, unknown>, user: User) {
  if (name === "calculate_estimate") return estimate(args);

  if (name === "draft_project_request") {
    const payload = cleanProject(args);
    const fullPayload = { ...payload };
    return {
      proposal: {
        title: "Review your project enquiry",
        summary: `${payload.project_name} · ${payload.service_type} · ${payload.budget} · ${payload.timeline}. Nothing is submitted until you approve.`,
        buttonLabel: "Approve & submit enquiry",
        action: "submit_project_request",
        payload: fullPayload,
      } satisfies Proposal,
    };
  }

  if (name === "get_my_projects") {
    if (!user) throw new Error("Please sign in to see projects linked to your account.");
    const { data, error } = await db.from("project_requests")
      .select("id, project_name, service_type, status, created_at, budget, timeline")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw new Error(`Could not load your projects: ${error.message}`);
    return { kind: "projects", items: data || [] };
  }

  if (name === "get_admin_enquiries") {
    if (!isOwner(user)) throw new Error("Enquiry administration is available only to the Palindroid site owner.");
    const limit = Math.max(1, Math.min(30, Number(args.limit || 15)));
    const { data, error } = await db.from("project_requests")
      .select("id, project_name, service_type, status, created_at, budget, timeline, details, user_id")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(`Could not load enquiries: ${error.message}`);
    return { kind: "enquiries", items: data || [] };
  }

  if (name === "draft_status_update") {
    if (!isOwner(user)) throw new Error("Only the Palindroid site owner can update enquiry statuses.");
    const id = String(args.id || "");
    const status = String(args.status || "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Please provide the enquiry ID shown in the enquiries list.");
    if (!ALLOWED_STATUSES.has(status)) throw new Error("That status is not supported.");
    const { data, error } = await db.from("project_requests").select("id, project_name, status").eq("id", id).maybeSingle();
    if (error) throw new Error(`Could not find that enquiry: ${error.message}`);
    if (!data) throw new Error("No enquiry with that ID was found.");
    return {
      proposal: {
        title: "Approve enquiry status update",
        summary: `${data.project_name}: ${String(data.status || "received").replaceAll("_", " ")} → ${status.replaceAll("_", " ")}.`,
        buttonLabel: "Approve status update",
        action: "update_enquiry_status",
        payload: { id, status },
      } satisfies Proposal,
    };
  }

  if (name === "prepare_website_blueprint") return { kind: "blueprint", blueprint: args };
  throw new Error("Unknown assistant action.");
}

async function openAI(messages: unknown[]) {
  if (!OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is missing from Supabase Edge Function secrets.");
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: OPENAI_MODEL, messages, tools, tool_choice: "auto", temperature: 0.3 }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result?.error?.message || `OpenAI returned HTTP ${response.status}.`);
  return result.choices?.[0]?.message;
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    if (!SUPABASE_URL || !SERVICE_ROLE_KEY) throw new Error("Supabase server environment is missing required values.");
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const now = Date.now();
    const limit = recentRequests.get(ip);
    if (limit && limit.resetAt > now && limit.count >= 30) return json({ error: "Too many requests. Please try again in a minute." }, 429);
    if (!limit || limit.resetAt <= now) recentRequests.set(ip, { count: 1, resetAt: now + 60_000 });
    else limit.count++;

    const body = await request.json();
    const user = await identifyUser(request);

    if (body.mode === "execute") {
      const action = String(body.action || "");
      const payload = body.payload && typeof body.payload === "object" ? body.payload as Record<string, unknown> : {};
      const result = await executeAction(action, payload, user);
      return json(result);
    }

    if (body.mode !== "chat") return json({ error: "Unsupported request mode." }, 400);
    const message = String(body.message || "").trim();
    if (!message || message.length > 1200) return json({ error: "Write a message of 1–1200 characters." }, 400);

    const suppliedHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const history = suppliedHistory
      .filter((item: any) => item && ["user", "assistant"].includes(item.role) && typeof item.content === "string")
      .map((item: any) => ({ role: item.role, content: item.content.slice(0, 1200) }));
    // Avoid duplicating the latest message if the client already included it in history.
    if (!history.length || history[history.length - 1].content !== message) history.push({ role: "user", content: message });

    const system = `You are Palindroid Assist, the action-taking website project assistant for Palindroid. You help visitors plan websites, understand the four starting price tiers, create project enquiries, and help signed-in customers or the owner manage project records.\n\nActions and safeguards:\n- Use calculate_estimate when pricing is relevant. Rules: ₹20 for one simple information-only page; ₹50 for up to 3 pages; ₹100 for 4–6 pages; ₹200 for 7+ pages OR any advanced feature (online store, accounts, booking, payments, database, integrations). These are starting estimates, not invoices or payments.\n- Use draft_project_request only after you have enough details. The tool prepares an enquiry preview; clearly tell the visitor it is not submitted until they press the approval button. Never claim it was submitted before approval. Guests may submit an enquiry; signed-in enquiries are linked to their account.\n- Use get_my_projects when a signed-in customer asks to track their projects. Never reveal another customer's projects.\n- Use get_admin_enquiries and draft_status_update only for the configured site-owner account. Never reveal administration information to visitors/customers.\n- Use prepare_website_blueprint when asked to prepare/design a website. Produce a useful page structure, features, style direction, homepage copy and build notes. This tool prepares a blueprint only; it does not publish/deploy a website or edit GitHub.\n- Never ask for passwords, payment-card numbers, API keys, or secrets. Never charge money, send emails, delete records, or promise a project quote is final.\n- When an action requires confirmation, make the action summary clear and let the interface show its approval button. Be transparent about what has and has not been done.\n- Be concise, friendly, and ask only for missing details needed for the chosen action.`;

    let messages: any[] = [{ role: "system", content: system }, ...history];
    const proposals: Proposal[] = [];
    const dataResults: any[] = [];
    let reply = "";

    for (let iteration = 0; iteration < 3; iteration++) {
      const assistantMessage = await openAI(messages);
      if (!assistantMessage) throw new Error("The AI service returned an empty response.");
      messages.push(assistantMessage);
      const calls = assistantMessage.tool_calls || [];
      if (!calls.length) {
        reply = assistantMessage.content || "I am ready to help with your Palindroid project.";
        break;
      }
      for (const call of calls) {
        let args: Record<string, unknown> = {};
        try { args = JSON.parse(call.function.arguments || "{}"); } catch { throw new Error("The assistant prepared invalid action data. Please try again."); }
        let output: unknown;
        try {
          output = await runTool(call.function.name, args, user);
          if ((output as any)?.proposal) proposals.push((output as any).proposal);
          if ((output as any)?.kind) dataResults.push(output);
        } catch (error) {
          output = { error: error instanceof Error ? error.message : "Action could not be prepared." };
        }
        messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(output) });
      }
    }

    if (!reply) {
      const last = messages[messages.length - 1];
      reply = typeof last?.content === "string" ? last.content : "I prepared the next step. Please review the details below.";
    }

    return json({ reply, proposals, data: dataResults[0] || null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    console.error("Palindroid agent error:", message);
    return json({ error: message }, 400);
  }
});
