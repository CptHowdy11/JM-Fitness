const APP_ORIGIN = "https://cpthowdy11.github.io";
const WORKERS_AI_MODEL = "@cf/meta/llama-3.1-8b-instruct";
const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff"
};

function responseHeaders(origin) {
  return {
    ...JSON_HEADERS,
    ...(origin === APP_ORIGIN ? {
      "Access-Control-Allow-Origin": APP_ORIGIN,
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Vary": "Origin"
    } : {})
  };
}

function json(body, status = 200, origin = "") {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders(origin) });
}

function cleanJson(text) {
  const cleaned = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

async function runGemini(env, prompt) {
  if (!env.GEMINI_API_KEY) return null;
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1200,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingBudget: 0 }
        }
      })
    }
  );
  if (!response.ok) {
    console.warn(JSON.stringify({ event: "gemini_fallback", status: response.status }));
    return null;
  }
  const data = await response.json();
  return data?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim() || null;
}

async function runWorkersAI(env, prompt) {
  if (!env.AI) return null;
  const result = await env.AI.run(WORKERS_AI_MODEL, {
    messages: [
      { role: "system", content: "Return only valid JSON. Do not wrap it in Markdown." },
      { role: "user", content: prompt }
    ],
    temperature: 0.3,
    max_tokens: 700
  });
  return typeof result === "string" ? result : result?.response || null;
}

async function generateJson(env, prompt) {
  const geminiText = await runGemini(env, prompt);
  if (geminiText) {
    try {
      return { data: cleanJson(geminiText), provider: "gemini" };
    } catch {
      console.warn(JSON.stringify({ event: "gemini_invalid_json" }));
    }
  }
  const workersText = await runWorkersAI(env, prompt);
  if (!workersText) throw new Error("No AI provider is available.");
  return { data: cleanJson(workersText), provider: "workers-ai" };
}

function profilePrompt() {
  return [
    "User profile: active 74-year-old man, 6 feet 1 inch, currently about 227 lb, goal 217 lb.",
    "He normally walks 4 miles daily, can do 40 push-ups, and reports no major physical limitations.",
    "Normal nutrition target: about 2,300 calories and 100-130 g protein.",
    "Never diagnose, prescribe medication, recommend supplements, or override medical care.",
    "For chest pain, fainting, sudden weakness, severe shortness of breath, or acute injury, advise stopping exercise and seeking appropriate medical care."
  ].join("\n");
}

function adaptationPrompt(circumstances, context) {
  return [
    profilePrompt(),
    `Today's circumstances: ${circumstances}`,
    `Recorded journey context: ${JSON.stringify(context || {})}`,
    "Use recorded weights, completed exercises, sets, repetitions, resistance, food totals, and workout frequency to judge current capacity and progress.",
    "Do not prescribe a beginner session when the logs demonstrate greater capacity, and do not make a large difficulty jump beyond recent training.",
    "Progress or reduce volume conservatively. Account for the normal four-mile walk so it is not counted as a new training challenge.",
    "Create a practical one-day alternative based on time, location, equipment, and recovery.",
    "Return JSON with this exact shape:",
    '{"summary":"short explanation","workoutName":"name","workout":[{"name":"exercise","sets":2,"reps":10,"weight":0}],"nutrition":"food strategy","safety":"one safety note"}',
    "Use 3-8 exercises. Sets and reps must be positive integers. Weight is pounds and may be 0 for bodyweight."
  ].join("\n");
}

function foodPrompt(description, context) {
  return [
    profilePrompt(),
    `Estimate the nutrition for this food entry: ${description}`,
    `Today's existing food totals and recent journey context: ${JSON.stringify(context || {})}`,
    "Use a typical portion implied by the description. If no portion is given, state the assumed portion in note.",
    "Return JSON with this exact shape:",
    '{"calories":0,"protein":0,"carbs":0,"fat":0,"confidence":"low|medium|high","note":"brief portion assumption"}',
    "All nutrient values must be non-negative numbers. This is an estimate, not a laboratory measurement."
  ].join("\n");
}

