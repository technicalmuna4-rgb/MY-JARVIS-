/**
 * Connector catalog — 150+ apps Jarvis can link to.
 * `auth` tells the UI what a connection needs:
 *   oauth   → real OAuth flow supported by this app (Google), or via generic key
 *   apikey  → user pastes an API key / token
 *   none    → built-in, always available (Voice, Chat, Web, Files, Memory)
 *   local   → works through the browser (Clipboard, Share, Notifications)
 */

export type ConnectorKind = 'oauth' | 'apikey' | 'none' | 'local'

export type ConnectorDef = {
  id: string
  name: string
  category: string
  kind: ConnectorKind
  builtin?: boolean
  /** short hint shown in the connect dialog */
  hint?: string
}

const G = 'Google Workspace'
const P = 'Productivity'
const C = 'Communication'
const S = 'Social'
const D = 'Developer'
const ST = 'Storage'
const F = 'Finance'
const AI = 'AI & Models'
const CR = 'CRM & Sales'
const M = 'Media'
const H = 'Health & Life'

const list: [string, string, string, ConnectorKind?][] = [
  // ---------------- Google Workspace (real OAuth) ----------------
  ['gmail', 'Gmail', G, 'oauth'], ['google-calendar', 'Google Calendar', G, 'oauth'],
  ['google-drive', 'Google Drive', G, 'oauth'], ['google-docs', 'Google Docs', G, 'oauth'],
  ['google-sheets', 'Google Sheets', G, 'oauth'], ['google-slides', 'Google Slides', G, 'oauth'],
  ['google-meet', 'Google Meet', G, 'oauth'], ['google-contacts', 'Google Contacts', G, 'oauth'],
  ['google-tasks', 'Google Tasks', G, 'oauth'], ['google-keep', 'Google Keep', G, 'oauth'],
  ['google-forms', 'Google Forms', G, 'oauth'], ['google-photos', 'Google Photos', G, 'oauth'],
  ['youtube', 'YouTube', G, 'oauth'], ['google-maps', 'Google Maps', G, 'apikey'],
  ['google-analytics', 'Google Analytics', G, 'oauth'],
  // ---------------- Built-in (no setup at all) ----------------
  ['voice', 'Voice (STT + TTS)', 'Built-in', 'none'], ['chat', 'Chat', 'Built-in', 'none'],
  ['web', 'Web Search', 'Built-in', 'none'], ['files', 'Files', 'Built-in', 'none'],
  ['memory', 'Memory', 'Built-in', 'none'], ['workflows', 'Workflow Engine', 'Built-in', 'none'],
  ['agents', 'AI Agents', 'Built-in', 'none'], ['clipboard', 'Clipboard', 'Built-in', 'local'],
  ['notifications', 'Browser Notifications', 'Built-in', 'local'], ['share', 'Web Share', 'Built-in', 'local'],
  // ---------------- Productivity ----------------
  ['notion', 'Notion', P, 'apikey'], ['todoist', 'Todoist', P, 'apikey'], ['trello', 'Trello', P, 'apikey'],
  ['asana', 'Asana', P, 'apikey'], ['clickup', 'ClickUp', P, 'apikey'], ['monday', 'Monday.com', P, 'apikey'],
  ['airtable', 'Airtable', P, 'apikey'], ['coda', 'Coda', P, 'apikey'], ['obsidian', 'Obsidian', P, 'local'],
  ['evernote', 'Evernote', P, 'apikey'], ['onenote', 'Microsoft OneNote', P, 'oauth'],
  ['microsoft-todo', 'Microsoft To Do', P, 'oauth'], ['basecamp', 'Basecamp', P, 'apikey'],
  ['linear', 'Linear', P, 'apikey'], ['jira', 'Jira', P, 'apikey'], ['confluence', 'Confluence', P, 'apikey'],
  ['microsoft-teams', 'Microsoft Teams', P, 'oauth'], ['outlook', 'Microsoft Outlook', P, 'oauth'],
  ['calendly', 'Calendly', P, 'apikey'], ['cal-com', 'Cal.com', P, 'apikey'],
  ['ticktick', 'TickTick', P, 'apikey'], ['things', 'Things 3', P, 'local'],
  ['google-forms-alt', 'Typeform', P, 'apikey'], ['miro', 'Miro', P, 'apikey'], ['figma', 'Figma', P, 'apikey'],
  ['canva', 'Canva', P, 'apikey'], ['loom', 'Loom', P, 'apikey'], ['zapier', 'Zapier', P, 'apikey'],
  ['make', 'Make (Integromat)', P, 'apikey'], ['ifttt', 'IFTTT', P, 'apikey'],
  ['n8n', 'n8n', P, 'apikey'], ['pomofocus', 'Pomofocus', P, 'local'],
  // ---------------- Communication ----------------
  ['slack', 'Slack', C, 'oauth'], ['discord', 'Discord', C, 'apikey'],
  ['telegram', 'Telegram', C, 'apikey'], ['whatsapp', 'WhatsApp Business', C, 'apikey'],
  ['twilio', 'Twilio SMS', C, 'apikey'], ['sendgrid', 'SendGrid', C, 'apikey'],
  ['mailgun', 'Mailgun', C, 'apikey'], ['resend', 'Resend', C, 'apikey'],
  ['postmark', 'Postmark', C, 'apikey'], ['zoom', 'Zoom', C, 'oauth'],
  ['intercom', 'Intercom', C, 'apikey'], ['zendesk', 'Zendesk', C, 'apikey'],
  ['freshdesk', 'Freshdesk', C, 'apikey'], ['crisp', 'Crisp', C, 'apikey'],
  ['signal', 'Signal', C, 'local'], ['messenger', 'Facebook Messenger', C, 'apikey'],
  ['viber', 'Viber', C, 'apikey'], ['line', 'LINE', C, 'apikey'],
  ['wechat', 'WeChat', C, 'apikey'], ['mattermost', 'Mattermost', C, 'apikey'],
  ['rocket-chat', 'Rocket.Chat', C, 'apikey'], ['google-voice', 'Google Voice', C, 'oauth'],
  // ---------------- Social ----------------
  ['instagram', 'Instagram', S, 'apikey'], ['linkedin', 'LinkedIn', S, 'oauth'],
  ['x', 'X (Twitter)', S, 'apikey'], ['facebook', 'Facebook Pages', S, 'apikey'],
  ['tiktok', 'TikTok', S, 'apikey'], ['reddit', 'Reddit', S, 'apikey'],
  ['pinterest', 'Pinterest', S, 'apikey'], ['threads', 'Threads', S, 'apikey'],
  ['mastodon', 'Mastodon', S, 'apikey'], ['bluesky', 'Bluesky', S, 'apikey'],
  ['discord-community', 'Discord Community', S, 'apikey'], ['snapchat', 'Snapchat', S, 'apikey'],
  ['twitch', 'Twitch', S, 'oauth'], ['medium', 'Medium', S, 'apikey'],
  ['substack', 'Substack', S, 'apikey'], ['hashnode', 'Hashnode', S, 'apikey'],
  ['devto', 'DEV Community', S, 'apikey'], ['quora', 'Quora', S, 'local'],
  // ---------------- Developer ----------------
  ['github', 'GitHub', D, 'apikey'], ['gitlab', 'GitLab', D, 'apikey'],
  ['bitbucket', 'Bitbucket', D, 'apikey'], ['vercel', 'Vercel', D, 'apikey'],
  ['netlify', 'Netlify', D, 'apikey'], ['cloudflare', 'Cloudflare', D, 'apikey'],
  ['supabase', 'Supabase', D, 'apikey'], ['firebase', 'Firebase', D, 'apikey'],
  ['railway', 'Railway', D, 'apikey'], ['render', 'Render', D, 'apikey'],
  ['docker-hub', 'Docker Hub', D, 'apikey'], ['npm', 'npm', D, 'apikey'],
  ['sentry', 'Sentry', D, 'apikey'], ['datadog', 'Datadog', D, 'apikey'],
  ['postman', 'Postman', D, 'apikey'], ['sonar', 'SonarCloud', D, 'apikey'],
  ['circleci', 'CircleCI', D, 'apikey'], ['jenkins', 'Jenkins', D, 'apikey'],
  ['grafana', 'Grafana', D, 'apikey'], ['redis-cloud', 'Redis Cloud', D, 'apikey'],
  // ---------------- Storage ----------------
  ['dropbox', 'Dropbox', ST, 'oauth'], ['box', 'Box', ST, 'apikey'],
  ['onedrive', 'Microsoft OneDrive', ST, 'oauth'], ['aws-s3', 'AWS S3', ST, 'apikey'],
  ['google-cloud-storage', 'Google Cloud Storage', ST, 'oauth'], ['backblaze', 'Backblaze B2', ST, 'apikey'],
  ['cloudinary', 'Cloudinary', ST, 'apikey'], ['imgbb', 'ImgBB', ST, 'apikey'],
  ['mega', 'MEGA', ST, 'local'], ['icloud-drive', 'iCloud Drive', ST, 'local'],
  // ---------------- Finance ----------------
  ['stripe', 'Stripe', F, 'apikey'], ['paypal', 'PayPal', F, 'apikey'],
  ['razorpay', 'Razorpay', F, 'apikey'], ['paystack', 'Paystack', F, 'apikey'],
  ['lemonsqueezy', 'Lemon Squeezy', F, 'apikey'], ['gumroad', 'Gumroad', F, 'apikey'],
  ['wise', 'Wise', F, 'apikey'], ['plaid', 'Plaid', F, 'apikey'],
  ['quickbooks', 'QuickBooks', F, 'oauth'], ['xero', 'Xero', F, 'oauth'],
  ['coinbase', 'Coinbase', F, 'apikey'], ['binance', 'Binance', F, 'apikey'],
  ['coingecko', 'CoinGecko', F, 'none'], ['yahoo-finance', 'Yahoo Finance', F, 'none'],
  // ---------------- AI & Models ----------------
  ['openai', 'OpenAI', AI, 'apikey'], ['groq', 'Groq', AI, 'apikey'],
  ['gemini', 'Google Gemini', AI, 'apikey'], ['anthropic', 'Anthropic Claude', AI, 'apikey'],
  ['openrouter', 'OpenRouter', AI, 'apikey'], ['huggingface', 'Hugging Face', AI, 'apikey'],
  ['replicate', 'Replicate', AI, 'apikey'], ['pollinations', 'Pollinations (free images)', AI, 'none'],
  ['ollama', 'Ollama (local)', AI, 'none'], ['deepseek', 'DeepSeek', AI, 'apikey'],
  ['mistral', 'Mistral AI', AI, 'apikey'], ['together', 'Together AI', AI, 'apikey'],
  ['elevenlabs', 'ElevenLabs', AI, 'apikey'], ['stability', 'Stability AI', AI, 'apikey'],
  ['perplexity', 'Perplexity', AI, 'apikey'], ['cohere', 'Cohere', AI, 'apikey'],
  // ---------------- CRM & Sales ----------------
  ['hubspot', 'HubSpot', CR, 'apikey'], ['salesforce', 'Salesforce', CR, 'oauth'],
  ['pipedrive', 'Pipedrive', CR, 'apikey'], ['zoho-crm', 'Zoho CRM', CR, 'apikey'],
  ['mailchimp', 'Mailchimp', CR, 'apikey'], ['convertkit', 'ConvertKit', CR, 'apikey'],
  ['brevo', 'Brevo (Sendinblue)', CR, 'apikey'], ['shopify', 'Shopify', CR, 'apikey'],
  ['woocommerce', 'WooCommerce', CR, 'apikey'], ['gumroad-sales', 'Gumroad Sales', CR, 'apikey'],
  ['attio', 'Attio', CR, 'apikey'], ['apollo', 'Apollo.io', CR, 'apikey'],
  // ---------------- Media ----------------
  ['spotify', 'Spotify', M, 'oauth'], ['youtube-music', 'YouTube Music', M, 'local'],
  ['soundcloud', 'SoundCloud', M, 'apikey'], ['vimeo', 'Vimeo', M, 'oauth'],
  ['unsplash', 'Unsplash', M, 'apikey'], ['pexels', 'Pexels', M, 'apikey'],
  ['giphy', 'Giphy', M, 'apikey'], ['tmdb', 'TMDB (movies)', M, 'apikey'],
  ['newsapi', 'NewsAPI', M, 'apikey'], ['rss', 'RSS Feeds', M, 'none'],
  // ---------------- Health & Life ----------------
  ['openweather', 'OpenWeather', H, 'apikey'], ['weatherapi', 'WeatherAPI', H, 'apikey'],
  ['open-meteo', 'Open-Meteo (free weather)', H, 'none'], ['strava', 'Strava', H, 'oauth'],
  ['fitbit', 'Fitbit', H, 'oauth'], ['whoop', 'Whoop', H, 'apikey'],
  ['duolingo', 'Duolingo', H, 'local'], ['notion-calendar', 'Google Tasks Alt', H, 'none'],
]

export const CONNECTORS: ConnectorDef[] = list.map(([id, name, category, kind]) => ({
  id, name, category, kind: kind || 'apikey',
  builtin: category === 'Built-in',
}))

export const CONNECTOR_CATEGORIES = ['Built-in', 'Google Workspace', 'Productivity', 'Communication', 'Social', 'Developer', 'Storage', 'Finance', 'AI & Models', 'CRM & Sales', 'Media', 'Health & Life']

export function findConnector(id: string) {
  return CONNECTORS.find((c) => c.id === id)
}

/** Seed everything as disconnected (built-ins start connected). */
export function seedConnectorRows() {
  return CONNECTORS.map((c) => ({
    id: c.id,
    name: c.name,
    category: c.category,
    status: c.builtin ? 'connected' : 'disconnected',
    connected_at: c.builtin ? Date.now() : null,
  }))
}

/** Google OAuth scopes requested when the user connects Google Workspace. */
export const GOOGLE_SCOPES = [
  'openid', 'email', 'profile',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/spreadsheets',
].join(' ')
