# Fridgie Field Assistant

Folder layout (keep exactly):
- public/  = the website files visitors can see (index.html, manifest.json, sw.js, icons)
- netlify/functions/chat/chat.js and netlify/functions/chat/prompt.js = server code (both inside the chat folder). NOT public. Your instructions and knowledge base live in prompt.js.
- netlify.toml = settings (publishes the public folder, routes /api/chat to the function)

Netlify environment variables (Project configuration > Environment variables):
- ANTHROPIC_API_KEY (secret), INVITE_CODE, and optionally MODEL

Debug: open your site in a phone browser with ?debug=1 on the end of the address. Replies then end with a debug line. The installed app never shows it.
