---
name: sf-mce-sql
description: Writes, fixes, reviews and explains SQL for Marketing Cloud Engagement (MCE, also known as Salesforce Marketing Cloud, SFMC or Marketing Cloud) Query Activities. Use it when a user wants a query for Automation Studio or SQL Studio, pastes SQL that MCE refuses, asks for a review or an explanation of a query, or has an MCE MCP server save or run a query. It knows the System Data Views such as _Sent, _Open and _Subscribers, and the limits of MCE's query check. It checks each query with the lint rules of SQL Studio, applies the safe fixes, and formats the result in the style of Mateusz Dąbrowski's SQL style guide. SF MCE SQL is an independent project, not created, sponsored or endorsed by Salesforce.
---

# SF MCE SQL

sf-mce-sql 1.5.1. This is the version of SQL Studio whose rules it bundles. The scripts in `scripts/` run SQL Studio's own linter, fixer and formatter, so a query is checked against rules found on real MCE orgs, and not against a list of tips.

Say "Marketing Cloud Engagement" or "MCE" to the user, and never the old name of the product.

## Where the files are

The paths in this file, such as `scripts/sf-mce-sql.js` and `references/mce-rules.md`, are relative to the skill's folder, the folder that holds this `SKILL.md`. Run the scripts with the full path of that folder. Where it is depends on how the skill was added, so find it and do not hard-code it. The SQL Studio plugin keeps it under `skills/sf-mce-sql` in the plugin's folder. This file writes the folder as `<skill>`:

```
node <skill>/scripts/sf-mce-sql.js check query.sql
```

Keep `query.sql` and the schema file in a working folder, not in the skill's folder.

## What MCE runs

A Query Activity runs one SELECT. The columns of the result become the fields of a target Data Extension.

- **The engine is SQL Server 2022.** SQL Server 2025 functions and syntax fail, such as `REGEXP_LIKE`, `CURRENT_DATE`, `||` and `JSON_ARRAYAGG`. The database runs at compatibility level 160, so `LTRIM` and `RTRIM` take characters, and the `WINDOW` clause still fails. `IGNORE NULLS` runs.
- **MCE's own query check reads the text first, and it refuses valid T-SQL.** It reads every `FROM` as the start of a table list. That is why these fail: a query that starts with `WITH`, `(` or `;`, tables separated by commas, `FROM ((SELECT ...) UNION ALL (SELECT ...)) AS d`, `FROM (VALUES ...)`, `STRING_SPLIT(a, b)`, `TRIM(LEADING '0' FROM x)`, `OPENJSON`, `SYSTEM_USER`, `DB_NAME()` and `N'text'`.
- **MCE runs the query inside another query**, named `Qry`. Every output column needs a name, and two of one name fail. A top-level `ORDER BY` needs `TOP`. A top-level `FOR JSON`, `OPTION` or `FOR BROWSE` fails.
- **Output names become field names.** MCE cannot create a field whose name starts with an underscore, so alias `_ContactID` as `ContactID`. Against an existing target, MCE saves such a query, runs it and leaves that column out with no error, so its data is lost.
- **A query stops after 30 minutes.** Filter `_Sent`, `_Open` and the other tracking views by `EventDate` or `JobID`.
- **`GETDATE()` is MCE server time**, UTC-6 all year, also during US daylight saving, not UTC.
- **Write comments as `/* */`, never `--`.** For the syntax check a `--` comment ends with its line, as in any SQL editor. The save of a Query Activity treats a line comment as never closed, so everything below it becomes part of the comment, or the whole query where the comment comes first. A comment that closes the query passes the save, and the run then fails with no reason. Validate accepts a `--` comment, so it does not warn.
- **Apostrophes in comments are not fine.** One apostrophe in a comment fails the run or changes the query.
- **Double quotes make a column name, not a text.** `Status = "active"` reads a column named active and fails.

`references/mce-rules.md` has every rule with an example and its fix.

## Habits that keep a first draft clean

