#!/usr/bin/env node
// mailcandor: send email and manage a Mailcandor team from the terminal. Key from MAILCANDOR_API_KEY.
import { parseArgs } from 'node:util';
import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Mailcandor } from 'mailcandor';

const HELP = `mailcandor <command>

  send --from <addr> --to <addr>[,addr] --subject <s> (--html <h> | --html-file <f> | --text <t>)
       [--reply-to <addr>] [--cc <addr>] [--bcc <addr>] [--at "in 1 hour" | ISO date]
  emails list [--status <s>] [--limit n]     emails get <id>     emails cancel <id>
  check --subject <s> (--html <h> | --html-file <f> | --text <t>)     spam score, no send
  domains list     domains add <name> [--return-path <sub>]     domains verify <id>
  keys list        keys create <name> [--sending] [--domain <id>]        keys revoke <id>
  received list    received get <id>
  webhooks list    webhooks create <url> --events email.delivered,email.bounced
  whoami | usage

  Set MAILCANDOR_API_KEY first. Add --base-url to point at another server.`;

export async function run(argv, { client, out = console.log, err = console.error } = {}) {
  const { values: o, positionals: p } = parseArgs({
    args: argv, allowPositionals: true, strict: false,
    options: Object.fromEntries(['from', 'to', 'subject', 'html', 'html-file', 'text', 'reply-to', 'cc', 'bcc', 'at', 'status', 'limit', 'return-path', 'domain', 'events', 'base-url']
      .map((k) => [k, { type: 'string' }]).concat([['sending', { type: 'boolean' }], ['help', { type: 'boolean', short: 'h' }]])),
  });
  const [cmd, sub, arg] = p;
  if (!cmd || o.help) { out(HELP); return 0; }
  const mc = client ?? new Mailcandor(undefined, { baseUrl: o['base-url'] });
  const list = (v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : undefined);
  const content = () => ({ html: o['html-file'] ? readFileSync(o['html-file'], 'utf8') : o.html, text: o.text });
  const need = (v, what) => { if (!v) throw new Error(`Missing ${what}. Run mailcandor --help.`); return v; };

  const routes = {
    send: () => mc.emails.send({ from: need(o.from, '--from'), to: list(need(o.to, '--to')), subject: need(o.subject, '--subject'), ...content(), reply_to: list(o['reply-to']), cc: list(o.cc), bcc: list(o.bcc), scheduled_at: o.at }),
    check: () => mc.emails.check({ subject: need(o.subject, '--subject'), ...content() }),
    emails: { list: () => mc.emails.list({ status: o.status, limit: o.limit }), get: () => mc.emails.get(need(arg, 'email id')), cancel: () => mc.emails.cancel(need(arg, 'email id')) },
    domains: { list: () => mc.domains.list(), add: () => mc.domains.create({ name: need(arg, 'domain name'), custom_return_path: o['return-path'] }), verify: () => mc.domains.verify(need(arg, 'domain id')) },
    keys: { list: () => mc.apiKeys.list(), create: () => mc.apiKeys.create({ name: need(arg, 'key name'), permission: o.sending ? 'sending' : 'full', domain_id: o.domain }), revoke: () => mc.apiKeys.remove(need(arg, 'key id')) },
    received: { list: () => mc.receiving.list({ limit: o.limit }), get: () => mc.receiving.get(need(arg, 'email id')) },
    webhooks: { list: () => mc.webhooks.list(), create: () => mc.webhooks.create({ url: need(arg, 'url'), events: list(need(o.events, '--events')) }) },
    whoami: () => mc.whoami(),
    usage: () => mc.usage(),
  };
  const route = typeof routes[cmd] === 'function' ? routes[cmd] : routes[cmd]?.[sub];
  if (!route) { err(`Unknown command: ${[cmd, sub].filter(Boolean).join(' ')}\n\n${HELP}`); return 2; }
  const { data, error } = await route();
  if (error) { err(`${error.type}: ${error.message}${error.field ? ` (${error.field})` : ''}`); return 1; }
  out(data === null ? 'Done.' : JSON.stringify(data, null, 2));
  return 0;
}

// Run only as a program. realpath: npm installs the command as a symlink (and a .cmd shim on Windows).
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  run(process.argv.slice(2)).then((code) => process.exit(code), (e) => { console.error(e.message); process.exit(1); });
}
