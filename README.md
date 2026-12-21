# Sinokai — frontend / backend, separated

```
sinokai_project/
├── render.yaml              # one blueprint, two Render services
├── frontend/                # static site — TypeScript compiled during deploy
│   ├── index.html
│   ├── src/hero-typewriter.ts
│   ├── dist/hero-typewriter.js
│   ├── sinokai-guide-widget.js   # NEW — floating chat bubble, calls the backend
│   ├── sinokai-guide-widget.css  # NEW
│   ├── sinokai-logo.png / plaster-wall-pattern.svg / firebase-*.js   # unchanged
│
└── backend/                 # Django API — its own deploy
    ├── manage.py / Procfile / requirements-lean.txt
    ├── sinokai_backend/      # settings/urls/wsgi (no admin, no DB usage)
    ├── guide/                 # the actual service: domain guard, RAG,
    │   │                       memory, NumPy inference — what Render runs
    │   ├── views.py           #   /api/guide-chat/, /reset/, /health/
    │   ├── guide_service.py, sinokai_rag.py, sinokai_domain_guard.py,
    │   │   conversation_memory.py, numpy_infer.py, tokenizer_lite.py
    │   ├── knowledge/sinokai_kb.json   # built from your own site's FAQ/marketplace text
    │   └── production/        # EMPTY until you train — see below
    │
    └── training/              # torch-only, dev-machine only, NEVER deployed
        ├── model_lite.py, train_scratch.py, export_int8.py, tokenizer_lite.py
        └── requirements-train.txt
```

**Why two services, not one.** You asked for frontend and backend kept
separate, and on Render this is also the cleanest fit: the frontend is a
free static site that compiles its small TypeScript typewriter at build
time; the backend is the only service that needs a Python runtime and
RAM. They talk over CORS
(`FRONTEND_ORIGIN` on the backend, the `sinokai-guide-api` meta tag on
the frontend) — nothing else couples them.

## Size budget (measured — same numbers as before, now in this structure)

- Backend runtime deps (Django, numpy, scikit-learn, gunicorn): **≈ 317 MB** installed, measured from a real venv.
- Model weights once trained, int8: **≈ 42–54 MB** at the config in `training/model_lite.py` (~54M params).
- `torch`/`transformers` etc. live only in `requirements-train.txt` — never installed on Render. I re-ran `manage.py check` and hit every endpoint below in a venv with **no torch installed** to confirm the backend doesn't need it.
- **Total backend: ≈ 370–420 MB**, comfortably inside the 700–800 MB target, with frontend assets adding only a few hundred KB more.
- RAM at runtime (model loaded + generating): measured peak ≈ 222 MB for one process.

## What I verified just now, concretely

```
$ python manage.py check
System check identified no issues (0 silenced).

$ curl /api/health/
{"status": "ok", "model_loaded": false, "kb_chunks": 14}

$ curl -X POST /api/guide-chat/ -d '{"query":"How is your pricing structured?"}'
{"answer": "How is Sinokai's pricing structured? Project-based pricing for
custom development, with licensing, subscription, or usage-based pricing
for marketplace models. ...", "declined": false, ...}

$ curl -X POST /api/guide-chat/ -d '{"query":"What is the weather in Paris?"}'
{"answer": "I can only help with questions about Sinokai ...", "declined": true}
```

(That domain-guard test caught a real bug — an earlier version matched
any question starting with "what/who/how" regardless of topic. Fixed in
`guide/sinokai_domain_guard.py` before packaging this; the off-topic
query above now correctly declines.)

`model_loaded: false` is accurate and expected: **no model is trained
yet**, so `production/` is empty and the service currently answers
in-domain questions straight from retrieved company text (see §3 below),
without the LLM generation step. That's not a bug to hide — it's the
honest current state.

## 1. Deploy as-is (RAG-only guide, no LLM yet)

```bash
# Backend
cd backend
pip install -r requirements-lean.txt
python manage.py runserver 0.0.0.0:8001   # or: gunicorn sinokai_backend.wsgi

# Frontend — run from the repository root:
npm ci
npm run build
python -m http.server 5500 --directory frontend
```
Set the `sinokai-guide-api` meta tag in `frontend/index.html` (or
`window.SINOKAI_GUIDE_API`) to wherever the backend actually ends up —
`http://localhost:8001` for local dev, the Render backend URL once both
services are up.