- A plain column keeps its own name with no `AS`: `SubscriberKey` in a one-table query, `wel.SubscriberKey` in a join. Use `AS` for a rename (`o.EventDate AS OpenDate`) and for every computed column (a function, `CASE`, arithmetic or a literal), which needs a name anyway. Give a Data View field that starts with an underscore an alias without it.
- A query on one table has no table alias and no prefix. With any `JOIN`, every table has a meaningful alias, the first letters of its words (`wel` for `WelcomeCampaignSegment`), and every column has its table's prefix. A subquery that reads a column of the outer query needs aliases and prefixes too, so each column names its table.
- Join with `INNER JOIN ... ON`, and name the column of the newly joined table first after `ON`.
- Join send-log views (`_Sent`, `_Open`, `_Click`, `_Bounce`, `_Complaint`, `_Unsubscribe`) to each other on JobID, ListID, BatchID and SubscriberID together. Join any of them to `_Job` on JobID.
- Filter the tracking views by `EventDate` or `JobID`.
- Write `IS NULL`, not `= NULL`. Use `CONCAT` for text that can be NULL.
- Use `TOP` with `ORDER BY`, or neither.
- Use plain quotes for text, never double quotes, and leave apostrophes out of comments.
- In a child Business Unit, `Ent._Subscribers` holds the parent-level subscribers, and a parent's shared Data Extension is read as `ENT.Name`. The parent Business Unit refuses `Ent.`.
- For the latest row per group, "A but never B", no row in a tracking view, one row per key and the like, start from `references/patterns.md`.

## Workflow

Follow these steps for every query you write, fix or review.

1. **Write the query.** Use `references/style-guide.md` for names, aliases and joins. Use `references/data-views.md` for System Data Views: their fields, types and join keys. Ask the user for what you cannot know: the Data Extensions and their fields, the target Data Extension, and whether the Business Unit is a parent or a child. When the user cannot be asked, as in a one-shot request, assume, and list each assumption in the answer as a decision for the user.
2. **Check it.** Save the query to a file, such as `query.sql`, and run:

   ```
   node <skill>/scripts/sf-mce-sql.js check query.sql
   ```

   Add `--schema schema.json` when the fields of the Data Extensions are known (see "The schema file"), and `--target Name` for the Data Extension the query writes to, with `--action update|append|overwrite` for its data action when it is known (MCE050 needs it). It prints these lines, and then the fixes. It exits with 1 when an error is left.

   ```
   Ln L, Col C  MCEnnn  severity  message
   Target <name>  warning|error  message
   ```

   The first is a finding of the linter. The second compares the select list with the target's fields. Both are counted in the summary line.
3. **Apply the safe fixes.**

   ```
   node <skill>/scripts/sf-mce-sql.js fix query.sql --write --schema schema.json --target TargetName
   ```

   Pass the same `--schema` and `--target` that `check` had, whenever it had them. Pass its `--action` too. Without them, "Findings left" has no `Target` lines, so it can say "No findings" after `check` warned about the target. It applies the fixes that keep the meaning, one after the other, writes the file, and lists what is left. It never applies a fix that changes what the query returns. Those are listed under "Change what the query returns".
4. **Rewrite by hand what has no fix.** Read the finding's message. Look the ID up in `references/mce-rules.md` for the example and the fix. Run `check` again. Repeat until no error is left.
5. **Format it.**

   ```
   node <skill>/scripts/sf-mce-sql.js format query.sql --write
   ```

   `format` lays the query out in the style guide's layout. Do not lay out by hand. If it says it left the query as it is, keep the layout of the style guide yourself and say so.

   `format` does not touch names, and `check` does not read the style guide. Before you answer, check these yourself:
   - a plain column has no `AS`, and every renamed or computed column has one;
   - one table: no alias, no prefix. With a `JOIN`: a meaningful alias on every table, and a prefix on every column;
   - after `ON`, the newly joined table's column comes first;
   - PascalCase table and column names, and column names that suggest the type (`IsTrackingSuppressed`, `OpenDate`);
   - `INNER JOIN`, not `JOIN` (`format` writes it), and full date parts (`format` writes them);
   - plain quotes with no `N`, and no apostrophe in a comment.
6. **Answer.** Give the formatted query in one block. Then say which findings remain and why you left them. A warning you left on purpose needs a reason in one sentence. List what the user must decide, such as a data action, a filter or an assumption you made.

Without Node, follow `references/mce-rules.md` by hand and apply `references/style-guide.md`. Say that the script did not check the query.

To review a query, run `check` on it first. List the findings, each with its rule and what it means for this query. Then read the query for its meaning, which lint cannot do, and list what you find:

- A condition in `WHERE` on the right table of a `LEFT JOIN`, which turns it into an inner join. `IS NULL` is the exception, as it keeps the rows with no match. Move the condition to `ON`, or say that the inner join is what was meant.
- `DISTINCT` next to a column that varies per row, such as a date. It repeats a subscriber where one row per subscriber was meant.
- An aggregate whose column is named as one value, such as `MAX(EventDate) AS LastOpen`, with no `GROUP BY`. It returns one row for the whole table, and not the last open of each subscriber.

