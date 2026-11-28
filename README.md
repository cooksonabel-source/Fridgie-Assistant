# Fridgie Field Assistant: setup

1. Edit `netlify/functions/chat/prompt.mjs`: paste your own knowledge base where marked. It runs on the server only, so visitors can't read it.
2. Put this folder in a new GitHub repo (upload the files, keeping the folder structure).
3. In Netlify: Add new project > Import from Git > pick the repo. No build command needed.
4. Site settings > Environment variables, add:
   - INVITE_CODE = a code you give to testers (required)
   - MODEL = optional, to change the model (default claude-sonnet-5-5)
   - ANTHROPIC_API_KEY = optional. By default the assistant runs through Netlify AI Gateway and is billed to your Netlify credits, so no key is needed. Set this only if you want to use your own Anthropic account instead.
5. Trigger a redeploy, open the site on your phone, enter the code.
6. iPhone: Safari > Share > Add to Home Screen. Android: Chrome menu > Install app.

Notes:
- Replies must finish within the function time limit. Replies are capped at 700 tokens to help; if you see timeouts, check Netlify's current limits.
- The per-IP daily limit is best effort. Your real cost control is your Netlify credit usage (or the spend limit in your Anthropic account if you use your own key).
- Test thoroughly and have a qualified tech review your knowledge base before real use.