function motivationPrompt(context) {
  return [
    profilePrompt(),
    `Progress context: ${JSON.stringify(context || {})}`,
    "Write one original, encouraging fitness message under 24 words.",
    "Do not attribute it to a real person and do not use quotation marks.",
    'Return JSON exactly like {"message":"text"}.'
  ].join("\n");
}

function validateAdaptation(data) {
  if (!data || !Array.isArray(data.workout) || !data.workout.length) throw new Error("Invalid workout response.");
  const workout = data.workout.slice(0, 8).map((item) => ({
    name: String(item.name || "Exercise").slice(0, 60),
    sets: Math.max(1, Math.min(10, Math.round(Number(item.sets) || 1))),
    reps: Math.max(1, Math.min(100, Math.round(Number(item.reps) || 1))),
    weight: Math.max(0, Math.min(1000, Number(item.weight) || 0))
  }));
  return {
    summary: String(data.summary || "A practical alternative for today.").slice(0, 500),
    workoutName: String(data.workoutName || "Adapted daily plan").slice(0, 60),
    workout,
    nutrition: String(data.nutrition || "").slice(0, 500),
    safety: String(data.safety || "").slice(0, 300)
  };
}

function validateFood(data) {
  const number = (value, maximum) => Math.max(0, Math.min(maximum, Math.round((Number(value) || 0) * 10) / 10));
  return {
    calories: number(data?.calories, 10000),
    protein: number(data?.protein, 1000),
    carbs: number(data?.carbs, 1000),
    fat: number(data?.fat, 1000),
    confidence: ["low", "medium", "high"].includes(data?.confidence) ? data.confidence : "low",
    note: String(data?.note || "AI estimate; verify packaged foods against the label.").slice(0, 240)
  };
}

async function handleAIRequest(request, env) {
  const origin = request.headers.get("Origin") || "";
  if (request.method === "OPTIONS") {
    if (origin !== APP_ORIGIN) return json({ error: "Origin not allowed." }, 403);
    return new Response(null, { status: 204, headers: responseHeaders(origin) });
  }
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (origin !== APP_ORIGIN) return json({ error: "Cross-origin requests are not allowed." }, 403);
  if (!request.headers.get("Content-Type")?.toLowerCase().includes("application/json")) {
    return json({ error: "Expected JSON." }, 415, origin);
  }
  if (Number(request.headers.get("Content-Length") || 0) > 32_000) {
    return json({ error: "Request is too large." }, 413, origin);
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return json({ error: "Invalid JSON." }, 400, origin);
  }

  const action = String(input?.action || "adapt_plan");
  let generated;
  if (action === "adapt_plan") {
    const circumstances = String(input?.request || "").trim();
    if (!circumstances || circumstances.length > 500) {
      return json({ error: "Describe the circumstances in 1-500 characters." }, 400, origin);
    }
    generated = await generateJson(env, adaptationPrompt(circumstances, input.context));
    return json({ ...validateAdaptation(generated.data), provider: generated.provider }, 200, origin);
  }
  if (action === "estimate_food") {
    const description = String(input?.description || "").trim();
    if (!description || description.length > 160) {
      return json({ error: "Describe the food in 1-160 characters." }, 400, origin);
    }
    generated = await generateJson(env, foodPrompt(description, input.context));
    return json({ ...validateFood(generated.data), provider: generated.provider }, 200, origin);
  }
  if (action === "motivate") {
    generated = await generateJson(env, motivationPrompt(input.context));
    return json({ message: String(generated.data?.message || "").slice(0, 180), provider: generated.provider }, 200, origin);
  }
  return json({ error: "Unknown AI action." }, 400, origin);
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/ai-plan") return json({ error: "Not found." }, 404);
    try {
      return await handleAIRequest(request, env);
    } catch (error) {
      console.error(JSON.stringify({
        event: "ai_request_failed",
        message: error instanceof Error ? error.message : "Unknown error"
      }));
      return json({ error: "The AI service could not complete this request." }, 502, request.headers.get("Origin") || "");
    }
  }
};