Then give the corrected, formatted query. To explain a query, run `check` too: the findings tell you what MCE refuses and what returns something the user did not mean. Then explain it clause by clause, and name the rules that apply.

## The schema file

Use it for any query whose fields are known, from the user or from an MCE MCP server. System Data Views are known without it. Data Extensions are not, so list the ones the query reads and the target. Without it the script cannot see an unknown column of a Data Extension (MCE062). MCE062 checks the bare columns of every SELECT that reads one table, and the prefixed columns of a join. A bare name in a subquery counts only when no table around it has that column, so the file needs the fields of those tables too.

Plain JSON:

```json
{
  "dataExtensions": [
    {
      "name": "Orders",
      "fields": [
        { "name": "OrderID", "type": "Number", "isPrimaryKey": true },
        { "name": "SubscriberKey", "type": "Text", "length": 254 },
        { "name": "OrderDate", "type": "Date" },
        { "name": "Total", "type": "Decimal", "length": 18, "scale": 2 }
      ]
    }
  ],
  "target": "OrderSummary",
  "isListComplete": false,
  "isParentBusinessUnit": false
}
```

- `dataExtensions` is the only required key. The file may also be that array alone.
- A Data Extension has a `name`, and `fields` if you know them. Without `fields` the script knows the name and checks nothing inside it. Add `"isShared": true` for a parent's shared Data Extension seen from a child Business Unit, which the query reads as `ENT.Name`.
- A field has a `name` and a `type`: `Text`, `Number`, `Date`, `Boolean`, `EmailAddress`, `Phone`, `Decimal` or `Locale`. Add `length` for Text (and for the precision of a Decimal), `scale` for a Decimal, `isPrimaryKey`, and `isNullable: false` for a required field.
- For `doc` alone, a Data Extension may have `folder` (its path, such as `Data Extensions / Reports / Weekly`), `description`, `isSendable` (true or false) with `sendableField` (its field) and `sendableSubscriberField` (the subscriber field it relates to, such as `Subscriber Key`), and a field may have `ordinal` (its place, a number) and `defaultValue`. Each may be null. `check` and `fix` leave them out, and a wrong type is a schema error.
- `target` names the Data Extension the query writes to, as `--target` does. It turns on MCE050 and the comparison with the select list.
- `action` is the Query Activity's data action, `Update`, `Append` or `Overwrite`, as `--action` is. MCE saves a query that reads its own target only with Update, so MCE050 is an error for Append and Overwrite, a warning when the action is left out, and nothing for Update. The action sets the severity of MCE104 too, a key the query can return more than once: a warning for Append and Update, and an info for Overwrite or when the action is left out.
- `isListComplete: true` says the file lists every Data Extension of the Business Unit. Only then do MCE072 and MCE073 report a table that does not exist. Leave it out when you list only some.
- `isParentBusinessUnit` says which Business Unit the query runs in. In the parent, `Ent.` fails (MCE064).

With a target, the `Target` lines report:
- an error for a required field (`isNullable: false`, or the primary key) that no column fills;
- a warning for a column that is not a field of the target, which MCE ignores;
- a warning for a column of known type in a Number, Date or Boolean field of another type, a Text field read straight into a Number, Date or Boolean field included. A Text field into a Number or Decimal field fails the run when one value is no number;
- a warning for a text literal that a Number or Decimal field does not take, which fails every row: one that is no number, `'1.5'` for a Number field, which holds a whole number, and a blank text for a Decimal field, by SQL Server's rules for converting text;
- a warning when a column reads a text field whose length is longer than the target's Text field, so it can hold values longer than the field. A Data Extension's Phone field that the schema file gives no length is read as 50 characters and an EmailAddress field as 254 (an MCE Phone field is an nvarchar of 100 bytes, round 2 C09; a Phone column into a Text field of 10 got no note until round 6, A12), and a Text field with no length is not guessed;
- a warning for a `STRING_AGG` list in a Text field with a length, as a list longer than the field fails the run;
- a warning for a text field read straight into a Date field, as one value that the session cannot read as a date fails the run. MCE's session reads dates month first: write the column as `TRY_CONVERT(DATE, x, style)`, which returns NULL for such a value;
- a warning for a text literal that reads as no date month first (`'31/12/2026'`) in a Date field, which fails every row;
- a warning for a NULL (`NULL`, or a `CAST` or `CONVERT` of it) in a required field or the primary key, which fails every row.

