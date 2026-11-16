# Mailcandor CLI

Send email and manage a Mailcandor team from the terminal.

```bash
npm install -g mailcandor-cli
export MAILCANDOR_API_KEY=mc_live_...

mailcandor send --from "Acme <hello@acme.com>" --to sam@example.com --subject "Hi" --html-file welcome.html
mailcandor send --from hello@acme.com --to sam@example.com --subject "Reminder" --text "See you at 3" --at "in 2 hours"
mailcandor emails list --status bounced
mailcandor emails cancel <id>
mailcandor domains add acme.com --return-path bounces
mailcandor domains verify <id>
mailcandor keys create "shop" --sending --domain <domain-id>
mailcandor keys revoke <key-id>
mailcandor received list
mailcandor check --subject "Act now" --text "100% free"   # spam score, nothing sent
```

`mailcandor --help` lists every command. Output is JSON; errors print `type: message` and exit 1.
