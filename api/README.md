# Secure AI adapter

The browser calls the Cloudflare Worker route `/api/ai-plan`. Supported actions are:

```json
{
  "action": "adapt_plan",
  "request": "I am traveling with no equipment",
  "context": {}
}
```

- `adapt_plan`: returns a structured revised workout, nutrition strategy, and safety note.
- `estimate_food`: accepts `description` and returns estimated calories and macros.
- `motivate`: returns a short original motivational message based on recent progress.

The production implementation lives in `worker.js` and is deployed as `jm-fitness-ai`. It tries Gemini first when `GEMINI_API_KEY` is valid, then falls back to the Cloudflare `AI` binding using `@cf/meta/llama-3.1-8b-instruct`. Responses include a `provider` field.

## Security requirements

Never put an AI key in `app.js`, HTML, Git history, or a client-side environment variable. Store Gemini as the encrypted Worker secret `GEMINI_API_KEY`. Browser access is restricted to the published GitHub Pages origin. AI nutrition values are approximate and the app leaves them editable before saving.