The script does not compare the length of a computed column. Do that by hand.

When a `Target` line warns that a column can be longer than the target's Text field, choose one way out and say which you chose:
- Widen the target field to the length the column needs. The user has to change the Data Extension.
- Cut the value with `LEFT(Body, 4000) AS Body`, only when losing the extra characters is acceptable. The cut column is computed, so the script no longer compares it.

A value longer than its field fails the whole run, and the save before it succeeds: 4,100 characters into a Text field of 4,000 failed in SQL Studio's Save to DE, and 19 characters into a Text field of 10 failed a Query Activity. Automation Studio's Action Log of the run names the field and the cut value: "String or binary data would be truncated in table ..., column '...'. Truncated value: '...'". That value can be a subscriber's data.

## What the check does not read

These are the limits of the lint today. Cover them by hand:
- **MCE045** (a tracking view with no `EventDate` or `JobID` filter) counts any condition on `EventDate` or `JobID` as a filter, other than a test for `NULL`, and does not judge how much it keeps. `EventDate >= '2020-01-01'` passes, though a view holds six months at most. Check that the window is the one you mean.
- **MCE062** checks a column against the fields of a table or a Data View only. A prefixed column of a derived table or a CTE (`d.Col`), and a bare column in a `SELECT` with a join, are not checked, so check those names by hand. Bare columns are checked in every clause of every `SELECT` that reads one table, and prefixed columns in every `SELECT` and every clause.

## A query that an MCE MCP server will save or run

Check it before the server sees it. Never send a query that has an error left.

1. Read the target Data Extension through the server, or ask the user: the field names, types and lengths. Do the same for each Data Extension the query reads.
2. Write them to a schema file and run:

   ```
   node <skill>/scripts/sf-mce-sql.js check query.sql --schema schema.json --target TargetName
   ```

3. Match the select list to the target by hand where the script cannot:
   - A column fills the field with the same name. MCE ignores a column with no such field. A required field with no default value and no column makes MCE refuse the save: "Field '...' is a required for the Target Data Extension." A required field with a default value is saved, and the run fills it with the default.
   - A Text field has a length. A longer value fails the run, in SQL Studio's Save to DE (4,100 characters into Text of 4,000) and in a Query Activity (19 into 10). [Likely] A `STRING_AGG` list that passes the field's length fails it too, also after the cast to `NVARCHAR(MAX)` that MCE091 offers, which lets the list grow past 4,000 characters (one of 5,444 ran). That combination was not run.
   - A Number field is an integer. A decimal number in it is cut, not rounded: 1.5 became 1. A text goes in as an int: `'1.5'` and `'1e3'` fail the run, `''` becomes 0 and `' 7 '` becomes 7. A Decimal field takes `'1.5'` and `' 7 '`, fails `'1e3'` and `''`, and rounds the number 1.239 to 1.24 in a Decimal(18, 2). A text that is no number fails the run in both. The Action Log names the value for a Number field and gives no reason for a Decimal field. A Decimal field fails on more whole digits than its precision and scale allow, and rounds extra decimals.
   - A Date field is read by a session that takes dates month first: `'12/31/2026'` and `'2026-12-31'` are 31 December 2026, and `'31/12/2026'` fails the run with only the system-error line in the Action Log. A NULL in a required field or in the primary key fails the run too, with "Cannot insert a NULL value into a non-nullable column." in the Action Log.
   - The data action decides the rest. Overwrite replaces all rows. Where its result holds a key more than once, it keeps one row for the key, the last in the source's read order, and gives no error. Nothing in the query picks that row. In the org test the last row of each key also had the highest value in the other column, so the test cannot tell the read order from the highest value. A failed Overwrite leaves the target as it was.
   - Update upserts rows using the target's primary key, and needs a primary key field and a field outside it, or MCE refuses the save. It fails the run on a key that its result holds more than once when the target lacks that key. For a key the target holds, it completes and keeps the first row of the key in the source's read order. A failed Update can leave the target half changed: one run updated the key the target held, then failed on a new key its result held twice, and kept the update while it lost the insert.
   - Append into a target with a primary key fails the run on a key the target already holds, and on a key its own result holds more than once, even into an empty target, and writes nothing. The Action Log names the duplicate key. A failed Append leaves the target as it was.
   - With `--target`, `--action` and a primary key in the schema file, `check` reports a key the query can return more than once (MCE104). Keep one row per key, as `references/patterns.md` shows.
