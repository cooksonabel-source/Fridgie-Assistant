# Fridgie Field Assistant: setup

1. Edit `netlify/functions/prompt.js`: paste your own knowledge base where marked.
2. Put this folder in a new GitHub repo (upload the files, keeping the folder structure).
3. In Netlify: Add new project > Import from Git > pick the repo. No build command needed.
4. Site settings > Environment variables, add (mark the key as secret):
   - ANTHROPIC_API_KEY = your key from console.anthropic.com (set a monthly spend limit there)
   - INVITE_CODE = a code you give to testers
   - MODEL = optional, to change the model (default claude-sonnet-5-5)
5. Trigger a redeploy, open the site on your phone, enter the code.
6. iPhone: Safari > Share > Add to Home Screen. Android: Chrome menu > Install app.

Notes:
- Replies must finish within the function time limit (about 10 s on free plans). Replies are capped at 700 tokens to help; if you see timeouts, check Netlify's current limits.
- The per-IP daily limit is best effort. Your real cost control is the spend limit in your API account.
- Test thoroughly and have a qualified tech review your knowledge base before real use.
