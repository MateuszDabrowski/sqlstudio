# SQL Studio plugin

The companion of SQL Studio, a SQL editor for Marketing Cloud Engagement (MCE). The plugin gives Claude the `sf-mce-sql` skill, so the SQL Claude writes for a Query Activity avoids what MCE refuses.

## What it does

- Checks a query with SQL Studio's lint rules, applies the safe fixes and formats the result.
- Knows the System Data Views, such as `_Sent` and `_Open`, with their fields and joins.
- Follows the author's SQL style guide.
- Checks the columns of a query against a target Data Extension when it knows the fields.

## Install

In Claude on the web or in the desktop app, open Customize > Plugins, then Add > Add marketplace, enter `MateuszDabrowski/claude` and add SQL Studio. For new versions, turn on Sync automatically for that marketplace, or select Check for updates. You can also choose Add > Upload plugin and take `sql-studio.plugin` from the `plugin` folder of the repository `MateuszDabrowski/sqlstudio`.

In Claude Code, run `claude plugin marketplace add MateuszDabrowski/claude`, then `claude plugin install sql-studio@mateuszdabrowski`. To update it, run `claude plugin update sql-studio@mateuszdabrowski`, or turn on auto-update for the marketplace under Marketplaces in `/plugin`.

If you added the earlier sf-mce-sql skill, remove it under Customize > Skills, and in Claude Code delete `~/.claude/skills/sf-mce-sql`, so Claude does not have two copies.

## What runs on your machine

The scripts in `skills/sf-mce-sql/scripts/` run with Node. They read the query you give them and print their findings. They do not send your SQL anywhere.

`scripts/check-version.js` fetches `latest.json` from raw.githubusercontent.com to tell you when a newer version is out, and sends nothing else.

## Licence

European Union Public Licence 1.2 (EUPL-1.2). See `LICENSE`. This is an independent project, not created, sponsored or endorsed by Salesforce.