4. After a run, 0 rows can mean a failed run. The Action Log of a Query Activity in Automation Studio names the reason for some failures, and for a conversion it depends on the target type. A `CONVERT` or `CAST` of text to DATE gets two rows, "Could not convert date and/or time from string data type." and then "Automation failed due to system error.", whether the text is no date or the date does not exist in the right format (`31/02` with style 103). A conversion to INT, SMALLINT, TINYINT or BIT names the cause and quotes the value, so `CAST(EmailAddress AS INT)` leaves a subscriber's address in the log of the run (MCE105), and deleting the Query Activity does not delete that log. A conversion to BIGINT, DATETIME or DECIMAL gets only "Automation failed due to system error.", and so does a text written into a Date field or a Decimal field. The log also names the reason for a NULL in a required field or a key, a value too long and a duplicate key. For all but the date and the NULL it quotes the value, which can be a subscriber's data. For a division by zero, invalid JSON and an int overflow, such as a product past an int, it says only the system-error line. A text field converted to a date or a number (MCE107) and JSON read from a field (MCE108) fail the run on one bad value, so write them as `TRY_CONVERT` and behind `ISJSON`. For a date, `TRY_CONVERT` to DATE with the style of the data is the safe form. An entry can take about 90 seconds and a refresh to appear. A failed SQL Studio Run leaves an entry in the Action Log of its own pool Query Activity too, with the same texts.

## Options

- `--json` on `check`, `fix` and `format` prints JSON. A finding has `id`, `severity`, `message`, `line`, `col` and its `fixes`. The counts include the target's notes.
- `doc` prints the query as a Markdown document, as SQL Studio's Document button does: the SQL as Format writes it, its sources with the fields it uses (and a line that says only those are listed), its joins and filters, its output columns, and a line of provenance. After the joins of each FROM it says once what they return, in the words of SQL Studio's Venn hover, under "What the joins return:". Under each date filter it gives the timeline's title and first line with MCE server time, the start as a distance from the run ("30 days before the run"), never the dates of the day it was made. A derived table or CTE that SQL Studio's MCE104 fix wrote says what it is for ("One row per ContactKey, the newest by OrderDate"). An output column that copies a field shows that field's type and length, such as EmailAddress or Text(50). A heading "Personal data in the output" lists the columns that copy an EmailAddress or Phone field, or a Data View's SubscriberKey or EmailAddress, and is left out when there are none. A tracking Data View's limit (six months) is in its source block. It takes `--schema`, and with `--target` and a schema file that lists the target's fields it shows the target field each column fills and adds a Target section: the target's fields with key, required and default, what fills each field the query leaves out, and what the update type does with a repeated key. Where the schema file has them, it also prints a Data Extension's `folder`, `description` and send relationship, and its fields in their `ordinal` order with a Default column from `defaultValue` (see "The schema file"). A System Data View gets its description and a link to the author's article. It differs from the Document panel of SQL Studio where it lacks the data: it has no Query Activity, so no name, key, folder, description or last change, and its provenance line names this skill's version, not SQL Studio's. It has no Checks section, as the findings of Status at the time are the app's, so run `check` for a query's findings. Use it to explain a query or to write its documentation. `--json` adds the model.
- Without a file, the query is read from standard input: `node <skill>/scripts/sf-mce-sql.js check < query.sql`.
- Exit codes: 0 no error left, 1 an error is left (a finding, or a target error), 2 a wrong command line, file or schema.

## The version check

Once per conversation, when the network is available, run:

```
node <skill>/scripts/check-version.js
```

If it prints a line, pass it on to the user as it is. Silence means there is nothing to say: never tell the user that the skill is up to date. It never blocks the work, so do not wait for it or retry it.

## References

- `references/mce-rules.md`: every rule MCE001 to MCE114, with what sets it off, an example and the fix. Also the facts found on a real org.
- `references/patterns.md`: short recipes for the latest row per group, "A but never B", no row in a tracking view, one row per primary key, a last-N-days window, sends with their email name, and the parent's subscribers from a child Business Unit.
- `references/style-guide.md`: the author's SQL style guide, what `format` applies and what you do yourself.
- `references/data-views.md`: each System Data View with its fields, types, lengths, join keys and notes. Search it for the view you need.
- `references/docs.md`: the author's MCE SQL articles, with the section of each function and clause. Link one when the user wants to learn more.