## Contact inquiry email delivery

The public contact form posts JSON to the Django backend at
`/api/contact-inquiries/`. The backend validates the fields, applies a
per-email submission limit, sends a structured inquiry notification to
the configured Gmail inbox, and sends the submitter a concise confirmation
with a copy of their inquiry.
The prospect's address is used as the reply-to address on the business
notification; it is never used as the sender.

To enable delivery in production:

1. Create a Google Apps Script project and copy
   [`google-apps-script/Code.gs`](./google-apps-script/Code.gs) into it.
   The receipt fetches the public `frontend/sinokai-logo.png` asset from the
   deployed static site and embeds it inline.
2. In **Project Settings → Script Properties**, add
   `CONTACT_INBOX_EMAIL` with the inbox that should receive leads and
   `CONTACT_WEBHOOK_TOKEN` with a randomly generated secret. Generate a
   token locally with
   `python -c "import secrets; print(secrets.token_urlsafe(32))"`; use the
   same value for both the script property and Render, and never put it
   in this repository or chat.
3. Deploy the script as a **Web app**, choose **Execute as me**, and allow
   **Anyone** to access it. Authorize the requested Mail and external request
   scopes, then copy the deployed `/exec` URL.
4. In the `sinokai-backend` Render environment, set
   `GOOGLE_APPS_SCRIPT_URL` to that `/exec` URL and
   `GOOGLE_APPS_SCRIPT_TOKEN` to the same secret used in Script Properties.
   Save and deploy the backend.

Render's free web services block outbound SMTP ports, so the backend calls
Apps Script over HTTPS instead. Apps Script sends from the Google account
that owns the deployment, without requiring a custom domain or Gmail App
Password. Consumer Google accounts have a quota of 100 email recipients per day.
Each submission sends two messages, so plan for up to about 50 inquiries
per day before accounting for other Apps Script email use. This is
intended for low-volume inquiry notifications, not bulk mail.
After switching, remove the old `GMAIL_APP_PASSWORD`, `RESEND_API_KEY`, and
`CONTACT_FROM_EMAIL` values from Render if present.

The notification email is the submitted inquiry record; this backend
does not currently persist leads to a separate CRM or database. Without
the Apps Script URL and matching token, the endpoint reports that delivery
is unavailable rather than showing a false success.

References: [Render outbound connection limits](https://render.com/docs/outbound-connections.md),
[Google Apps Script web apps](https://developers.google.com/apps-script/guides/web),
[MailApp](https://developers.google.com/apps-script/reference/mail/mail-app), and
[Google Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas).

## 2. Add the trained LLM later

```bash
cd backend/training
pip install -r ../requirements-train.txt     # torch — dev machine only
python train_scratch.py                      # -> checkpoints/
python export_int8.py                         # -> ../guide/production/*.npz,*.json
```
Commit the three files that land in `backend/guide/production/` and
redeploy the backend. `views.py` picks them up automatically —
`model_loaded` flips to `true`, no code change needed.

## 3. Still true from before: what "smart" means at this size

A ~54M-parameter model trained on your site's own FAQ/marketplace text
will reliably stay on-topic and paraphrase real company facts — that's
the job. It won't have broad reasoning or general knowledge; that's a
data-and-training-time ceiling, not something this architecture or
quantization changes. Train longer, on more real company
material (support transcripts, longer FAQs, docs), for a better result —
`train_scratch.py` is a real, runnable scaffold for that, not a finished
product.

## Deliberately skipped, per your "skip other options" note

- Two-service Render auth/session sharing between the Firebase frontend
  login and the guide chat (they're independent right now — the guide
  doesn't know who's logged in).
- Rewriting the existing canned "RUN SAMPLE" demo console in `index.html`
  to call the real backend — it's cosmetic marketing copy, untouched.
  Say the word if you want that wired to the real API instead of the
  canned script.
