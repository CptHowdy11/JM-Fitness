const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff"
};
const APP_ORIGIN = "https://cpthowdy11.github.io";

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

async function handlePlanRequest(request, env) {
  const origin = request.headers.get("Origin") || "";
  if (request.method === "OPTIONS") {
    if (origin !== APP_ORIGIN) return json({ error: "Origin not allowed." }, 403);
    return new Response(null, { status: 204, headers: responseHeaders(origin) });
  }
  if (request.method !== "POST") {
    return json({ error: "Method not allowed." }, 405, origin);
  }
  if (origin !== APP_ORIGIN) {
    return json({ error: "Cross-origin requests are not allowed." }, 403);
  }
  if (!request.headers.get("Content-Type")?.toLowerCase().includes("application/json")) {
    return json({ error: "Expected JSON." }, 415, origin);
  }

  const declaredLength = Number(request.headers.get("Content-Length") || 0);
  if (declaredLength > 4_096) {
    return json({ error: "Request is too large." }, 413, origin);
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return json({ error: "Invalid JSON." }, 400, origin);
  }

  const circumstances = typeof input?.request === "string" ? input.request.trim() : "";
  if (!circumstances || circumstances.length > 500) {
    return json({ error: "Describe the circumstances in 1-500 characters." }, 400, origin);
  }
  if (!env.GEMINI_API_KEY) {
    console.error(JSON.stringify({ event: "configuration_error", binding: "GEMINI_API_KEY" }));
    return json({ error: "AI service is not configured." }, 503, origin);
  }

  const prompt = [
    "You are adapting one day of a conservative fitness and nutrition plan for an active 74-year-old man.",
    "Profile: 6 feet 1 inch, 227 lb, goal 217 lb, normally walks 4 miles daily, can do 40 push-ups, no reported major physical limitations.",
    "Normal nutrition target: about 2,300 calories and 100-130 g protein.",
    "Normal strength plan includes push-ups, rows, squats, step-ups or reverse lunges, hip hinges, overhead presses, calf raises, planks, and supported balance.",
    `Today's circumstances: ${circumstances}`,
    "Give a practical one-day alternative only. Include: exercise, meals or food strategy, and one safety note.",
    "Keep it under 250 words. Do not diagnose, prescribe medication, recommend supplements, or override medical care.",
    "If the circumstances mention chest pain, fainting, sudden weakness, severe shortness of breath, or an acute injury, advise stopping exercise and seeking appropriate medical care."
  ].join("\n");

  const geminiResponse = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 500
        }
      })
    }
  );

  if (!geminiResponse.ok) {
    console.error(JSON.stringify({
      event: "gemini_error",
      status: geminiResponse.status
    }));
    return json({ error: "Gemini could not create an alternative right now." }, 502, origin);
  }

  const data = await geminiResponse.json();
  const suggestion = data?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();

  if (!suggestion) {
    return json({ error: "Gemini returned an empty suggestion." }, 502, origin);
  }

  return json({ suggestion }, 200, origin);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/ai-plan") {
      try {
        return await handlePlanRequest(request, env);
      } catch (error) {
        console.error(JSON.stringify({
          event: "unhandled_error",
          message: error instanceof Error ? error.message : "Unknown error"
        }));
        return json({ error: "The AI service encountered an unexpected error." }, 500, request.headers.get("Origin") || "");
      }
    }
    return json({ error: "Not found." }, 404);
  }
};
