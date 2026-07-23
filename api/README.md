# Secure Gemini adapter

The browser calls `POST /api/ai-plan` with JSON:

```json
{
  "request": "I am traveling with no equipment",
  "profile": {
    "age": 74,
    "height": "6'1\"",
    "weight": 227,
    "goalWeight": 217,
    "dailyWalkingMiles": 4
  }
}
```

The endpoint must return `{ "suggestion": "..." }`.

## Security requirement

Never put a Gemini API key in `app.js`, HTML, Git history, or a client-side environment variable. Deploy this endpoint on a serverless host and store the replacement key there as a secret named `GEMINI_API_KEY`. Restrict the key to the required API and configure billing limits. GitHub Pages cannot execute this endpoint.

The previously shared key must be revoked before creating the server secret.
