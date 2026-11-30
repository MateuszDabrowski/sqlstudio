# MCE SQL rules

Every rule that `node scripts/sf-mce-sql.js check` can print, with what sets it off, a short example and the fix. The IDs are SQL Studio's lint rules. The check, the fixes and the messages are the same ones the SQL Studio app gives. Version 1.5.1.

Read the section of the ID that `check` printed. Do not read the whole file.

## How to read it

- **error**: MCE or SQL Server refuses the query, or MCE cannot create the output. Fix it before you hand the query over.
- **warning**: the query runs, and may return something you did not mean. Fix it, or say why you left it.
- **info**: a note. No action is needed.
- **`fix` applies it**: `fix` changes the query for you, and the query means the same after it.
- **by hand**: the fix changes what the query returns, or guesses what was meant. Apply it yourself after you have checked.
- Each example has two blocks. The first sets the rule off. The second is the query after the fix.
- The examples follow the style guide. A query on one table has no table alias and no prefix. A query with a join has an alias on every table and a prefix on every column. A plain column keeps its own name with no `AS`. `AS` is for a rename and for every computed column. Two examples leave out the name the rule is about: MCE010 (a computed column with no `AS`) and MCE015 (an underscore field with no alias).
- [Likely] marks a fact that was inferred and not tested on an org.

## What the rules rest on

- MCE runs SQL Server 2022. Functions and syntax that came with SQL Server 2025 fail (MCE074).
- The database runs at compatibility level 160: `LTRIM` and `RTRIM` with characters run. The `WINDOW` clause fails all the same (MCE075), [Likely] as MCE runs the query inside a view or a derived table, and `IGNORE NULLS` runs.
- MCE runs with QUOTED_IDENTIFIER, ANSI_NULLS, ANSI_WARNINGS and CONCAT_NULL_YIELDS_NULL on, and its text values are nvarchar at Run. So a word in double quotes is a column name (MCE096), `= NULL` is never true (MCE026), a division by zero fails the run (MCE097), `+` with NULL gives NULL (MCE032), and `LIKE` keeps trailing spaces that `=` ignores (MCE029). The session reads US English, with Sunday as day 1 and dates as month, day, year.
- MCE's own query check reads the text before SQL Server does. It refuses some valid T-SQL, listed in section 1.
- MCE runs the query inside another query, named `Qry`: two columns of one name got "The column 'KeyCopy' was specified multiple times for 'Qry'." That is why a top-level `ORDER BY` needs `TOP` (MCE013), a top-level `FOR JSON`, `OPTION` or `FOR BROWSE` fails (MCE070, MCE000), and every output column needs a name (MCE010).
- The query starts with `SELECT`. A `/* */` comment before it is fine. A `WITH`, a `(` or a `;` first is refused (MCE001, MCE002, MCE007, MCE077).
- The syntax check ends a `--` comment with its line, as any SQL editor does. The save of a Query Activity treats a line comment as never closed, seen on the author's org (items 60 to 62). Validate accepts every `--` comment, so it does not warn. A `--` comment that ends a line with query after it failed the save with "The multi-part identifier ... could not be bound." or "Invalid column name", and one before `SELECT` with "Cannot find table 0." One that closes the last line passed the save, and the run failed with no reason, with a line break after it too. A `/* */` comment is fine, and so is a `--` inside a text value. So write comments as `/* */` (MCE100). How the save does it is not known: it does not join the lines, as a line break inside a text value survives it (item 62). The comment that closes the query does not fit the rule, as nothing follows it, and it is not explained.
- Tables are joined with `JOIN ... ON` or `CROSS JOIN`, never with a comma (MCE078).
- Text values use plain quotes. MCE adds the `N` itself, so `N'...'` fails, and plain quotes keep Polish and Japanese text (MCE068).
- The columns of the query become the fields of the target Data Extension. MCE cannot create a field whose name starts with an underscore (MCE015), and a Data Extension name cannot start with one either (MCE072). Against an existing target, MCE saves a query with such a column, runs it and leaves the column out, with no error (seen on the author's org, round 2, D20).
- MCE stops a query after 30 minutes. Filter the tracking views by `EventDate` or `JobID` (MCE045).
- `GETDATE()` is MCE server time, UTC-6 all year, also during US daylight saving, seen on the author's org. Most Data View dates are in that time (MCE033).

## 1. MCE's query check refuses it

The check answers before SQL Server sees the query. The answers quoted here are MCE's own, seen on the author's org.

### MCE001 error - the query is not a SELECT

Triggers: the first word is `INSERT`, `UPDATE`, `DELETE`, `DECLARE`, `EXEC` or a control-flow word. MCE answers "Only SELECT queries are valid. Select must be the first word of the query."

```sql
UPDATE _Subscribers SET Status = 'held'
```

Fix: write a SELECT of the rows. A Query Activity only reads. The activity's data action (Overwrite, Update or Append) decides how the target Data Extension takes the rows.

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE Status = 'held'
```

### MCE002 error - a semicolon, or more than one query

Triggers: a `;` before the query or at its end, a `;` inside a text value, a `GO` line, or a second query in the text. MCE answers "';' is a reserved word and may not appear in your query." A Query Activity runs one query. A `;` inside a comment passes.

```sql
SELECT SubscriberKey
FROM _Subscribers;
```

Fix: take the `;` out (`fix` applies it). In a text value, `fix` writes it as `CHAR(59)`: `'a;b'` becomes `'a' + CHAR(59) + 'b'`. Send one query at a time.

```sql
SELECT SubscriberKey
FROM _Subscribers
```

### MCE007 error - the query starts with WITH

Triggers: a common table expression (CTE) at the start. The check refuses it, and reads the CTE name as an unknown Data Extension.

```sql
WITH active AS (
    SELECT SubscriberKey
    FROM _Subscribers
    WHERE Status = 'active'
)
SELECT SubscriberKey
FROM active
```

Fix: write the CTE as a subquery in FROM (by hand). Run `format` after it.

```sql
SELECT SubscriberKey
FROM (
    SELECT SubscriberKey
    FROM _Subscribers
    WHERE Status = 'active'
) AS active
```

### MCE063 error - a reserved word of the check, a system view, OPENJSON or VALUES

Triggers: what the check calls a reserved word, "'APP_NAME' is a reserved word and may not appear in your query.": `SYSTEM_USER`, `CURRENT_USER`, `DB_NAME()`, `DB_ID()`, `ORIGINAL_DB_NAME()`, `DATABASEPROPERTYEX()`, `SERVERPROPERTY()`, `APP_NAME()`, `OBJECT_ID()`, `@@SERVERNAME`, `@@SERVICENAME` and `@@PROCID`. Also `[Exec]`, `[System_User]` and `[Current_User]` in brackets, and a name that starts with `fn_`. `SESSION_USER`, `USER`, `[Delete]`, `[Select]` and names such as `sp_key` or `Executive` pass. A system view, `sys.databases` or `INFORMATION_SCHEMA.COLUMNS`, gets "'sys' is a reserved word" and "sys.databases is not a known data extension or system data view." Also `OPENJSON(...)`, and a `VALUES` table constructor in FROM. The check reads the word after FROM as a Data Extension name: "VALUES is not a known data extension or system data view."

```sql
SELECT n
FROM (VALUES (1), (2)) AS v(n)
```

Fix: write the rows as `SELECT ... UNION ALL SELECT ...` (`fix` applies it, unless a comment inside the constructor would be lost: then `check` offers it and `fix` leaves it). For the others, remove the call or the view, and pick another name for a bracketed `EXEC` or a `fn_` name (by hand).

```sql
SELECT n
FROM (
    SELECT 1 AS n
    UNION ALL SELECT 2
) AS v
```

### MCE064 error - Ent. in the parent Business Unit

Triggers: the `Ent.` prefix, when the query runs in the parent Business Unit. The parent answers "The 'Ent.' prefix can only be used to query data in a parent account from a child account." The check knows the Business Unit only when the schema file says `"isParentBusinessUnit": true`.

```sql
SELECT SubscriberKey
FROM Ent._Subscribers
```

Fix: remove the prefix (`fix` applies it). In a child Business Unit the prefix is right.

```sql
SELECT SubscriberKey
FROM _Subscribers
```

### MCE066 error - TRIM(... FROM ...) or IS DISTINCT FROM

Triggers: the check reads every FROM as the start of a table list, also inside an expression. `TRIM(LEADING '0' FROM x)` gave "N'007' is not a known data extension".

```sql
SELECT TRIM(LEADING '0' FROM SubscriberKey) AS TrimmedKey
FROM _Subscribers
```

Fix: `LTRIM` and `RTRIM` take the characters as a second argument, as MCE runs at database level 160 (`fix` applies it). `LEADING` becomes `LTRIM(x, c)`, `TRAILING` `RTRIM(x, c)`, and `BOTH` or no side `LTRIM(RTRIM(x, c), c)`. For `IS DISTINCT FROM`, write the comparison out with `IS NULL` tests (by hand).

```sql
SELECT LTRIM(SubscriberKey, '0') AS TrimmedKey
FROM _Subscribers
```

### MCE067 error - a table function with more than one argument

Triggers: `STRING_SPLIT(a, b)` or any table function with two or more arguments after FROM, JOIN or APPLY. The check reads it as a table name [Likely] and cuts it at the first comma. Also an XML `.nodes()` after APPLY, which got "The xd.doc.nodes(N'/r/a' table has a multi-part specification. This is not allowed."

```sql
SELECT
      s.SubscriberKey
    , t.value AS Part
FROM _Subscribers                                   AS s
    CROSS APPLY STRING_SPLIT(s.EmailAddress, '@')   AS t
```

Fix: split with `CHARINDEX` and `SUBSTRING`, or use a subquery (by hand). For a list of numbers, as `GENERATE_SERIES` gives, number the rows of a Data View: `SELECT TOP 10 ROW_NUMBER() OVER (ORDER BY SubscriberID) AS n FROM _Subscribers ORDER BY n`. For XML, read each value with `.value('(/r/a)[1]', 'INT')` in the select list.

```sql
SELECT
      SubscriberKey
    , SUBSTRING(EmailAddress, CHARINDEX('@', EmailAddress) + 1, 254) AS Domain
FROM _Subscribers
```

### MCE068 error - N'...' text

Triggers: a text value written `N'...'`. The check adds the N itself, so a second one fails with "Incorrect syntax". Plain quotes keep non-Latin text (Polish and Japanese were tried).

```sql
SELECT N'Łódź' AS City
```

Fix: remove the N (`fix` applies it).

```sql
SELECT 'Łódź' AS City
```

### MCE069 error - a comment with an odd number of apostrophes

Triggers: a `/* */` or `--` comment that holds one apostrophe, as in `don't`. Validate passes it. MCE finds text values with a scanner that ignores comments. Alone, the apostrophe fails the run with "Error while processing square brackets". With one in another comment, the query runs changed: `'a'` came back as `aN`. A pair inside one comment is safe.

```sql
/* don't send to test addresses */
SELECT SubscriberKey
FROM _Subscribers
```

Fix: leave apostrophes out of comments (`fix` applies it).

```sql
/* do not send to test addresses */
SELECT SubscriberKey
FROM _Subscribers
```

### MCE070 error - FOR JSON or FOR XML on the query itself

Triggers: `FOR JSON` or `FOR XML` outside any parentheses. The check fails with "No column name was specified for column 1 of 'Qry'", because the output column has no name.

```sql
SELECT SubscriberKey
FROM _Subscribers
FOR JSON PATH
```

Fix: put the query in a subquery in the select list (`fix` applies it). That form passed the check and returned the JSON.

```sql
SELECT
      (
        SELECT SubscriberKey
        FROM _Subscribers
        FOR JSON PATH
      ) AS JsonOutput
```

### MCE072 warning - a name that starts with an underscore and is no Data View

Triggers: `_Sents`, `_Opne` and other names that are no System Data View. A Data Extension name cannot start with an underscore, so the name is most likely a mistyped Data View. The check refuses a real typo on Run. It needs a schema file with `"isListComplete": true`.

```sql
SELECT SubscriberKey
FROM _Sents
WHERE JobID = 1234
```

Fix: the Data View one or two letters away (`fix` applies it when only one is that close).

```sql
SELECT SubscriberKey
FROM _Sent
WHERE JobID = 1234
```

### MCE073 warning - a table that is not in the Business Unit

Triggers: a Data Extension that is not in the list of the schema file. MCE refuses it on Run after some seconds with "X is not a known data extension or system data view." It runs only with `"isListComplete": true` in the schema file, which says the file lists every Data Extension. In a child Business Unit, a parent's shared Data Extension is read only as `ENT.Name`.

```sql
SELECT OrderID
FROM Ordrs
```

Fix: correct the spelling, or add the Data Extension to the schema file if it exists.

```sql
SELECT OrderID
FROM Orders
```

### MCE077 error - a SELECT in parentheses where the check refuses it

Triggers: a query that starts with `(`, and a derived table that opens with a query in parentheses, `FROM ((SELECT ...) UNION ALL (SELECT ...)) AS d`. MCE answers "Only SELECT queries are valid" for the first and "(SELECT is not a known data extension or system data view" for the second. The check reads the word after `FROM (` as a table name. A SELECT in parentheses after `UNION ALL` and inside `IN (...)` runs. A join in parentheses that opens with a derived table is refused the same way, and so is a query in parentheses after `JOIN (` and `APPLY (`.

```sql
(SELECT SubscriberKey FROM _Subscribers WHERE Status = 'active')
UNION ALL
(SELECT SubscriberKey FROM _Subscribers WHERE Status = 'held')
```

Fix: remove the parentheses around the first SELECT (`fix` applies it). The `(` after `UNION ALL` runs, and the example drops it too. Where a branch has its own `TOP` and `ORDER BY`, the fix "Make it a derived table" keeps them, and `fix` does not apply it.

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE Status = 'active'

UNION ALL

SELECT SubscriberKey
FROM _Subscribers
WHERE Status = 'held'
```

### MCE078 error - tables separated by commas

Triggers: `FROM A AS a, B AS b`. MCE answers "Old style JOIN (ANSI JOINs) syntax is not allowed. Please use standard syntax." A subquery before a comma can get the same answer: see MCE095.

```sql
SELECT
      s.SubscriberKey
    , j.EmailName
FROM _Sent  AS s
    , _Job  AS j
WHERE
    j.JobID = s.JobID
    AND s.JobID = 1234
```

Fix: `CROSS JOIN` for the comma gives the same rows (`fix` applies it). Better: `INNER JOIN ... ON` with the condition from the WHERE. The fix also removes the parentheses that MCE077 would report around a table after the comma.

```sql
SELECT
      s.SubscriberKey
    , j.EmailName
FROM _Sent          AS s
    INNER JOIN _Job AS j
        ON j.JobID = s.JobID
WHERE s.JobID = 1234
```

### MCE095 error - a subquery with no WHERE before a comma

Triggers: a subquery whose FROM names a table and its alias alone, with a comma after its `)`, as a select item that is not the last one. The check reads the FROM list past the `)` and takes the comma for a comma join: "Old style JOIN (ANSI JOINs) syntax is not allowed. Please use standard syntax." The same inside a call, `COALESCE((SELECT ...), 0)`. A comma of an `IN` list, `x IN ((SELECT ...), 5)`, gets the same answer. A `WHERE`, `JOIN ... ON` or `ORDER BY` inside the subquery ends the misreading.

```sql
SELECT
      (
        SELECT COUNT(*)
        FROM _Job
      ) AS JobCount
    , SubscriberKey
FROM _Subscribers
```

Fix: add `WHERE 1 = 1` before the `)`, which keeps every row (`fix` applies it). Moving the subquery to the end of the list works too [Likely].

```sql
SELECT
      (
        SELECT COUNT(*)
        FROM _Job
        WHERE 1 = 1
      ) AS JobCount
    , SubscriberKey
FROM _Subscribers
```

### MCE106 error - constant JSON that the check evaluates

Triggers: a `JSON_VALUE` or `JSON_QUERY` whose first argument is a text literal that the query check evaluates and refuses at Validate (round 2, B53 and B54, round 5, B06, round 6, B04, round 7, B03, and round 8, B02):

- The text is no JSON where the path reads it. The check parses only as far as the path needs, so what comes after the value the path reads is not read: `JSON_VALUE('{"a":1}}', '$.a')` and `JSON_VALUE('[1,2,]', '$[0]')` passed, as the stray brace and the trailing comma come after the value. The first start of a value on the way of the path that is an error is the answer, and its place is the first character of the token, counted from 0. `JSON_VALUE('not json', '$.orderId')` got "JSON text is not properly formatted. Unexpected character 'n' is found at position 0." `'{"a":01}'` got the same with '0' at position 5, `'{"a":.5}'` with '.' at position 5, and `JSON_QUERY('not json', '$')` with 'n' at position 0. The check quotes that character and its place in every case. [Likely] It reads the text up to the path's value, the value included (round 6, B04): `'{"a":x}'` got 'x' at position 5, `'{"a":tru}'` got 't' at position 5, and `'{"b":x, "a":1}'` with `$.a` got 'x' at position 5, so every key and value before the path's value is read in full, nested ones too, while `'{"a":"b" x}'` with `$.a` passed, as nothing after the value is read. Where the path names a key the object lacks, [Likely] the whole object is read. The value at the path is read whole, an object or an array too, for `JSON_VALUE` as for `JSON_QUERY` (round 7, B03): `JSON_VALUE('{"a":[1,x]}', '$.a')` and the same call of `JSON_QUERY` got 'x' at position 8, and `JSON_VALUE('{"a":{"k":x}}', '$.a')` got 'x' at position 10. Three starts are told: a character that starts no value, a word that is not exactly `true`, `false` or `null`, and a number that starts with 0 and a digit. A word is the whole run of letters, digits and underscores from a letter, and the error is at its first character (`null1` and `true_` got 'n' and 't', round 8): `tru` got 't', `True` got 'T' and `nullx` got 'n', not the x (all at position 5 in `'{"a":...}'`). That holds whatever follows the run, as in `x.y` [Likely]: no token that starts there is a value. A `true`, `false` or `null` that goes on with another character no word holds (`null.`) is not told, as no test tried it, and nor is what is inside a value of the other kind than a step needs. There is no fix: write the JSON you meant.
- A `strict` path of simple steps (`.name`, `."quoted name"`, `[n]`) that the text lacks, for `JSON_VALUE`. `'strict $.couponCode'` on a text without `couponCode` got "Property cannot be found on the specified JSON path." A lax path, which is the default, returns NULL for the missing property.

Both arguments must be plain text literals (the path of `JSON_QUERY` is optional), and the path a `$` path of those simple steps, with `lax` or `strict` before it or not. There is no finding for a column or any other expression as either argument, for a path of another syntax (a wildcard, a filter, a blank inside), for an empty text, for a text that is JSON, for an error after the value the path reads (the answer was not seen), for a `true`, `false` or `null` that goes on with a character no word holds, as `null.`, for a blank or control character of another kind, a byte order mark or a no-break space, for a `strict` path into a text of a top-level number, text or null, or for `JSON_MODIFY`, which no test tried on a constant. A text or a path written `N'...'` is MCE068's: the check refuses it with Incorrect syntax before it reads the JSON. The check evaluates no other constant: `CAST('abc' AS INT)` passes Validate and fails the run. With a column, a value that is not JSON fails the run with no reason, so guard it with `ISJSON` (MCE108).

```sql
SELECT JSON_VALUE('{"orderId":"ORD-1042"}', 'strict $.couponCode') AS CouponCode
```

Fix: for the strict path, drop `strict` (`fix` applies it). The query could not pass Validate before, so no result it could produce changes. `JSON_VALUE` returns NULL for the missing property.

```sql
SELECT JSON_VALUE('{"orderId":"ORD-1042"}', '$.couponCode') AS CouponCode
```

## 2. SQL Server or MCE refuses it

These fail on Run, or MCE cannot create the output.

### MCE000 error - a syntax error

Triggers: anything SQL Server's grammar refuses. A missing `ON`, an unclosed bracket, a `CASE` without `END`, an incomplete expression, an `AND` with nothing after it. The message names the place ("near WHERE") and the repair. A reserved word written as a table name, `FROM Order`, is MCE020's.

```sql
SELECT s.SubscriberKey
FROM _Sent          AS s
    INNER JOIN _Job AS j
WHERE s.JobID = 1234
```

Fix: follow the message. A dangling `AND` or `OR` is removed by `fix`, and so is an `OPTION (...)` or a `FOR BROWSE` at the end of the query, which MCE refuses as it runs the query inside another one: "Incorrect syntax near the keyword 'OPTION'." and "The FOR BROWSE clause is no longer supported in views." An `OPTION` with `MAXRECURSION` is by hand, and so is anything else. `GROUP BY ALL`, `WITH ROLLUP` and `WITH CUBE` run.

```sql
SELECT s.SubscriberKey
FROM _Sent          AS s
    INNER JOIN _Job AS j
        ON j.JobID = s.JobID
WHERE s.JobID = 1234
```

### MCE003 error - a variable

Triggers: `@name`. MCE SQL has no variables. The `@@` functions of SQL Server, as `@@VERSION`, `@@SPID` or `@@ROWCOUNT`, are no variables and run, but `@@SERVERNAME`, `@@SERVICENAME` and `@@PROCID`, which are MCE063's.

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE DateJoined > @since
```

Fix: write the value in, or compute it (by hand).

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE DateJoined > DATEADD(DAY, -30, GETDATE())
```

### MCE004 error - temp tables and SELECT INTO

Triggers: `#name`, or `SELECT ... INTO`. The results go to the target Data Extension of the Query Activity.

```sql
SELECT SubscriberKey
INTO #keys
FROM _Subscribers
```

Fix: drop the `INTO`. To reuse a result inside the query, write it as a subquery in FROM (by hand).

```sql
SELECT SubscriberKey
FROM _Subscribers
```

### MCE005 error - stored procedures and user-defined functions

Triggers: `EXEC`, a call of a name that starts with `sp_` or `xp_`, and `dbo.name(...)` calls. A column, an alias or a table named `sp_...` is no call, nor is a column list after an alias, `AS sp_d (a)`, or a table hint, `FROM dbo.Orders (NOLOCK)`.

```sql
SELECT dbo.CleanKey(SubscriberKey) AS CleanKey
FROM _Subscribers
```

Fix: use built-in functions or a `CASE` (by hand).

```sql
SELECT LTRIM(RTRIM(SubscriberKey)) AS CleanKey
FROM _Subscribers
```

### MCE008 error, or warning - SELECT * with a join

Triggers: a bare `SELECT *` in a query that joins or applies in the same FROM. It takes the columns of every table, and MCE refuses two of one name: "The column 'JobID' was specified multiple times for 'Qry'." An error when the tables share a column name, a warning when their fields are not known. An `alias.*` of one table beside a join runs, and is MCE009's warning. A star inside a subquery does not count.

```sql
SELECT *
FROM _Sent          AS s
    INNER JOIN _Job AS j
        ON j.JobID = s.JobID
```

Fix: list the columns, each with an alias (by hand).

```sql
SELECT
      s.SubscriberKey
    , j.EmailName
FROM _Sent          AS s
    INNER JOIN _Job AS j
        ON j.JobID = s.JobID
WHERE s.JobID = 1234
```

### MCE010 error - a select item with no name

Triggers: `COUNT(*)`, `a + b`, `GETDATE()` and other computed items with no `AS`. MCE cannot map the item to a Data Extension field. The same in a derived table, an `APPLY` query or a CTE body with no column list of its own, where SQL Server refuses it: "No column name was specified for column 1 of 'd'." `fix` applies the alias there too. After a `*` whose columns are not known for certain, the message says "a column of 'd'" instead of a number. An item that ends in `AS` or an operator gets no `fix`: finish it first.

```sql
SELECT
      SubscriberKey
    , COUNT(*)
FROM _Subscribers
GROUP BY SubscriberKey
```

Fix: add `AS Name` (`fix` applies it and picks a name, so rename it to say what the column holds).

```sql
SELECT
      SubscriberKey
    , COUNT(*) AS Total
FROM _Subscribers
GROUP BY SubscriberKey
```

### MCE011 error - the same output name twice

Triggers: two columns with one name, as `s.JobID` and `j.JobID`. Every column must map to one target field, and MCE answers "The column 'JobID' was specified multiple times for 'Qry'." The same in a derived table, an `APPLY` query or a CTE body, a `*` counting as its columns, where SQL Server refuses it: "The column 'k' was specified multiple times for 'd'." A `*` counts only the columns known for certain: none over `Ent.X` when only the child's own `X` is known, over a derived table whose own `*` does not resolve, or over a table with no fields. There `fix` does not apply the rename, as the query around reads the columns by name: pick the names yourself.

```sql
SELECT
      s.JobID
    , j.JobID
FROM _Sent          AS s
    INNER JOIN _Job AS j
        ON j.JobID = s.JobID
```

Fix: rename one. `fix` applies it and writes `JobID_2`, so pick a name that says what it holds.

```sql
SELECT
      s.JobID AS SentJobID
    , j.JobID
FROM _Sent          AS s
    INNER JOIN _Job AS j
        ON j.JobID = s.JobID
```

### MCE012 error - an empty select list or a trailing comma

Triggers: `SELECT a, FROM T`, or `SELECT FROM T`. Two commas in a row stay MCE000.

```sql
SELECT SubscriberKey,
FROM _Subscribers
```

Fix: remove the comma (`fix` applies it), or add the column.

```sql
SELECT SubscriberKey
FROM _Subscribers
```

### MCE013 error, or warning - ORDER BY with no TOP

Triggers: `ORDER BY` on the query itself, or in a subquery, derived table or CTE, with no `TOP`, `OFFSET ... FETCH` or `FOR XML`. MCE runs the query inside another one, and SQL Server answers "The ORDER BY clause is invalid in views, inline functions, derived tables, subqueries, and common table expressions, unless TOP, OFFSET or FOR XML is also specified." A Data Extension keeps no row order. The `ORDER BY` after a `UNION` sorts the whole query: a `TOP` in an earlier SELECT does not count for it, and one in the last SELECT is a warning. `OFFSET ... FETCH` on the query itself runs.

```sql
SELECT SubscriberKey
FROM _Subscribers
ORDER BY SubscriberKey
```

Fix: remove the `ORDER BY` and sort the results where you read them. Or add `TOP` to keep the first rows. `check` offers "Remove ORDER BY" and `fix` does not apply it, because it drops an ordering you may want.

```sql
SELECT TOP 10
      SubscriberKey
FROM _Subscribers
ORDER BY DateJoined DESC
```

### MCE015 error, or warning - an output name MCE cannot create as a field

Triggers: a top-level output name that starts with an underscore, has characters outside `A-Z a-z 0-9 space _ . -`, is all digits, or is longer than 128 characters. Also a `SELECT *` that resolves to an underscore field, and one over `_EnterpriseAttribute`, whose `_SubscriberID` it outputs. For a `*`, `check` offers "List the columns" only when every column has a name. Data View fields such as `_ContactID` start with an underscore.

It is an error where a field has to be created: a run into a temporary Data Extension, and a save into a new Data Extension. With `--target Name`, or `"target"` in the schema file, the query goes to an existing Data Extension, and it is a warning. A Query Activity into one saved, ran and left an `_Status` column out, as it does for any column the target lacks (seen on the author's org, round 2, D20). Only the underscore name was tried.

```sql
SELECT _ContactID
FROM _MobileAddress
```

Fix: add an alias without the underscore (`fix` applies it). A name with another character gets a rename without it, which `fix` applies when only characters other than letters go. A letter outside A to Z is written without its accent, `Größe` as `Grosse`, and `fix` leaves that rename to you. SQL Studio's Backend refuses such a field name for a run and for a new Data Extension. Into an existing target the rename is by hand, as the column was left out and now fills a field of the new name, if the target has one.

```sql
SELECT _ContactID AS ContactID
FROM _MobileAddress
```

### MCE016 error, or warning - an alias used in WHERE, GROUP BY or HAVING

Triggers: a name given in the select list and used in `WHERE`, `GROUP BY` or `HAVING`. SQL Server reads aliases only in `ORDER BY`. It is an error when every table's fields are known and none has a column of that name. It is a warning when one has, because the query then runs against that column, and when a table's fields are unknown, as that table may have it, a derived table with a `*` over `Ent.X` or over a table it cannot read included. An alias in `GROUP BY` whose item reads a column that is not grouped, `YEAR(x.SignupDate) AS SignupYear` with `GROUP BY SignupYear`, is an error all the same, as the query fails either way. An alias whose own expression reads its name, as `LEFT(ZipCode, 5) AS ZipCode`, proves that column. A copy of the expression, as `GROUP BY LOWER(Category)` after `LOWER(Category) AS Category`, is no use of the alias. A `FROM` with a `PIVOT` or `UNPIVOT` gives a warning at most, and its IN list's names are columns.

```sql
SELECT
      SubscriberKey
    , DATEDIFF(DAY, DateJoined, GETDATE()) AS DaysJoined
FROM _Subscribers
WHERE DaysJoined > 30
```

Fix: repeat the expression (`check` offers it, `fix` does not apply it). An alias of a window function cannot be repeated there: filter on it in a derived table. An aggregate cannot be repeated in `WHERE`: repeat it in `HAVING`.

```sql
SELECT
      SubscriberKey
    , DATEDIFF(DAY, DateJoined, GETDATE()) AS DaysJoined
FROM _Subscribers
WHERE DATEDIFF(DAY, DateJoined, GETDATE()) > 30
```

### MCE017 error, or warning - Text compared with a Number

Triggers: `=` or `<>` between a column of text (Text, Email, EmailAddress, Phone, or the Locale field of a Data Extension) and a Number or Decimal column in `ON` or `WHERE`, also bare columns of a query of one table, and a column `IN` a subquery of the other type. It needs the field types: System Data Views have them, Data Extensions need the schema file. SQL Server converts the Text side to a number, and one value that is not a number fails the whole run. A run that fails shows no reason, and SQL Studio once showed it as 0 rows. `CAST` fails on that value the same way. An error when every row of the text column holds a value that is no number, as MCE087 judges it, as `_Subscribers.EmailAddress` against a number. A warning otherwise.

```sql
SELECT s.JobID
FROM _Sent                  AS s
    INNER JOIN _Subscribers AS sub
        ON sub.SubscriberKey = s.SubscriberID
WHERE s.JobID = 1234
```

Fix: in an `ON`, compare the field of the same name and type when one of the two tables has one, here `SubscriberID` on both (by hand). In a `WHERE`, where that would test the keys instead of filtering, and where there is none, `TRY_CAST` the Text side to `BIGINT` for a Number, or to the field's own `DECIMAL(p, s)`. It gives NULL for a value that is not a number, so that row matches nothing. An email address or a field of words gets no `TRY_CAST`, which would be NULL in every row: compare columns of one type. A column `IN` a subquery of the other type gets no fix.

```sql
SELECT s.JobID
FROM _Sent                  AS s
    INNER JOIN _Subscribers AS sub
        ON sub.SubscriberID = s.SubscriberID
WHERE s.JobID = 1234
```

### MCE019 error - a table name with a space or hyphen and no brackets

Triggers: `FROM My Data Extension`, `FROM Orders-2026`, and a name the schema file lists whose first word is a reserved word, such as `FROM Order Items`.

```sql
SELECT Id
FROM My Data Extension
```

Fix: wrap the name in square brackets. `fix` applies it when the schema file lists the name, as the name decides which words are the name and which is the alias, and writes the name as the file has it. With no listed name, `check` offers it for review: write the brackets by hand, around the name alone.

```sql
SELECT Id
FROM [My Data Extension]
```

### MCE020 error - a reserved word as an alias or a table name

Triggers: `AS Key`, `AS Order`, `AS User` and the other reserved keywords of SQL Server without brackets, as a column alias or a table alias. SQL Server takes a reserved word as a name only in brackets, so the query is a syntax error: "Incorrect syntax near the keyword 'Key'." `AS Key` and `AS Order` got exactly that from the query check. `AS Precision` and `AS Disk` passed it (seen on the author's org, round 2 B19 to B21, and round 5 B03, which tried 31 words as column aliases, one query each: every other word was refused with "Incorrect syntax near the keyword '<Word>'."). `AS Index` got a text of its own, "Incorrect syntax near 'Index'. If this is intended as a part of a table hint, A WITH keyword and parenthesis are now required.", which the message quotes. `Disk` is no reserved word to MCE at all: it passed as a table alias and a qualifier (round 6, B03), and as a column after a dot, a bare column and in ORDER BY (round 7, B02), so the checks read it as a plain name everywhere. `Precision` is no reserved word to MCE either: it passed as a table alias with its qualifier, `FROM Orders AS Precision` with `Precision.OrderID` (round 7, B02), and as a bare column (round 8, B03), so the checks read it as a plain name too, and the `PRECISION` of the type `DOUBLE PRECISION` as part of the type. A word that the list does not reserve, as `Time`, `Zone` or `Date`, is a name. `AS Exec`, `AS System_User` and `AS Current_User` get this error alone, not MCE005's or MCE063's too.

A reserved word written as a table name right after `FROM`, `JOIN`, `APPLY` or a comma of a table list, as `FROM Order`, or after `Ent.`, as `FROM Ent.Order`, is this error too, and SQL Server refuses it whether or not a table of that name exists. The check answered `FROM Order` with "Order is not a known data extension or system data view." (round 2, A42, where no Data Extension of that name existed). A name of several words that starts with a reserved word and that the schema file lists, as `FROM Order Items`, is MCE019's. The clause words that can follow `FROM` while a table is still to be written, as `WHERE` or `ORDER BY`, are MCE000's. `FROM Exec`, `FROM System_User` and `FROM Current_User` get this error alone, as the aliases do.

```sql
SELECT SubscriberKey AS Key
FROM _Subscribers
```

Fix: wrap it in brackets (`fix` applies it, and brackets each use of the name too: a reserved table alias as `[order].Total`, a column of a derived table as `x.[Key]`, and the alias in the `ORDER BY`, `ORDER BY [Order]`), or pick another name. For a table name the brackets name the Data Extension only if one has that name: `FROM [Order]` for a name no Data Extension has fails too [Likely]. A word after an unbracketed table name that could continue the name, `FROM Order Items`, gets the brackets for review, as it may be the name or the alias. For `EXEC`, `SYSTEM_USER` and `CURRENT_USER` pick another name: the check refuses them in brackets too (MCE063).

```sql
SELECT SubscriberKey AS [Key]
FROM _Subscribers
```

### MCE021 error - a table name with a Business Unit MID in front

Triggers: `1234567.Orders`. MCE no longer allows it.

```sql
SELECT OrderID
FROM 1234567.Orders
```

Fix: use a shared Data Extension with the `Ent.` prefix, from a child Business Unit (by hand).

```sql
SELECT OrderID
FROM Ent.Orders
```

### MCE031 error, or warning - LIKE with IN

Triggers: `LIKE IN (...)` is an error. It does not run. A plain `IN` list with a `%` in a value is a warning, because `IN` compares exactly, so `%` is a literal percent sign. A `%` in a subquery of `IN`, as its own `LIKE` pattern, or in a call inside the list is no value of the list. A text in parentheses of its own, `IN (('%a'), 'b')`, is one.

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE EmailAddress LIKE IN ('%@a.com', '%@b.com')
```

Fix: `LIKE` conditions joined with `OR` (`fix` applies it for the error, an `ESCAPE` after the list going with each `LIKE`). The warning has no fix: write the `LIKE` conditions by hand.

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE (EmailAddress LIKE '%@a.com' OR EmailAddress LIKE '%@b.com')
```

### MCE043 error, or warning - a select column that is neither grouped nor aggregated

Triggers: a column in the select list of a grouped `SELECT` that is neither in `GROUP BY` nor inside an aggregate, also inside an expression or a renamed item, in any `SELECT`: a subquery, a derived table, a CTE body and each branch of a `UNION` too. An aggregate with no `GROUP BY`, as `SELECT SubscriberKey, COUNT(*) FROM _Open`, makes all of the rows one group, so the column is refused as well. SQL Server refuses it with "Column ... is invalid in the select list because it is not contained in either an aggregate function or the GROUP BY clause." It is an error where that is certain, and a warning when the `GROUP BY` names the column inside an expression the item does not repeat, or when a bare name in a subquery can be a column of the query around it. A column of the query around is left alone, in a derived table inside a subquery or an `APPLY` too, and an aggregate that reads only that query's columns, as `MAX(o.Notes)` inside a subquery, makes no group there. A column inside a window function, as `LAG(OrderDate) OVER (ORDER BY OrderDate)` with `GROUP BY SubscriberKey`, is refused the same way, and one inside `SUM(SUM(x)) OVER ()` is fine. Left to other rules: a `SELECT` with a syntax error (MCE000), the column of another database's aggregate such as `GROUP_CONCAT` (MCE085), and a column of an item whose alias the `GROUP BY` names (MCE016).

```sql
SELECT
      Status
    , SubscriberKey
    , COUNT(*) AS Total
FROM _Subscribers
GROUP BY Status
```

Fix: add the column to `GROUP BY` (`check` offers it, `fix` does not apply it, as it changes the groups), or wrap it in `MAX()`.

```sql
SELECT
      Status
    , MAX(SubscriberKey)    AS SubscriberKey
    , COUNT(*)              AS Total
FROM _Subscribers
GROUP BY Status
```

### MCE050 error, or warning - the target Data Extension is also read

Triggers: the Data Extension the query writes to also appears in the query, in `FROM` or a join, or in a subquery, and the Query Activity's action is not Update. MCE saves such a Query Activity only with Update. With Update it completed, and with Overwrite it refused to save: "Update Type must be 'Update' or the target data extension 'Orders' cannot appear in the query." (the author's org, item 55), and Append was refused the same way (item 59).

It needs `--target Name`, or `"target"` in the schema file, and the action: `--action update|append|overwrite`, or `"action"` in the schema file. With Append or Overwrite it is an error. With no action it is a warning, as the action is not known. With Update there is no finding.

A read anywhere else in the query counts the same. MCE refused an Append whose query read the target only inside `NOT EXISTS (SELECT ... FROM Target ...)`, the usual way to add only new keys (the author's org, item 59). It refused a `LEFT JOIN` to the target and a target read only in a later `UNION ALL` branch too, both with Append (round 2, D07 and D08). [Likely] a derived table, a CTE body or an `APPLY` query counts as well. The target's name in a block comment or in a text value is no read: those saved with Append and ran (D09, D10). `Ent.Name` in a child Business Unit is the parent's Data Extension, not the child's own target of that name. SQL Studio's Run is not stopped by it, as Run writes into a temporary Data Extension. The app knows the action of the Query Activity it opened, and Save to DE into an existing Data Extension checks it when the query runs again.

```sql
SELECT OrderID
FROM Orders
```

Fix: use the Update action, or read a copy of the Data Extension (by hand, `fix` does not apply it).

### MCE053 error - UNION branches with different column counts

Triggers: a branch of `UNION`, `UNION ALL`, `EXCEPT` or `INTERSECT` with a different number of columns from the first. SQL Server refuses it: "All queries combined using a UNION, INTERSECT or EXCEPT operator must have an equal number of expressions in their target lists." A star counts as the columns it resolves to, in a later branch too, and only when they are known for certain: a star over `Ent.X` when only the child's own `X` is known, over a derived table or CTE whose own `*` does not resolve, or over a table with no fields leaves the branch out. A star over a CTE counts the CTE's columns. A branch that is still being typed, with no column yet or a syntax error, is left to MCE000. The set operations inside a derived table, a CTE body and a subquery are read as well.

```sql
SELECT
      SubscriberKey
    , Status
FROM _Subscribers

UNION ALL

SELECT SubscriberKey
FROM _Unsubscribe
WHERE JobID = 1234
```

Fix: give every branch the same columns in the same order, with types that match (by hand).

```sql
SELECT
      SubscriberKey
    , Status
FROM _Subscribers

UNION ALL

SELECT
      SubscriberKey
    , 'unsubscribed' AS Status
FROM _Unsubscribe
WHERE JobID = 1234
```

### MCE060 error - unbalanced brackets or an unterminated string

Triggers: a `(` with no `)`, an open `[` or quote, an unclosed `/*`.

```sql
SELECT COUNT(SubscriberKey AS Total
FROM _Subscribers
```

Fix: close it, as the message says (by hand).

```sql
SELECT COUNT(SubscriberKey) AS Total
FROM _Subscribers
```

### MCE061 - off

The unknown-table rule is off in SQL Studio and in this script, because a partial schema would make every other table look unknown. MCE072 and MCE073 report unknown tables instead.

### MCE062 warning, or error - a column that is not on its table

Triggers: a column that its table does not have. It reads the bare columns of a SELECT that reads one table (`Col`, the form of the style guide), in the top-level query, in each branch of a top-level `UNION`, `EXCEPT` or `INTERSECT`, in a derived table and in a `WITH` body, in every clause: the select list, `WHERE`, `GROUP BY`, `HAVING` and `ORDER BY`, inside calls and `CASE`. An alias of the select list is no column, nor is a window name. A misspelt column in `GROUP BY`, `HAVING` or `ORDER BY` gets this finding alone, with its fix, and no MCE043, MCE080 or MCE081 beside it. It is a warning, as a field list can be out of date, and an error where the query fails whether the column exists or not: a column that is in no aggregate and not in the `GROUP BY`, one outside the select list in the `ORDER BY` of a `SELECT DISTINCT`, a `GROUP BY` typo that leaves out a column of the select list, and a name MCE cannot create as a field, as `_Statuss`. The message says why. It reads the prefixed columns (`alias.Col`) of every `SELECT` too, in every clause: the select list, `WHERE`, `ON`, `GROUP BY`, `HAVING` and `ORDER BY`, inside calls and `CASE`, against the table the prefix names in that `SELECT`, or in the query that a subquery reads through. A prefixed column of a derived table or a CTE (`d.Col`) is for you to check against its select list. A bare name in a subquery or an `APPLY` query can be a column of the query around it, so it counts only when no table around it has that column, and only when the schema file lists every one of those tables with its fields. Otherwise check that name against the fields by hand. A name in double quotes, `"Col"`, is a column as `[Col]` is, as MCE runs with QUOTED_IDENTIFIER on, but where a text is meant it is MCE096's. It runs for System Data Views, and for Data Extensions that the schema file lists with fields. The letter case alone is no finding.

```sql
SELECT
      SubscriberKeyy
    , EmailAddress
FROM _Subscribers
```

Fix: the field named in the message (`fix` applies it when the only difference is a leading underscore or the letter case, as `_SMTPBounceReason` to `SMTPBounceReason`). Any other near field, one or two letters away, needs your review: `fix` leaves it. A column in `WHERE` or inside a call is renamed with no `AS`. The fix renames every use of the column, as `DeviceID` in the select list and in `GROUP BY`, or none.

```sql
SELECT
      SubscriberKey
    , EmailAddress
FROM _Subscribers
```

### MCE074 error - what SQL Server 2025 added

Triggers: `REGEXP_LIKE` and the other `REGEXP_*` functions, `EDIT_DISTANCE`, `JARO_WINKLER_*`, `JSON_ARRAYAGG`, `JSON_OBJECTAGG`, `JSON_CONTAINS`, `UNISTR`, `BASE64_ENCODE`, `BASE64_DECODE`, `PRODUCT`, the vector functions, the bare `CURRENT_DATE`, the `||` operator, `RETURNING` in the JSON functions, a cast to `JSON` or `VECTOR`, and `SUBSTRING` with two arguments. MCE runs SQL Server 2022. The org answered `'REGEXP_LIKE' is not a recognized built-in function name`, the same for `REGEXP_SUBSTR` and `JSON_CONTAINS`, and "Incorrect syntax near the keyword 'CURRENT_DATE'".

```sql
SELECT
      JobID
    , SUBSTRING(EmailName, 3) AS Tail
FROM _Job
```

Fix: the 2022 form that the message gives. `fix` applies `CURRENT_DATE` to `CAST(GETDATE() AS DATE)`, `SUBSTRING` with a third argument of `2147483647`, and `RETURNING` removal where it is safe. Use `LIKE` or `PATINDEX(pattern, text) > 0` for a pattern test, and `CONCAT(a, b)` for `||`.

```sql
SELECT
      JobID
    , SUBSTRING(EmailName, 3, 2147483647) AS Tail
FROM _Job
```

### MCE075 error - the WINDOW clause

Triggers: a `WINDOW name AS (...)` clause. The org answered "Incorrect syntax near 'WINDOW'.", though the database runs at the level 160 the clause needs: [Likely] as MCE runs the query inside a view or a derived table. `IGNORE NULLS` and `RESPECT NULLS` run.

```sql
SELECT OrderID
    , COUNT(*) OVER w AS Total
FROM Orders
WINDOW w AS (PARTITION BY SubscriberKey)
```

Fix: write each window into the `OVER` that names it (`fix` applies it).

```sql
SELECT
      OrderID
    , COUNT(*) OVER (PARTITION BY SubscriberKey) AS Total
FROM Orders
```

### MCE076 error - a window function SQL Server refuses

Triggers: ten cases, each with SQL Server's own answer.

- A window function in `WHERE`, `GROUP BY`, `HAVING` or a join's `ON`: "Windowed functions can only appear in the SELECT or ORDER BY clauses."
- A window function inside an aggregate, inside another window function or in an `OVER`: "Windowed functions cannot be used in the context of another windowed function or aggregate." An aggregate inside a window function is fine.
- `DISTINCT` in an aggregate with `OVER`: "Use of DISTINCT is not allowed with the OVER clause."
- `ROW_NUMBER`, `RANK`, `DENSE_RANK`, `NTILE`, `LAG`, `LEAD`, `FIRST_VALUE`, `LAST_VALUE`, `CUME_DIST`, `PERCENT_RANK`, `PERCENTILE_CONT` or `PERCENTILE_DISC` with no `OVER`. Seen for `PERCENTILE_CONT`, [Likely] the same for the others.
- The same functions, `PERCENTILE_*` aside, with an `OVER` that has no `ORDER BY`: "The function 'ROW_NUMBER' must have an OVER clause with ORDER BY."
- `ROWS` or `RANGE` in the `OVER` of `ROW_NUMBER`, `RANK`, `DENSE_RANK`, `NTILE`, `LAG`, `LEAD`, `CUME_DIST` or `PERCENT_RANK`: "The function 'ROW_NUMBER' may not have a window frame." `fix` removes the frame, as these functions read none. A column named `Range` or `Rows` is no frame.
- `ROWS` or `RANGE` with no `ORDER BY` in the `OVER` of an aggregate: "Window frame with ROWS or RANGE must have an ORDER BY clause."
- `RANGE` with a number of rows, `RANGE BETWEEN 1 PRECEDING AND CURRENT ROW`: "RANGE is only supported with UNBOUNDED and CURRENT ROW window frame delimiters." Write `ROWS` for a number of rows.
- `ORDER BY` in the `OVER` of `PERCENTILE_CONT` or `PERCENTILE_DISC`: "The function 'PERCENTILE_CONT' may not have ORDER BY in OVER clause." Its `WITHIN GROUP (ORDER BY ...)` sets the order.
- `STRING_AGG` with `OVER`: "The function 'STRING_AGG' is not a valid windowing function, and cannot be used with the OVER clause."

```sql
SELECT JobID
FROM _Job
WHERE ROW_NUMBER() OVER (ORDER BY JobID) = 1
```

Fix: number the rows in a subquery's SELECT, and filter on the number outside it (by hand). For `COUNT(DISTINCT x) OVER (PARTITION BY p)`, `fix` writes the count with two `DENSE_RANK` calls, which gives the same count as `COUNT(DISTINCT)`, also when x holds NULLs. It does not when x holds no column, as `COUNT(DISTINCT -1)`.

```sql
SELECT JobID
FROM (
    SELECT
          JobID
        , ROW_NUMBER() OVER (ORDER BY JobID) AS RowNumber
    FROM _Job
) AS numbered
WHERE RowNumber = 1
```

### MCE079 error - an aggregate where SQL Server refuses it

Triggers: an aggregate such as `COUNT(*)` or `MAX(x)` with no `OVER` in `WHERE`, in the `ON` of a join or in `GROUP BY`, or inside another aggregate, as `SUM(MAX(x))`. SQL Server answers "An aggregate may not appear in the WHERE clause unless it is in a subquery contained in a HAVING clause or a select list, and the column being aggregated is an outer reference." for `WHERE`, and "Cannot perform an aggregate function on an expression containing an aggregate or a subquery." for one inside another. `SUM(COUNT(*)) OVER ()` is fine. For one aggregate inside another, `check` says to add `OVER ()` to the outer one, but not in `HAVING`, which takes no window function. An aggregate of the query around in a subquery's `WHERE` is left alone: SQL Server takes it only when that subquery sits in the select list or the `HAVING`.

```sql
SELECT SubscriberKey
FROM _Click
WHERE
    JobID = 1234
    AND COUNT(*) > 1
GROUP BY SubscriberKey
```

Fix: test the aggregate in `HAVING`, after the groups are made (by hand).

```sql
SELECT SubscriberKey
FROM _Click
WHERE JobID = 1234
GROUP BY SubscriberKey
HAVING COUNT(*) > 1
```

### MCE080 error - a HAVING or ORDER BY column that is neither grouped nor aggregated

Triggers: a column in the `HAVING` or the `ORDER BY` of a grouped `SELECT` that is neither in `GROUP BY` nor inside an aggregate. SQL Server answers "Column ... is invalid in the HAVING clause because it is not contained in either an aggregate function or the GROUP BY clause.", and the same for `ORDER BY`. An alias of the select list and a position number are fine in `ORDER BY`. The `ORDER BY` of a later `UNION` operand in parentheses is that operand's own, and is read the same way.

```sql
SELECT
      Domain
    , COUNT(*) AS Total
FROM _Subscribers
GROUP BY Domain
HAVING Status = 'active'
```

Fix: a condition on the rows goes in `WHERE`, and a sort key needs `GROUP BY` or an aggregate (by hand).

```sql
SELECT
      Domain
    , COUNT(*) AS Total
FROM _Subscribers
WHERE Status = 'active'
GROUP BY Domain
```

### MCE081 error - a GROUP BY or ORDER BY item SQL Server refuses

Triggers: `GROUP BY 1`, which other databases read as the first column. SQL Server answers "Each GROUP BY expression must contain at least one column that is not an outer reference." Also an `ORDER BY` number past the select list ("The ORDER BY position number 3 is out of range of the number of items in the select list."), where a star's columns are known for certain, an `ORDER BY` text ("A constant expression was encountered in the ORDER BY list, position 1."), and an `ORDER BY` column that no select list of a `SELECT DISTINCT` or of a `UNION` names ("ORDER BY items must appear in the select list if SELECT DISTINCT is specified."). A `*` names its columns when they are known, and the `ORDER BY` inside a later operand in parentheses, `UNION ALL (SELECT TOP 5 ... ORDER BY Price)`, sorts that operand alone.

```sql
SELECT
      Domain
    , COUNT(*) AS Total
FROM _Subscribers
GROUP BY 1
```

Fix: write the column (`check` offers it for `GROUP BY` and a number, `fix` does not apply it, as it guesses the column you meant).

```sql
SELECT
      Domain
    , COUNT(*) AS Total
FROM _Subscribers
GROUP BY Domain
```

### MCE082 error - a name that binds to no table or to two

Triggers: two tables of one `FROM` with the same alias ("The correlation name 's' is specified multiple times in a FROM clause."), a prefix that names no table the column can see, as a table joined after the `ON` or a table's own name where it has an alias ("The multi-part identifier "o.JobID" could not be bound."), a star whose prefix names no table of its `FROM`, as `sz.*` for `_Sent AS s` ("The column prefix 'sz' does not match with a table name or alias name used in the query."), and a bare column that two joined tables have, when the fields of each are known ("Ambiguous column name 'SubscriberKey'."). A derived table's `*` over a CTE gives the CTE's columns, not those of a table of that name. A derived table cannot see the tables beside it, and an `ON` only the tables joined before it.

```sql
SELECT
      s.SubscriberKey
    , j.EmailName
FROM _Sent          AS s
    INNER JOIN _Job AS j
        ON j.JobID = o.JobID
WHERE s.JobID = 1234
```

Fix: write the alias of the table you mean (by hand). For a table named by its own name where it has an alias, `fix` writes the alias, and for an ambiguous column `check` offers the prefix of each table. `fix` leaves the alias where it would compare a column with itself, as `o.SubscriberKey = Orders.SubscriberKey`, or where the table also has an alias in the query around, as in a correlated `NOT EXISTS`: there the outer alias is likely the one meant, so write it by hand.

```sql
SELECT
      s.SubscriberKey
    , j.EmailName
FROM _Sent          AS s
    INNER JOIN _Job AS j
        ON j.JobID = s.JobID
WHERE s.JobID = 1234
```

### MCE083 error - a subquery that gives more than one column

Triggers: a subquery after `IN`, or one that gives a value, with more than one column. SQL Server answers "Only one expression can be specified in the select list when the subquery is not introduced with EXISTS." A subquery after `EXISTS` may list any columns, and one with `FOR JSON` gives one text. A derived table is no subquery, also one that opens a join in parentheses. A `*` counts the columns known for certain, and a `*` over a CTE the CTE's.

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE
    SubscriberKey IN (
        SELECT
              SubscriberKey
            , EventDate
        FROM _Bounce
        WHERE JobID = 1234
    )
```

Fix: keep the one column that the condition compares (by hand).

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE
    SubscriberKey IN (
        SELECT SubscriberKey
        FROM _Bounce
        WHERE JobID = 1234
    )
```

### MCE071 warning - a send-log join that leaves out keys

Triggers: a join of one send-log view (`_Sent`, `_Open`, `_Click`, `_Bounce`, `_Complaint`, `_Unsubscribe`) to another on fewer than JobID, ListID, BatchID and SubscriberID. Those four identify one send to one subscriber. Fewer repeat rows. SubscriberKey counts for SubscriberID. A join to `_Job` is fine.

```sql
SELECT s.SubscriberKey
FROM _Sent              AS s
    INNER JOIN _Open    AS o
        ON o.JobID = s.JobID
WHERE s.JobID = 1234
```

Fix: add the missing conditions (`check` offers it, `fix` does not apply it, as it changes the rows).

```sql
SELECT s.SubscriberKey
FROM _Sent              AS s
    INNER JOIN _Open    AS o
        ON o.JobID = s.JobID
        AND o.ListID = s.ListID
        AND o.BatchID = s.BatchID
        AND o.SubscriberID = s.SubscriberID
WHERE s.JobID = 1234
```

### MCE085 error - a function of another SQL dialect

Triggers: a function of MySQL, PostgreSQL or Oracle that SQL Server does not have: `LENGTH`, `NOW()`, `IFNULL`, `NVL`, `SUBSTR`, `INSTR`, `DATE_TRUNC`, `GROUP_CONCAT`, `LISTAGG`, `UCASE`, `LCASE`, `CEIL`, `POW`, `TO_CHAR` and more. Also an AMPscript or SSJS function written in a query: `GUID()`, `Lowercase`, `Uppercase`, `ProperCase`, `IndexOf`, `Domain`, `Empty`, `FormatNumber`, `FormatDate`, `DateParse`, `StringToDate`, `SystemDateToLocalDate`, `LocalDateToSystemDate`, `AttributeValue`, `Lookup`, `LookupRows`, `LookupOrderedRows`, `RowCount` and `DataExtensionRowCount`. The message says it is an AMPscript function and names the T-SQL to use, such as `NEWID()` for `GUID()` or a join for `Lookup`. SQL Server answers "'UCASE' is not a recognized built-in function name.", and for `IF`, `TRUNCATE` and `RowCount`, which are reserved words, "Incorrect syntax near the keyword 'IF'." Only names SQL Server certainly lacks are checked. MCE085 does not report the ODBC escape `{fn UCASE(x)}`, but SQL Studio's parser reports it as MCE000, and MCE has not been seen running it. Write `UPPER(x)`.

```sql
SELECT
      SubscriberKey
    , UCASE(EmailAddress) AS Email
FROM _Subscribers
```

Fix: the SQL Server function the message names. `fix` applies it where the swap is exact: `UCASE` and `Uppercase` to `UPPER`, `LCASE` and `Lowercase` to `LOWER`, `NOW()` to `GETDATE()`, `CURDATE()` to `CAST(GETDATE() AS DATE)`, `DAYOFMONTH` to `DAY`, `CEIL` to `CEILING`, `HOUR`, `MINUTE`, `SECOND`, `QUARTER` and `DAYOFYEAR` to `DATEPART`, `STDDEV_SAMP` and `STDDEV_POP` to `STDEV` and `STDEVP`, `VAR_SAMP` and `VAR_POP` to `VAR` and `VARP`, and `SUBSTR` to `SUBSTRING` from a start of 1 or more with a plain number as the length. It applies `IFNULL` and `NVL` to `COALESCE`, `NVL2` to `IIF(x IS NOT NULL, a, b)` and `IF` to `IIF` only when the values are known to be of one kind, as `COALESCE(Email, 0)` turns every email into a number and fails, and `IF` only when its first value compares or tests. `LOCATE(a, b)` becomes `CHARINDEX(a, b)` for a text to find that is a literal and not empty. `COALESCE`, not `ISNULL`: `ISNULL` cuts the second value to the type of the first. `check` offers these too, and `fix` does not apply them, as they change results: `LENGTH` to `LEN`, which leaves out trailing spaces, `INSTR` to `CHARINDEX`, which takes the two values the other way round, `LN` to `LOG`, which fails for 0 or below, `POW` to `POWER`, `MOD(a, b)` to `a % b`, `GROUP_CONCAT` or `LISTAGG` to `STRING_AGG`, `CURDATE()` beside `+` or `-` to `CAST(CAST(GETDATE() AS DATE) AS DATETIME)`, and the swaps above for values not known to be of one kind. `DATE_TRUNC('month', x)` becomes `DATETRUNC(MONTH, x)`, a week `DATETRUNC(ISO_WEEK, x)`, which starts on Monday as PostgreSQL's week does, and the message names the part the fix writes. MCE's Validate accepts DATETRUNC (seen on the author's org): `check` offers it, `fix` does not apply it, as the type it returns can differ. AMPscript's other functions have no fix either: `GUID()` gives a text in lower case, and `NEWID()` a uniqueidentifier that SQL Server writes in capitals.

```sql
SELECT
      SubscriberKey
    , UPPER(EmailAddress) AS Email
FROM _Subscribers
```

### MCE086 error, or warning - a call SQL Server refuses

Triggers: the wrong number of arguments (`DATEADD(DAY, 1)`, `LEFT(x)`, `IIF(a, b)`, `ISNULL(x)`, `CONCAT(x)`, `GETDATE(1)`, `SUBSTRING(x)`), a date part the function does not take (`DATEADD(DAYS, ...)`, `DATEDIFF('day', ...)`), and a type `CAST` or `CONVERT` cannot have (`VARCHAR(9000)`, `NVARCHAR(5000)`, `DECIMAL(39, 2)`, `DECIMAL(5, 6)`, `VARCHAR(0)`, `BOOLEAN`). SQL Server answers "The dateadd function requires 3 argument(s).", "'DAYS' is not a recognized dateadd option." or, for `DATEPART('year', x)`, "Invalid parameter 1 specified for datepart." (seen on the author's org). A `CONVERT` style SQL Server does not have, such as 999, is a warning, and an error for a date converted to text, as `CONVERT(VARCHAR(10), DateJoined, 999)` validates and its run fails with no reason (seen on the author's org).

```sql
SELECT
      SubscriberKey
    , DATEADD(DAYS, 7, DateJoined) AS WeekLater
FROM _Subscribers
```

Fix: `fix` applies it to a date part: `DAY` for `DAYS`, and the part without its quotes. `WEEKDAYS` in `DATEADD` or `DATEDIFF` gets `WEEKDAY` (`check` offers it, `fix` does not apply it, as `WEEKDAY` counts every day there, not working days). A length past the largest gets `MAX` and a precision past 38 gets 38 (`check` offers them for `VARCHAR`, `NVARCHAR`, `VARBINARY`, `DECIMAL` and `NUMERIC`, `fix` does not apply them, as they change the values). `CHAR`, `NCHAR` and `BINARY` take no `MAX`: write `VARCHAR(MAX)`, `NVARCHAR(MAX)` or `VARBINARY(MAX)`. The rest by hand, with the count, the type or the style the message gives. `VARCHAR(MAX)` holds more than 8,000 characters. A style of a conversion to a number type, `CONVERT(INT, x, 999)`, is not reported.

```sql
SELECT
      SubscriberKey
    , DATEADD(DAY, 7, DateJoined) AS WeekLater
FROM _Subscribers
```

### MCE087 error, or warning - a Text field compared with a number

Triggers: a Text field compared with a number, `Status = 1`, `Status IN (1, 2)`, `BETWEEN 1 AND 5` or `CASE Status WHEN 1`. SQL Server converts every value of the Text field to a number, and the first one that is no number fails the run, with no reason given. An error only when every row holds a value that is no number: an email address, or a Data View field whose full list of values holds words alone, as `_Subscribers.SubscriberType`, in a field that holds no NULL, in a table no outer join leaves out. A Data Extension's email address counts when it is the primary key or the schema says it is not nullable. A warning with no fix when such a field may be NULL or `''` in every row, as `''` converts to 0, so `_Subscribers.Status = 1` and `_Job.BccEmail = 1` can run, and when its list of values is a sample, as `_Job.Category`. A warning otherwise: a Text field of numbers runs. Two columns compared, and a column `IN` a subquery of the other type, are MCE017's. It needs the field types: Data Views have them, Data Extensions need the schema file. A Data Extension's Locale field is text too, a varchar of 5 characters (seen on the author's org), so `LocaleCode = 1033` is a warning. The Locale of a Data View, `_Subscribers.Locale`, was not tested, so `Locale = 1033` there gets nothing.

```sql
SELECT
      SubscriberKey
    , EmailAddress
FROM _Subscribers
WHERE Status = 1
```

Fix: compare with a text value (by hand). For the warning on a Text field of numbers, `check` offers to write the number as a text, and `fix` does not apply it: `'01'` matches `1` and not `'1'`.

```sql
SELECT
      SubscriberKey
    , EmailAddress
FROM _Subscribers
WHERE Status = 'active'
```

### MCE101 error - TABLESAMPLE on a Data View

Triggers: `TABLESAMPLE` after a System Data View. SQL Server answers "The TABLESAMPLE clause can only be used with local tables.", and a Data View is none. `WITH (NOLOCK)` runs.

```sql
SELECT SubscriberKey
FROM _Subscribers TABLESAMPLE (10 PERCENT)
```

Fix: remove it (by hand: `check` offers it, and `fix` does not apply it, as the query then reads every row). For a random share of the rows, filter on `ABS(CHECKSUM(NEWID())) % 100`.

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE ABS(CHECKSUM(NEWID())) % 100 < 10
```

### MCE096 error, or warning - a word in double quotes where a text is meant

Triggers: a word in double quotes where a text value belongs: `Status = "active"`, `IN ("a", "b")`, `LIKE "%@gmail.com"`, `THEN "Yes"`, `AT TIME ZONE "UTC"`, `TRIM("x" FROM Code)`, or a text argument such as `CHARINDEX("Manager", JobTitle)`. MCE runs with QUOTED_IDENTIFIER on, so SQL Server reads the word as a column name, and `"SubscriberKey"` gives the column's value (seen on the author's org). An error when no table of the query has such a column and the schema knows every table, as SQL Server answers "Invalid column name 'active'.". A warning when a table could have it, as a Data Extension the schema file does not list. A word that names a column is left alone, and so are an alias in double quotes, `AS "Name"`, and the IN list of a `PIVOT` or an `UNPIVOT`, `FOR Status IN ("Active", "Held")`, whose items are column names.

```sql
SELECT
      SubscriberKey
    , EmailAddress
FROM _Subscribers
WHERE Status = "active"
```

Fix: single quotes around the text (`check` offers it, `fix` does not apply it, as it changes what the query means).

```sql
SELECT
      SubscriberKey
    , EmailAddress
FROM _Subscribers
WHERE Status = 'active'
```

### MCE098 error - STRING_AGG of a varchar field with a text separator

Triggers: `STRING_AGG(Status, ',')` over `_Subscribers.Status`, a varchar field. MCE writes the separator as nvarchar, and SQL Server answers "Argument data type nvarchar is invalid for argument 2 of string_agg function." (seen on the author's org). Only a field known to be varchar counts: `_Subscribers.Status`, and the Locale field of a Data Extension, a varchar of 5 characters (seen on the author's org). A separator that joins a text value with `+`, as `CHAR(59) + ' '`, is nvarchar too, while `CHAR(59)` alone is varchar and passes.

```sql
SELECT
      Domain
    , STRING_AGG(Status, ',') AS Statuses
FROM _Subscribers
GROUP BY Domain
```

Fix: cast the value to `NVARCHAR(MAX)` (`fix` applies it).

```sql
SELECT
      Domain
    , STRING_AGG(CAST(Status AS NVARCHAR(MAX)), ',') AS Statuses
FROM _Subscribers
GROUP BY Domain
```

### MCE100 error - a line comment

Triggers: a `--` comment, wherever it sits: at the end of a line, on a line of its own, before `SELECT`, or closing the query. Validate accepts it and ends it with its line, as any SQL editor does. The save of a Query Activity treats a line comment as never closed, so everything below it becomes part of the comment (seen on the author's org, items 60 to 62). A comment with query after it failed the save with "The multi-part identifier ... could not be bound." or "Invalid column name". One before `SELECT` failed it with "Cannot find table 0." One that closes the last line passed the save, and the run failed with no reason, with a line break after it too. A `--` inside a text value, and a `/* */` comment, are fine. A text of comments alone has no query below a comment and is not reported. Each comment is a finding of its own.

```sql
SELECT
      SubscriberKey -- the key
    , EmailAddress
FROM _Subscribers
```

Fix: write it as a block comment (`fix` applies it), exactly as `format` writes a line comment. A comment that holds `/*` or `*/` has no fix, as T-SQL nests block comments: take those characters out first.

```sql
SELECT
      SubscriberKey /* the key */
    , EmailAddress
FROM _Subscribers
```

### MCE102 error - a number or a date difference that overflows an int

Triggers: the number of `DATEADD` is an int, and a result of `DATEDIFF` is one. SQL Server answers a `DATEADD` number past 2147483647 or below -2147483648 with "Arithmetic overflow error converting expression to data type int.", and a `DATEDIFF` that counts past an int with "The datediff function resulted in an overflow." Unix milliseconds pass an int on 25 January 1970, so this is the usual query that converts them to a date. It reports four cases:

- `DATEADD` in any date part with a whole-number literal outside the int range, as in the example.
- `DATEADD` in `MILLISECOND`, `MICROSECOND` or `NANOSECOND` (or `MS`, `MCS`, `NS`) from the Unix epoch, `'1970-01-01'` or the like, with a plain column as the number, or a `CAST` or `CONVERT` of it to an integer type. A column the schema file lists as a Number, Date or Boolean field is left alone.
- `DATEDIFF`, not `DATEDIFF_BIG`, in one of those date parts with the Unix epoch as either date.
- `DATEDIFF` in `SECOND` (or `SS`, `S`), `MILLISECOND` (`MS`), `MICROSECOND` (`MCS`) or `NANOSECOND` (`NS`) over more than 2,147,483,647 of them: about 68 years, 24.8 days, 35.8 minutes and 2.1 seconds. Validate passed `DATEDIFF(SECOND, '1900-01-01', DateJoined)`, and the run failed with no reason (round 2, C12), with only "Automation failed due to system error." in the Action Log (round 3, G06). With a date constant as one side and `GETDATE()`, `SYSDATETIME()`, `CURRENT_TIMESTAMP`, `GETUTCDATE()`, `SYSUTCDATETIME()` or `SYSDATETIMEOFFSET()` as the other, it is an error when the span passes the int. In `SECOND`, with a plain column as the other side, it is a warning when the constant is more than 68 years from today, as one row with a date that far from the constant fails the whole run, and the message says the date from which a value fails. A constant within 68 years of today, as `'1970-01-01'` until 2038, gets no finding, against a column or now. The smaller parts last 24.8 days at most, which no constant stays within for long: against a column any date constant is a warning, as a date more than that from it, either way, fails the run, and against now a constant within the int is a warning that names the moment from which every run fails. Two date constants further apart than the int lasts are an error, as they fail every run. A whole number counts as the date it is, n days after 1900-01-01 where SQL Server takes a date: `DATEDIFF(SECOND, 0, GETDATE())` passed Validate and failed the run (round 5, B07), and the message names 1900-01-01. The Unix epoch in `MILLISECOND` and the smaller parts is the third case above, an error against anything.
- A `*` of ints with a whole-number literal as one factor, whose product passes 2147483647. `SubscriberID * 1000000000` passed Validate and failed the run with no reason, and `CONVERT(BIGINT, SubscriberID) * 1000000000` ran (round 2, C06 and C07). It is an error where every row fails: two literals, and a `DATEDIFF` from a date constant to `GETDATE()` or another constant times the literal, as Unix milliseconds `DATEDIFF(SECOND, '1970-01-01', GETDATE()) * 1000`, or from the Unix epoch to a column, as every real date after 25 January 1970 fails. It is a warning for a `DATEDIFF` to now that passes the int within 10 years, for a `DATEDIFF` from another constant to a column, and for a Number field or a `CAST` to `INT` times a literal of 1,000 or more, with the value from which a row fails. A smaller literal, as `Quantity * 100`, a decimal, a `BIGINT` and a literal past 2147483647, which is a decimal constant, get nothing. Fix: `CAST` the column `AS BIGINT`, or use `DATEDIFF_BIG` (`check` offers it, `fix` does not apply it, as the column's type widens).

An MCE Number field holds an int, so a bigint such as Unix milliseconds needs a Text or Decimal field.

```sql
SELECT DATEADD(MILLISECOND, 1791936000123, '1970-01-01') AS CreatedAtUTC
```

Fix: split the number into seconds and milliseconds, which each fit an int. `fix` applies it for `MILLISECOND`, with `CONVERT(BIGINT, x)` for a column, and the seconds still pass an int after 19 January 2038. For `DATEDIFF`, `check` offers `DATEDIFF_BIG`, which gives the same value as a bigint, and `fix` does not apply it, as the column's type becomes bigint. The same fix serves `DATEDIFF` in seconds and in the smaller parts.

```sql
SELECT DATEADD(MILLISECOND, 123, DATEADD(SECOND, 1791936000, '1970-01-01')) AS CreatedAtUTC
```

### MCE103 warning - a negative length in LEFT, RIGHT or SUBSTRING

Triggers: the length of `LEFT` or `RIGHT` (their second argument) or of `SUBSTRING` (its third) is `CHARINDEX(...) - n` or `PATINDEX(...) - n`, n a whole number from 1. A value without the character gives 0 there, so the length is below 0, and SQL Server answers "Invalid length parameter passed to the LEFT or SUBSTRING function." MCE does not show that text. The query passed Validate and the save, and the run failed with status FatalError and no reason (seen on the author's org). `RIGHT(c.Note, CHARINDEX('@', c.Note) - 1)` failed the same way (round 5, B05). It fails only when a row lacks the character, so this is a warning. There is no finding where the query guards the call:

- the call sits in the `THEN` of a `CASE WHEN`, or the true value of an `IIF`, whose condition tests the same `CHARINDEX` or `PATINDEX` (`> 0`, `>= 1`, `<> 0`) or a `LIKE '%c%'` of the same column. It may sit in the `ELSE` when the condition says the character is missing (`= 0`, `NOT LIKE`).
- the `WHERE` of the same `SELECT` has such a test among conditions joined by `AND`, for a call outside that `WHERE` and the joins' `ON`. SQL Server promises no order for the conditions of a `WHERE`, so `WHERE x LIKE '%@%' AND LEFT(x, CHARINDEX('@', x) - 1) = 'a'` can still fail. Put such a call in a `CASE`, which keeps its order.
- the text searched has the search text added to its end, as `CHARINDEX('@', x + '@')`, which always finds one.

An `OR` in the condition, a guard in another `SELECT` or in a derived table, and any other test are not read, so the call is reported. A `CASE` guards no call inside an aggregate inside it, as `MAX(LEFT(...))` in a `THEN`, since SQL Server works out the aggregate first. Put the `CASE` inside the aggregate instead.

```sql
SELECT
      SubscriberKey
    , LEFT(SubscriberKey, CHARINDEX('@', SubscriberKey) - 1) AS UserName
FROM _Subscribers
```

Fix: wrap the `CHARINDEX` in `NULLIF(..., 0)` (`fix` applies it). `LEFT`, `RIGHT` and `SUBSTRING` then get a NULL length and return NULL for that row, where the whole run failed. No result the query could produce changes. With `- 2` or more, a match before that position still gives a negative length, which the wrap leaves.

```sql
SELECT
      SubscriberKey
    , LEFT(SubscriberKey, NULLIF(CHARINDEX('@', SubscriberKey), 0) - 1) AS UserName
FROM _Subscribers
```

### MCE105 error - an email address converted to a number

Triggers: a `CAST` or `CONVERT` to `INT`, `BIGINT`, `SMALLINT`, `TINYINT`, `DECIMAL`, `NUMERIC`, `FLOAT`, `REAL`, `MONEY`, `SMALLMONEY` or `BIT` (`INTEGER`, `DEC` and `DOUBLE PRECISION` too) of a plain reference to a field the schema types as an email address. That is a Data Extension field of type `EmailAddress`, and the Data View fields typed `Email`: `_Subscribers.EmailAddress`, `_Job.FromEmail`, `_Job.TestEmailAddr` and `_Job.BccEmail`. It also applies when `LOWER`, `UPPER`, `TRIM`, `LTRIM` or `RTRIM` with one argument wraps the field, as `CAST(LOWER(EmailAddress) AS INT)`. `TRY_CAST`, `TRY_CONVERT` and `TRY_PARSE` get nothing, and neither does a field the schema types as Text, such as `_ListSubscribers.EmailAddress`. A field of a derived table or a CTE has no type, so it gets nothing either. Nor does a call in a `CASE` or an `IIF` whose condition names the field, as `CASE WHEN ISNUMERIC(EmailAddress) = 1 THEN CAST(EmailAddress AS INT) END`, whose condition keeps every address from the cast.

An email address holds an @, so it is never a number, and the conversion fails the run for every row that has an address. `CAST(sub.EmailAddress AS INT)` passed Validate and the save, and the run failed with status FatalError and no reason (seen on the author's org). Automation Studio's Action Log of that run quoted the address: "Query failed during execution. Error: Conversion failed when converting the nvarchar value '<address>' to data type int." Deleting the Query Activity does not delete its log, so the address stays there. The log is personal data. For a conversion to `DECIMAL` the log gave only "Automation failed due to system error." with no value. A text converted to `SMALLINT`, `TINYINT` and `BIT` quoted the value as `INT` does, and one to `BIGINT` gave only the system-error line as `DECIMAL` does (round 6, B02). `FLOAT`, `REAL`, `MONEY` and `SMALLMONEY` were not tried. The message says the log quotes the address for `INT`, `INTEGER`, `SMALLINT`, `TINYINT` and `BIT` only. It is an error although a field that is NULL or `''` in every row would run, as `''` converts to 0: a row with an address always fails.

```sql
SELECT
      SubscriberKey
    , CAST(EmailAddress AS INT) AS EmailNumber
FROM _Subscribers
```

Fix: `TRY_CAST`, or `TRY_CONVERT` for a `CONVERT`, which returns NULL where the value is no number (`fix` applies it). No result the query could produce changes, as every row with an address failed the run. The column is NULL in every row after it, so check what the cast was for. It is often a slip for another field, as `SubscriberID` for a number from the subscriber.

```sql
SELECT
      SubscriberKey
    , TRY_CAST(EmailAddress AS INT) AS EmailNumber
FROM _Subscribers
```

### MCE112 warning - a time zone name SQL Studio does not know

Triggers: a time zone written as a text after `AT TIME ZONE` that is in none of the lists SQL Studio holds: the zones of its timeline, the other names of the date functions article's list of the zones SQL Server takes, and the three Canadian names of autumn 2026. The letter case does not matter, as MCE matches the name whatever its case (round 9, B06). `'Mars Standard Time'` passed Validate, which takes any name, and the run fails on it with status FatalError, with no reason from MCE (round 11, 2026-11-13), as SQL Server knows only the names in `sys.time_zone_info`. A zone in a variable or a column is not read.

```sql
SELECT
      SubscriberKey
    , DateJoined AT TIME ZONE 'Mars Standard Time' AS MarsTime
FROM _Subscribers
```

Fix: none is offered, as the right name is not known. Write one from the list of zones, such as `'Central European Standard Time'` for Poland.

```sql
SELECT
      SubscriberKey
    , DateJoined AT TIME ZONE 'Central European Standard Time' AS WarsawTime
FROM _Subscribers
```

## 3. It runs, and returns what you did not mean

### MCE009 warning - SELECT *

Triggers: `SELECT *` or `alias.*` without a join, an `alias.*` beside one, and a bare `*` over joined tables that share no column name. MCE fixes the column list when the Query Activity is saved, so columns added later are ignored. A star in a later branch of a `UNION` is read too: a column added to its table later makes the branch wider than the first, and the query fails (MCE053). It is not said for a branch MCE053 already reports, nor when the first branch is a star over the same table, which widens with it. A star that outputs an underscore field is MCE015's.

```sql
SELECT *
FROM _Subscribers
```

Fix: list the columns (`check` offers it when every column of the `*` is known and has a name, `fix` does not apply it, as it chooses the columns for you).

```sql
SELECT
      SubscriberKey
    , EmailAddress
FROM _Subscribers
```

### MCE018 warning - _PushTag joined on _DeviceID alone

Triggers: `_PushTag` joined to `_PushAddress` on `_DeviceID` without `_APID`. A tag then matches the device record of another app.

```sql
SELECT pa._DeviceID AS DeviceID
FROM _PushAddress       AS pa
    INNER JOIN _PushTag AS pt
        ON pt._DeviceID = pa._DeviceID
```

Fix: add `AND pt._APID = pa._APID` (by hand).

```sql
SELECT pa._DeviceID AS DeviceID
FROM _PushAddress       AS pa
    INNER JOIN _PushTag AS pt
        ON pt._DeviceID = pa._DeviceID
        AND pt._APID = pa._APID
```

### MCE026 warning - = NULL

Triggers: `= NULL`, `<> NULL`, `NULL = x`, and `WHEN NULL` in a simple `CASE`, `CASE Tier WHEN NULL THEN ...`, which compares with `=`. All are never true, as MCE runs with ANSI_NULLS on (seen on the author's org).

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE EmailAddress = NULL
```

Fix: `IS NULL` or `IS NOT NULL` (`fix` applies it). A simple `CASE` becomes a searched one, `CASE WHEN Tier IS NULL THEN ...` (by hand, as the `WHEN NULL` then matches).

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE EmailAddress IS NULL
```

### MCE027 warning - NOT IN with a subquery

Triggers: `NOT IN (SELECT ...)`. It returns no rows when the subquery yields any NULL. A subquery whose one column cannot be NULL is left alone: one whose `WHERE` tests the column with `IS NOT NULL`, with `AND` alone at its top, and one whose column is a field that holds no NULL, such as the `SubscriberKey` of a tracking view, unless an outer join can leave it empty. A field of a Data Extension holds no NULL when the schema file says it is the primary key or not nullable. A subquery with `UNION`, `EXCEPT` or `INTERSECT` is left alone only when every branch is such a `SELECT`: `UNION ALL SELECT NULL` keeps the warning.

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE
    SubscriberKey NOT IN (
        SELECT SubscriberKey
        FROM Orders
        WHERE OrderDate >= DATEADD(DAY, -30, GETDATE())
    )
```

Fix: `NOT EXISTS`, a `LEFT JOIN ... IS NULL`, or `IS NOT NULL` inside the subquery (by hand).

```sql
SELECT sub.SubscriberKey
FROM _Subscribers AS sub
WHERE
    NOT EXISTS (
        SELECT 1
        FROM Orders AS o
        WHERE
            o.OrderDate >= DATEADD(DAY, -30, GETDATE())
            AND o.SubscriberKey = sub.SubscriberKey
    )
```

### MCE029 warning - LIKE with no wildcard

Triggers: `LIKE 'abc'`. It matches as `=` does, except for trailing spaces. A pattern built with `+`, as `LIKE 'SPRING' + '%'`, has its wildcard in another part and is not reported.

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE EmailAddress LIKE 'a@b.com'
```

Fix: `=`, or add `%` where you meant a partial match (`check` offers `=`, `fix` does not apply it, as it changes results). MCE's text values are nvarchar at Run, and `LIKE` keeps their trailing spaces where `=` ignores them: `'abc ' LIKE 'abc'` is false and `'abc ' = 'abc'` true (seen on the author's org). So `=` also matches every value that ends in a space. `=` compares a number or a date by its own type too, so `Points = '1.0'` fails the run.

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE EmailAddress = 'a@b.com'
```

### MCE032 warning - + joins text and a value that can be NULL

Triggers: `'Domain: ' + s.Domain`. The result is NULL when a side is NULL, as MCE runs with CONCAT_NULL_YIELDS_NULL on (seen on the author's org). Values that cannot be NULL, such as `'text'`, `CAST`, `GETDATE()` and `COALESCE(x, '')`, do not set it off, and nor does a field that holds no NULL, alone or in a `CAST`, such as `_Subscribers.SubscriberKey` or a Data Extension's primary key. A field of a table that an outer join can leave empty can be NULL. It reads the query's own select list alone: a `+` in a `WHERE`, a derived table, a `WITH` body or a later `UNION` branch is for you to check.

```sql
SELECT 'Domain: ' + Domain AS DomainLabel
FROM _Subscribers
```

Fix: `CONCAT(a, b)`, which treats NULL as empty text, or `ISNULL` on the operand (by hand).

```sql
SELECT CONCAT('Domain: ', Domain) AS DomainLabel
FROM _Subscribers
```

### MCE034 warning - AT TIME ZONE 'Central Standard Time'

Triggers: that zone name on a value with no offset. MCE server time is UTC-6 all year, with no daylight saving, so the zone is wrong for half the year: on 14 October 2026 it tagged server time -05:00, an hour off, and `'Central America Standard Time'` -06:00 (seen on the author's org). A value that has an offset, from another `AT TIME ZONE`, `SYSDATETIMEOFFSET()`, `TODATETIMEOFFSET()`, `SWITCHOFFSET()`, or a `CAST` or `CONVERT` to `DATETIMEOFFSET`, is converted with the zone's daylight saving, which is right for local time in Chicago, and is left alone. So is a literal, such as `CONVERT(DATETIME2(0), '2020-07-01T18:00:00')`, which holds the time you wrote, not server time.

```sql
SELECT DateJoined AT TIME ZONE 'Central Standard Time' AS JoinedCentral
FROM _Subscribers
```

Fix: `'Central America Standard Time'`, or `TODATETIMEOFFSET` with a fixed `-06:00` (`check` offers the first, `fix` does not apply it).

```sql
SELECT DateJoined AT TIME ZONE 'Central America Standard Time' AS JoinedCentral
FROM _Subscribers
```

### MCE041 warning - DECIMAL without precision

Triggers: `CAST(x AS DECIMAL)`. It rounds to a whole number, so 123.6 becomes 124.

```sql
SELECT CAST(JobID AS DECIMAL) AS JobDecimal
FROM _Job
```

Fix: `DECIMAL(18, 2)` or the precision you need (`check` offers it, `fix` does not apply it, as it changes the values).

```sql
SELECT CAST(JobID AS DECIMAL(18, 2)) AS JobDecimal
FROM _Job
```

### MCE045 warning - a tracking view with no date or JobID filter

Triggers: `_Sent`, `_Open`, `_Click`, `_Bounce`, `_Complaint` or `_Unsubscribe` that no condition limits. They hold up to six months of data, and an unfiltered query can hit the 30-minute limit. Every `SELECT` is read on its own, a subquery, a derived table, a `WITH` body and an `APPLY` query too, so put the filter in the `SELECT` that reads the view (see "No row in a tracking view" in `patterns.md`). A view is filtered when a `WHERE`, `HAVING` or `ON` of its own `SELECT` names its `EventDate` or `JobID`, or when it is joined on `JobID` to another table that is filtered, as `_Open` is when it is joined to a `_Sent` with a date filter. A derived table or `WITH` body is filtered when the `SELECT` around it names the column that passes the `EventDate` or `JobID` on. A column in the select list or `ORDER BY` alone is no filter, and nor is a test for `NULL`. The rule does not judge how much the filter keeps. A view that MCE071 or MCE046 tells you to join on `JobID` to a filtered view gets their finding alone, as that join filters it.

```sql
SELECT SubscriberKey
FROM _Sent
```

Fix: filter by `EventDate`, for example the last 30 days, or by `JobID` (`check` offers it, `fix` does not apply it, as it changes the rows).

```sql
SELECT SubscriberKey
FROM _Sent
WHERE EventDate >= DATEADD(DAY, -30, GETDATE())
```

### MCE046 warning - two tracking views joined without JobID

Triggers: two send-log views joined by a comma, a `CROSS JOIN`, or an `ON` that does not link them, with the match in `WHERE`. Rows fan out. A join with an `ON` that links them is MCE071's. Only a condition that makes the two `JobID` equal counts, also through `_Job` or one value: a selected `s.JobID` or `COUNT(o.JobID)` does not. When each view is joined to another table, as `_Open` and `_Click` each to `_Subscribers`, a `JobID` join would keep only the clicks of opened emails. Group each view by subscriber in a derived table of its own instead, and join those.

```sql
SELECT s.SubscriberKey
FROM _Sent              AS s
    CROSS JOIN _Open    AS o
WHERE
    o.SubscriberKey = s.SubscriberKey
    AND s.EventDate >= DATEADD(DAY, -7, GETDATE())
```

Fix: join on `JobID`, `ListID`, `BatchID` and `SubscriberID` (by hand).

```sql
SELECT s.SubscriberKey
FROM _Sent              AS s
    INNER JOIN _Open    AS o
        ON o.JobID = s.JobID
        AND o.ListID = s.ListID
        AND o.BatchID = s.BatchID
        AND o.SubscriberID = s.SubscriberID
WHERE s.EventDate >= DATEADD(DAY, -7, GETDATE())
```

### MCE088 warning - a date window that misses rows

Triggers: a Data View date with a date alone as its upper bound, `BETWEEN '2026-09-01' AND '2026-09-30'` or `<= EOMONTH(x)`: the bound is midnight, so the rest of that day is left out. `=` between `GETDATE()` and a date, `CAST(EventDate AS DATE) = GETDATE()`, which holds at midnight alone. `GETUTCDATE()` against a Data View date, or as the other date of a `DATEDIFF` with one, which holds MCE server time, UTC-6 all year, so the window is 6 hours off. `DATEADD(HOUR, -6, GETUTCDATE())`, which moves it to server time, is left alone. So is a test with `NOT` before it or before parentheses around it, `NOT (EventDate <= '2026-09-30')`, where the fix would drop what the `NOT` keeps. It needs the field types: Data Views have them, Data Extensions need the schema file. A `BETWEEN` or a `<=` on a date column that ends at a text such as `'2026-11-10 23:59:59.999'` is reported too, with no field types needed: a datetime rounds `.999` up, so the bound is the next day's midnight and the window lets that moment in (round 9, A08-4). A fraction from `.9985` up rounds the same way, and `.997` does not.

```sql
SELECT
      SubscriberKey
    , EventDate
FROM _Sent
WHERE EventDate BETWEEN '2026-09-01' AND '2026-09-30'
```

Fix: end the window before the next day (`< '<next day>'`, which also replaces a `.999` bound), compare days with `CAST(... AS DATE)` on both sides, or use `GETDATE()` (by hand, as each changes the rows). `CAST(EventDate AS DATE) = GETUTCDATE()` needs both: `= CAST(GETDATE() AS DATE)`.

```sql
SELECT
      SubscriberKey
    , EventDate
FROM _Sent
WHERE
    EventDate >= '2026-09-01'
    AND EventDate < '2026-10-01'
```

### MCE089 warning - a text where a date or a number belongs

Triggers: a text value beside a Date, Number or Decimal field, a number or `GETDATE()`, in `ISNULL`, `COALESCE`, `CASE`, `IIF` or another branch of a `UNION`. SQL Server converts the text to the type beside it: `''` becomes 1900-01-01 for a date, 0 for a whole number, and a failed run for a decimal, and a word such as `'never'` or `'n/a'` fails the run. So does a text that does not read as a date beside a date, as `'0'` or `'TBD 1'`. `COALESCE` takes the highest type of all its values, so a text first counts too, as in `COALESCE('n/a', Points)`. `ISNULL` takes the type of its first value, so `ISNULL('', OrderDate)` is text. A `UNION` whose branches differ in width is MCE053's alone.

```sql
SELECT
      SubscriberKey
    , ISNULL(OrderDate, '') AS OrderDate
FROM Orders
```

Fix: leave the NULL, which a Data Extension shows as an empty value, or convert the date or the number to text first (by hand).

```sql
SELECT
      SubscriberKey
    , ISNULL(CONVERT(VARCHAR(10), OrderDate, 23), '') AS OrderDate
FROM Orders
```

### MCE090 warning - a LEFT JOIN that its WHERE cancels

Triggers: `b.Key IS NULL`, which keeps the rows with no match in `b`, beside another condition on `b` in the same `WHERE`, such as `b.EventDate >= ...`. A row with no match has every column of `b` NULL, so the second condition fails there, and the query returns no rows. The key is a column the `ON` sets equal to another column, both with their table. `NOT IN` with a subquery is left alone: a NULL is `NOT IN` a subquery that returns no rows.

```sql
SELECT
      sub.SubscriberKey
    , sub.EmailAddress
FROM _Subscribers       AS sub
    LEFT JOIN _Bounce   AS b
        ON b.SubscriberID = sub.SubscriberID
WHERE
    b.SubscriberID IS NULL
    AND b.EventDate >= DATEADD(DAY, -30, GETDATE())
```

Fix: move the condition into the `ON` (by hand: `check` offers it, and it changes the rows). The query then returns the subscribers with no bounce in the last 30 days. A condition that names a table joined after `b` cannot go into `b`'s `ON`: remove it, or test it in that table's `ON`.

```sql
SELECT
      sub.SubscriberKey
    , sub.EmailAddress
FROM _Subscribers       AS sub
    LEFT JOIN _Bounce   AS b
        ON b.SubscriberID = sub.SubscriberID
        AND b.EventDate >= DATEADD(DAY, -30, GETDATE())
WHERE b.SubscriberID IS NULL
```

### MCE091 warning - a division that drops the fraction, or a STRING_AGG that outgrows its type

Triggers: `/` between two whole numbers, as `COUNT(o.SubscriberID) / COUNT(s.SubscriberID)`. SQL Server gives a whole number, so any rate below 1 is 0. A plain number as the divisor, `/ 7` or `/ (7)`, is left alone, and so is a whole number past 2,147,483,647, which SQL Server reads as a decimal. So is a left side multiplied by a whole number of 100 or more, as `COUNT(o.SubscriberID) * 100 / COUNT(s.SubscriberID)`, which asks for a whole percent. The same division twice in one `SELECT`, as in the select list and the `ORDER BY`, is one finding. And `STRING_AGG` of a Text field with a length up to 4,000, or of a Number, Decimal, Date or Boolean field, which returns `NVARCHAR(4000)`: a list longer than 4,000 characters fails the run. A Text field with no length may be `NVARCHAR(MAX)` already, and is left alone, and so is a `STRING_AGG` with `OVER`, which is MCE076's.

```sql
SELECT
      s.JobID
    , COUNT(o.SubscriberID) / COUNT(s.SubscriberID) AS OpenRate
FROM _Sent          AS s
    LEFT JOIN _Open AS o
        ON o.JobID = s.JobID
        AND o.ListID = s.ListID
        AND o.BatchID = s.BatchID
        AND o.SubscriberID = s.SubscriberID
        AND o.IsUnique = 1
WHERE s.EventDate >= DATEADD(DAY, -7, GETDATE())
GROUP BY s.JobID
```

Fix: write `1.0 *` before the left side, so the rate keeps its fraction (by hand, as it changes the rows). For `STRING_AGG`, cast the value: `STRING_AGG(CAST(SubscriberKey AS NVARCHAR(MAX)), ',')`, which `check` offers and `fix` leaves to you, as the column's type changes. A varchar field such as `_Subscribers.Status`, or the Locale field of a Data Extension, with `CHAR(59)` or another separator that is no text value, gives VARCHAR(8000): cast it to `VARCHAR(MAX)` instead. The cast lets the list grow past 4,000 characters (one of 5,444 ran), so [Likely] a Text field with a length fails on a longer list, which was not run: `check --target` warns for a `STRING_AGG` column that goes into a Text field with a length.

```sql
SELECT
      s.JobID
    , 1.0 * COUNT(o.SubscriberID) / COUNT(s.SubscriberID) AS OpenRate
FROM _Sent          AS s
    LEFT JOIN _Open AS o
        ON o.JobID = s.JobID
        AND o.ListID = s.ListID
        AND o.BatchID = s.BatchID
        AND o.SubscriberID = s.SubscriberID
        AND o.IsUnique = 1
WHERE s.EventDate >= DATEADD(DAY, -7, GETDATE())
GROUP BY s.JobID
```

### MCE092 warning - two Data Views joined on columns that do not relate them

Triggers: two Data Views that SQL Studio's joins relate, joined on other columns, as `ja.ActivityID = s.TriggererSendDefinitionObjectID`, where `_Sent` and `_JourneyActivity` are related by `_Sent.TriggererSendDefinitionObjectID = _JourneyActivity.JourneyActivityObjectID`. Such a join matches the wrong rows or none. `SubscriberKey` counts for `SubscriberID`, a join of two send-log views is MCE071's, and an equality of a Text column and a Number column is MCE017's. The notes of each view in `data-views.md` name its join columns.

```sql
SELECT
      s.SubscriberKey
    , ja.ActivityName
FROM _Sent                      AS s
    INNER JOIN _JourneyActivity AS ja
        ON ja.ActivityID = s.TriggererSendDefinitionObjectID
WHERE s.EventDate >= DATEADD(DAY, -7, GETDATE())
```

Fix: join on the related columns the message names (by hand).

```sql
SELECT
      s.SubscriberKey
    , ja.ActivityName
FROM _Sent                      AS s
    INNER JOIN _JourneyActivity AS ja
        ON ja.JourneyActivityObjectID = s.TriggererSendDefinitionObjectID
WHERE s.EventDate >= DATEADD(DAY, -7, GETDATE())
```

### MCE093 warning - a WHEN that repeats an earlier WHEN

Triggers: a `CASE` with the same condition twice, or a simple `CASE` with the same value twice, compared without regard to letter case and spaces. A `CASE` takes the first `WHEN` that is true, so the later one never matches, and the rows meant for it fall to a later `WHEN` or the `ELSE`. A text in quotes counts as written, so `'A'` and `'a'` are two values. A condition with `NEWID()` or `RAND()` is left alone, as it can differ each time.

```sql
SELECT
      SubscriberKey
    , CASE
        WHEN Status = 'held'    THEN 'Fix the address'
        WHEN Status = 'bounced' THEN 'Watch'
        WHEN Status = 'held'    THEN 'Ask to opt in again'
        ELSE 'Mailable'
      END AS NextStep
FROM _Subscribers
```

Fix: write the condition you meant, or remove the repeat (by hand).

```sql
SELECT
      SubscriberKey
    , CASE
        WHEN Status = 'held'            THEN 'Fix the address'
        WHEN Status = 'bounced'         THEN 'Watch'
        WHEN Status = 'unsubscribed'    THEN 'Ask to opt in again'
        ELSE 'Mailable'
      END AS NextStep
FROM _Subscribers
```

### MCE094 warning, or info - a window with ORDER BY and no frame

Triggers: `LAST_VALUE`, `SUM`, `COUNT`, `AVG`, `MIN` or `MAX` with `OVER (... ORDER BY ...)` and no `ROWS` or `RANGE`. SQL Server then uses `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, a frame that stops at the current row and the rows that tie with it on the `ORDER BY`. For `LAST_VALUE` it is a warning: it gives the current row's value, not the last of the window, and no error says so. For the aggregates it is an info: rows that tie on the `ORDER BY`, such as two orders of one day, share one running total. `FIRST_VALUE` is left alone, as its frame starts at the window's first row all the same. Write the frame whenever the window has an `ORDER BY`.

```sql
SELECT DISTINCT
      SubscriberKey
    , LAST_VALUE(URL) OVER (
        PARTITION BY SubscriberKey
        ORDER BY EventDate
      ) AS LastUrl
FROM _Click
WHERE EventDate >= DATEADD(DAY, -30, GETDATE())
```

Fix: write the frame after the `ORDER BY`, `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING` for `LAST_VALUE`, and `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` for a running total (`check` offers it, `fix` does not apply it, as it changes the values where rows tie). With the frame the window has two clauses or more, so `format` puts each on a line of its own.

```sql
SELECT DISTINCT
      SubscriberKey
    , LAST_VALUE(URL) OVER (
        PARTITION BY SubscriberKey
        ORDER BY EventDate
        ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
      ) AS LastUrl
FROM _Click
WHERE EventDate >= DATEADD(DAY, -30, GETDATE())
```

### MCE099 warning - a binary value in the output

Triggers: an output column that is a raw `HASHBYTES`, `COMPRESS`, `CRYPT_GEN_RANDOM`, a `CAST` or `CONVERT` to `BINARY` or `VARBINARY`, or `@@DBTS`. MCE writes the bytes into the Text field as unreadable characters, which can stop the rows from loading in SQL Studio and in Contact Builder (seen on the author's org). A raw `HASHBYTES` of a key ran, and then SQL Studio could not fetch any row: "Could not fetch results: Internal Server Error", which is MCE's own REST error (round 2, C16). So the run finishes and the rows do not load at all.

```sql
SELECT
      SubscriberKey
    , HASHBYTES('SHA2_256', SubscriberKey) AS KeyHash
FROM _Subscribers
```

Fix: write it as hex with `CONVERT(VARCHAR(n), x, 2)`, `n` twice its bytes, 64 for `SHA2_256` (`check` offers it, `fix` does not apply it, as the value becomes hex text).

```sql
SELECT
      SubscriberKey
    , CONVERT(VARCHAR(64), HASHBYTES('SHA2_256', SubscriberKey), 2) AS KeyHash
FROM _Subscribers
```

### MCE104 warning, or info - a key of the target that the query can return more than once

Triggers: the target Data Extension has a primary key, the select list gives every key field by name (without regard to case), and the query can return one key more than once. It needs `--target Name`, a schema file that lists the target's fields with `isPrimaryKey`, and the action: `--action update|append|overwrite`, or `"action"` in the schema file. What the run does with a repeated key (round 3, G08 to G10):

- Append fails the whole run on a key repeated within its own result, even into an empty target, and writes nothing. The Action Log has the two rows of any duplicate key.
- Update fails the same way on a repeated key that the target lacks. For a key the target holds it completes and keeps the first row of the key in the source's read order.
- Overwrite writes one row per key, the last in the source's read order, and gives no error. Nothing in the query picks that row, and in the test it was also the row with the highest value in the other column, so the test cannot tell the two rules apart.

So it is a warning for Append and Update, and an info for Overwrite and when the action is not known. There is no finding where the query provably returns each key once:

- a `TOP 1`;
- a `SELECT DISTINCT` whose every column is a key column;
- a query of one row: no `FROM`, or an aggregate of all the rows with no `GROUP BY`, as `COUNT(*)` alone;
- a `GROUP BY` whose every expression is among the expressions of the key columns: the key, or part of it;
- a derived table that numbers its rows with `ROW_NUMBER() OVER (PARTITION BY p ...)`, a `WHERE` that keeps the number 1 (`= 1`, `<= 1`), and each `p` read as a key column;
- one table whose own primary key fields are all key columns as plain references, with only `INNER JOIN`, `LEFT JOIN`, comma or `CROSS JOIN` tables that it matches on their whole primary key with `=`. `_Subscribers.SubscriberKey`, `_Subscribers.SubscriberID` and `_Job.JobID` count as keys, [Likely] from MCE's documentation of the Data Views, and not from an org test;
- such a table with a join that repeats its rows, under a `SELECT DISTINCT` whose other columns are constants or plain references to the table and the tables it matches on their whole key, or a `GROUP BY` whose every expression is a key column's or such a reference. `SELECT DISTINCT s.SubscriberKey, s.EmailAddress FROM _Subscribers AS s INNER JOIN _Sent AS e ON e.SubscriberKey = s.SubscriberKey` is one.

Under `GROUPING SETS`, `ROLLUP` or `CUBE` only the first two hold, as they add rows of NULLs beside each group's. Anything else is reported: a `UNION ALL`, a join that can repeat a row, a table whose key the schema file does not give. SQL Studio's Run is not checked for it, as Run writes into a temporary Data Extension with no key.

```sql
SELECT
      SubscriberKey
    , EventDate AS LastSendDate
FROM _Sent
WHERE EventDate >= DATEADD(DAY, -30, GETDATE())
```

Fix: keep one row for each key, as the second example does, or `GROUP BY` the key with an aggregate for each other column (by hand, `fix` does not apply it, as the query has to pick the row).

```sql
SELECT
      SubscriberKey
    , LastSendDate
FROM (
    SELECT
          SubscriberKey
        , EventDate AS LastSendDate
        , ROW_NUMBER() OVER (
            PARTITION BY SubscriberKey
            ORDER BY EventDate DESC
          ) AS RowNumber
    FROM _Sent
    WHERE EventDate >= DATEADD(DAY, -30, GETDATE())
) AS ranked
WHERE RowNumber = 1
```

### MCE109 error - a BETWEEN whose bounds are reversed

Triggers: `x BETWEEN low AND high` where both bounds are constants whose order is certain and `low` comes after `high`. SQL Server keeps the values from `low` to `high` and does not swap them, so the query passes Validate, runs, and returns 0 rows. The constants are date and datetime texts in the forms every language reads alike (`'2026-12-01'`, `'20261201'`, with a time or a `T`), `DATEFROMPARTS` of whole numbers, and numbers. Any other text compares by collation and gets no finding, and neither does a bound that is a column, a call of the clock, a variable or a subquery, or two bounds in the same second. Equal bounds are fine. `NOT BETWEEN` with reversed bounds, and a `BETWEEN` under a `NOT`, are a warning: every row that is not NULL matches, and the filter removes nothing. Its swap is not safe and not in Fix all, as it changes the rows. MCE088 stays quiet on a `BETWEEN` that MCE109 reports.

```sql
SELECT
      SubscriberKey
    , EventDate
FROM _Sent
WHERE EventDate BETWEEN '2026-12-01' AND '2026-11-01'
```

Fix: swap the two bounds (`fix` applies it). Each bound keeps its text and its comments.

```sql
SELECT
      SubscriberKey
    , EventDate
FROM _Sent
WHERE EventDate BETWEEN '2026-11-01' AND '2026-12-01'
```

### MCE110 warning - the datepart Y, DY or DAYOFYEAR in DATEADD or DATEDIFF

Triggers: `Y`, `DY` or `DAYOFYEAR` as the datepart of `DATEADD`, `DATEDIFF` or `DATEDIFF_BIG`. All three are DAYOFYEAR, so `DATEADD` adds days with them and `DATEDIFF` counts days, where `Y` reads as years: `DATEADD(Y, -1, GETDATE())` is one day back (round 9, A08-6). `DATEPART` and `DATENAME` are left alone, where DAYOFYEAR is the day number of the year.

```sql
SELECT
      SubscriberKey
    , EventDate
FROM _Sent
WHERE EventDate >= DATEADD(Y, -1, GETDATE())
```

Fix: write `YEAR` (by hand, as it changes the rows, so `fix` leaves it). The check offers it where the author plainly meant years, which is the bare `Y` in a `DATEADD` with a whole number from -10 to 10 as the amount. `DY` and `DAYOFYEAR` name the day of the year, a larger amount reads as days, and a `DATEDIFF` has no amount to judge, so those get no fix. Write `YEAR` where years are meant, or `DAY` where days are.

```sql
SELECT
      SubscriberKey
    , EventDate
FROM _Sent
WHERE EventDate >= DATEADD(YEAR, -1, GETDATE())
```

### MCE111 warning - GETDATE() AT TIME ZONE with a zone, which converts nothing

Triggers: `GETDATE()`, `SYSDATETIME()` or `CURRENT_TIMESTAMP`, or `GETUTCDATE()` or `SYSUTCDATETIME()`, as the value of `AT TIME ZONE` with a zone as a text. The value has no offset, so `AT TIME ZONE` labels it with that zone's offset and converts nothing: `GETDATE() AT TIME ZONE 'Central European Standard Time'` is the server clock with that zone's offset, not the time in Poland (round 9, B06). A zone that keeps the server's offset all year, `'Central America Standard Time'`, labels the server clock right, as `'UTC'` and `'Greenwich Standard Time'` do the UTC clock, and a second `AT TIME ZONE` after the label converts. `'Central Standard Time'` is MCE034's, a zone SQL Studio does not know is MCE112's, and `SYSDATETIMEOFFSET()` has its offset already.

```sql
SELECT
      SubscriberKey
    , GETDATE() AT TIME ZONE 'Central European Standard Time' AS WarsawTime
FROM _Subscribers
```

Fix: label the clock first, then convert (by hand, as it changes the values). For the UTC calls the label is `'UTC'`.

```sql
SELECT
      SubscriberKey
    , GETDATE() AT TIME ZONE 'Central America Standard Time' AT TIME ZONE 'Central European Standard Time' AS WarsawTime
FROM _Subscribers
```

### MCE113 warning - a WHERE that turns an outer join into an inner join

Triggers: a condition of the `WHERE` that needs a row of the table a `LEFT JOIN` may leave without a match, as `o.JobID = 5` does. It is never true for a row with no match, so the `WHERE` removes those rows and the `LEFT JOIN` returns what an `INNER JOIN` does (round 9, A02). The reading is the Venn's in SQL Studio's hover, so the two agree: a condition on the joined table that a NULL never meets, in a `WHERE` with no `OR`, where the Venn has no note that the `WHERE` also filters in a way it leaves out. There is no finding for `o.Key IS NULL`, which keeps the rows with no match, for a join that MCE090 reports, or where no row comes back. A `RIGHT JOIN` is turned by a condition on an earlier table, and a `FULL JOIN` becomes a `LEFT`, a `RIGHT` or an `INNER JOIN`.

```sql
SELECT sub.SubscriberKey
FROM _Subscribers   AS sub
    LEFT JOIN _Open AS o
        ON o.SubscriberID = sub.SubscriberID
WHERE o.JobID = 5
```

Fix: write `INNER JOIN` (`fix` applies it), which returns the same rows and says what the query does. Or move the condition into the `ON` (by hand, as it changes the rows), which keeps the subscribers with no open. A `FULL JOIN` gets the one fix, and so does a condition that names a table joined after the join.

```sql
SELECT sub.SubscriberKey
FROM _Subscribers       AS sub
    INNER JOIN _Open    AS o
        ON o.SubscriberID = sub.SubscriberID
WHERE o.JobID = 5
```

## 4. Style and info

These are notes. The layout, names and aliases are in `style-guide.md`, and `format` applies the layout.

### MCE014 info - TOP without ORDER BY

Triggers: `TOP n` with no `ORDER BY`. The rows are an arbitrary set. That is fine for a quick look. `TOP 0` gets no note, as no row comes back to order.

```sql
SELECT TOP 10
      SubscriberKey
FROM _Subscribers
```

Fix: add `ORDER BY` when the same rows must come back each time. With `TOP`, `ORDER BY` is allowed (see MCE013).

```sql
SELECT TOP 10
      SubscriberKey
FROM _Subscribers
ORDER BY DateJoined DESC
```

### MCE033 info - GETDATE() is MCE server time

Triggers: `GETDATE()`, once for a query, on the first call that gets the note (round 9, B07: five calls gave five notes). It returns MCE server time, UTC-6 all year without daylight saving, and not UTC. On 14 October 2026, during US daylight saving, it was 360 minutes behind `GETUTCDATE()`, though `CURRENT_TIMEZONE()` names Central Time (seen on the author's org). Tracking dates such as `EventDate` use the same time, so a comparison with `GETDATE()` or with `DATEADD(..., GETDATE())` is fine and gets no note. So does a number of days added or taken away, such as `EventDate >= GETDATE() - 7` or `EventDate < GETDATE() + 1`, in `CAST` and `CONVERT` too. A column or a call beside it, such as `GETDATE() - s.Days`, still gets the note. A column of a derived table or a `WITH` body that passes a tracking date through, such as `MAX(EventDate) AS LastOpen`, counts as that date. The dates of `_AutomationInstance`, `_AutomationActivityInstance` and `_BusinessUnitUnsubscribes.UnsubDateUTC` are UTC.

```sql
SELECT GETDATE() AS RunDate
FROM _Job
WHERE JobID = 1
```

Fix: `GETUTCDATE()` when you want UTC. Keep `GETDATE()` when the other side is a Data View date in server time.

```sql
SELECT GETUTCDATE() AS RunDate
FROM _Job
WHERE JobID = 1
```

### MCE054 info - UNION without ALL

Triggers: `UNION`. It removes duplicates, which costs a sort.

```sql
SELECT SubscriberKey
FROM _Subscribers

UNION

SELECT SubscriberKey
FROM _Unsubscribe
WHERE JobID = 1234
```

Fix: `UNION ALL` when duplicates cannot happen or are wanted (`check` offers it, `fix` does not apply it, as it changes the rows).

```sql
SELECT SubscriberKey
FROM _Subscribers

UNION ALL

SELECT SubscriberKey
FROM _Unsubscribe
WHERE JobID = 1234
```

### MCE097 warning or info - a divisor that can be 0

Triggers: `/` or `%` with a divisor that can be 0 in a row: a column, `COUNT` of a column, `SUM`, or a sum or difference of them, as `BounceCount / (BounceCount - BounceCount)`. MCE runs with ANSI_WARNINGS on, so one row with a divisor of 0 fails the whole run, and the run gives no reason (seen on the author's org). It is a warning where the divisor is `COUNT` or `COUNT_BIG` of a column, with a `CAST` or `CONVERT` around it or an `OVER` after it, and an info for any other divisor. `SUM(OrderTotal) / COUNT(CouponCode)` grouped by subscriber failed for a subscriber with no coupon, as `COUNT` of a column counts no NULL, and `NULLIF(COUNT(CouponCode), 0)` ran (round 2, C05 and E08, round 4, H05). A `SUM` stays an info, with a message of its own: it is 0 only for values that are 0 or cancel out, and a share of a total, `x / SUM(x) OVER ()`, is common. A constant divisor, `COUNT(*)` in a grouped `SELECT`, a divisor with `NULLIF`, `ISNULL`, `COALESCE`, `IIF` or `CASE`, a division inside a `CASE` or an `IIF`, and a divisor the `WHERE` or `HAVING` tests, as `HAVING COUNT(Opens) > 0`, do not set it off.

```sql
SELECT
      SubscriberKey
    , BounceCount / (BounceCount - BounceCount) AS Rate
FROM _Subscribers
```

Fix: divide by `NULLIF(x, 0)`, which gives NULL for that row (`check` offers it, `fix` does not apply it, as a run that failed then finishes).

```sql
SELECT
      SubscriberKey
    , BounceCount / NULLIF(BounceCount - BounceCount, 0) AS Rate
FROM _Subscribers
```

### MCE107 info - a text field converted to a date or a number

Triggers: a `CAST` or `CONVERT` to a date type (`DATE`, `DATETIME`, `DATETIME2`, `SMALLDATETIME`, `DATETIMEOFFSET`) or a number type (`INT`, `BIGINT`, `SMALLINT`, `TINYINT`, `DECIMAL`, `NUMERIC`, `FLOAT`, `REAL`, `MONEY`, `SMALLMONEY`, `BIT`, `INTEGER`, `DEC`, `DOUBLE PRECISION`) of a plain reference to a field the schema types as Text or Phone, also inside `LOWER`, `UPPER`, `TRIM`, `LTRIM` or `RTRIM` with one argument. One value that does not convert fails the whole run. The Action Log says what the target type decides: a conversion to `DATE` gets two rows, "Could not convert date and/or time from string data type." and the system-error line (round 3, G04, round 4, H01 and H03), a conversion to `DATETIME` (round 4, H02, an impossible date), `DECIMAL` (H04) or `BIGINT` (round 6, B02) only "Automation failed due to system error.", and one to `INT`, `SMALLINT`, `TINYINT` or `BIT` quotes the value (round 2, E07, round 5, A04, round 6, B02), which can be personal data and stays in the log after the activity is deleted. No test converted text to the other types, so the message says nothing of the Action Log for them. It is an info, as the data is often clean. An email field is MCE105's, and `TRY_CAST`, `TRY_CONVERT`, `TRY_PARSE`, a literal, an expression and a column of a derived table get nothing. There is no finding where the call sits in a `CASE` or an `IIF` whose condition names the same column, or where the `WHERE` of its `SELECT` has, among conditions joined by `AND`, `ISDATE(x) = 1` for a date type, `ISNUMERIC(x) = 1` for a number type, or `TRY_CONVERT` or `TRY_CAST` of the column to the same type `IS NOT NULL`, for a call outside that `WHERE` and the joins' `ON`. `ISNUMERIC` is 1 for a text that converts to any number type, so it passes `'1.5'` and `'1e3'`, and round 5 (B02) saw `'1.5'` fail an int and `'1e3'` a Decimal field. So where `ISNUMERIC` is the only guard of a conversion to an integer type or `DECIMAL`, in a `CASE`, an `IIF` or the `WHERE`, the finding stays and says so. Write `TRY_CAST` instead of the guard.

```sql
SELECT
      SubscriberKey
    , CONVERT(DATE, SubscriberKey, 103) AS KeyDate
FROM _Subscribers
```

Fix: `TRY_CAST`, or `TRY_CONVERT` for a `CONVERT`, which returns NULL for the value that does not convert (`check` offers it, `fix` does not apply it, as a run that failed then finishes with NULL for those rows). Every copy of the call in the `SELECT`, as in its `GROUP BY` or `ORDER BY`, is renamed together.

```sql
SELECT
      SubscriberKey
    , TRY_CONVERT(DATE, SubscriberKey, 103) AS KeyDate
FROM _Subscribers
```

### MCE108 info - JSON read from a field with no ISJSON guard

Triggers: `JSON_VALUE` or `JSON_QUERY` whose first argument is a plain column, with no `ISJSON` guard of the same column. One value that is not JSON fails the whole run, and the Action Log says only "Automation failed due to system error." (round 2, C03 and E09). The same call behind `CASE WHEN ISJSON(x) = 1` ran (round 2, C04). A text literal as the first argument is MCE106's, and a field the schema file types as Number, Decimal, Date or Boolean holds no text to read. The guard is `ISJSON` of the column in a `CASE` or an `IIF` around the call, in its input or in a condition before the call, or `ISJSON(x) = 1` (`> 0`, `>= 1`, `<> 0`) in the `WHERE` of the call's `SELECT`, among conditions joined by `AND`, for a call outside that `WHERE` and the joins' `ON`: SQL Server promises no order for those conditions. A `CASE` guards no call inside an aggregate inside it, as `MAX(JSON_VALUE(...))` in a `THEN`. Put the `CASE` inside the aggregate. A column of a derived table or a CTE is read as a field, since the value there is not seen.

```sql
SELECT
      OrderID
    , JSON_VALUE(Payload, '$.channel') AS Channel
FROM Orders
```

Fix: wrap the call in `CASE WHEN ISJSON(x) = 1 THEN ... END`, which gives NULL for a value that is not JSON (`check` offers it, `fix` does not apply it, as a run that failed then finishes with NULL for those rows). Every copy of the call in the `SELECT`, as in its `GROUP BY`, is wrapped together.

```sql
SELECT
      OrderID
    , CASE
        WHEN ISJSON(Payload) = 1 THEN JSON_VALUE(Payload, '$.channel')
      END AS Channel
FROM Orders
```

### MCE114 info - a date or a clock compared across two zones

Triggers: a date or a clock of a column read in a zone, with `AT TIME ZONE`, compared with a value of now on another clock. `CONVERT(DATE, GETDATE())` is the date in MCE server time, and a date taken in Central European Standard Time is already the next day there for the first hours: from 00:00 to 07:00 it is still the day before in server time. A clock in a zone beside `GETUTCDATE()` or `GETDATE()` is hours apart. The message names the trap in one sentence, with the hours: "The two dates differ from 00:00 to 07:00 in Central European Standard Time, as GETDATE()'s date is MCE server time's." Where the two dates agree today and part at the next change of a clock, as `'Central Standard Time'` as the second zone does from 14 March 2027, the message says when, and has no fix (round 9, A08-7, A08-13 and A08-15). A plain column with no `AT TIME ZONE` gets nothing here, as its zone is not known. A Data View date beside a UTC call is MCE088's.

```sql
SELECT
      SubscriberKey
    , EventDate
FROM _Sent
WHERE CONVERT(DATE, EventDate AT TIME ZONE 'Central America Standard Time' AT TIME ZONE 'Central European Standard Time') = CONVERT(DATE, GETDATE())
```

Fix: read the other side on the same clock, as the message says (by hand, as it changes the rows): the function of now with the same zones after it.

```sql
SELECT
      SubscriberKey
    , EventDate
FROM _Sent
WHERE CONVERT(DATE, EventDate AT TIME ZONE 'Central America Standard Time' AT TIME ZONE 'Central European Standard Time') = CONVERT(DATE, GETDATE() AT TIME ZONE 'Central America Standard Time' AT TIME ZONE 'Central European Standard Time')
```

### MCE999 info - the query is too long for SQL Studio

Triggers: a query of more than 100,000 characters, counted without the blanks at its ends. SQL Studio runs, validates and saves 100,000 at most, so the query cannot go through SQL Studio. Here it is an info, as a query that an MCP server saves never passes through SQL Studio, and no limit of MCE's own is known: MCE validated a query of 99,000 characters. In SQL Studio it is an error. Shorten the query if it is meant for SQL Studio, for example by moving a long list of values into a Data Extension to join. Above 200,000 characters every other rule is skipped.

## Rules that no longer exist

MCE006 (a `--` comment) and MCE065 (a comment before SELECT) were removed, as both comments pass the query check. A `--` comment is MCE100's now, as the save treats a line comment as never closed. A `/* */` comment before `SELECT` is fine. Mind MCE069, the apostrophes.

## More facts found on a real org

- A `--` comment passes Validate, and the save of a Query Activity treats a line comment as never closed (MCE100). A `/* */` comment inside a query, or before `SELECT`, runs.
- `JSON_OBJECT`, `JSON_ARRAY`, `JSON_PATH_EXISTS` and `ISJSON(x, ARRAY)` run, as they came with SQL Server 2022. `JSON_VALUE`, `JSON_QUERY`, `JSON_MODIFY` and `ISJSON` passed the check and ran. So did `GREATEST`, `LEAST`, `DATETRUNC`, `DATE_BUCKET`, `BIT_COUNT`, `LEFT_SHIFT`, `GET_BIT`, `FORMAT` and `PARSE`.
- `TABLESAMPLE` runs on a Data Extension. On a Data View it fails with "The TABLESAMPLE clause can only be used with local tables."
- A child Business Unit runs the same engine at compatibility level 160. A parent's Data Extension that is not shared is not found from a child, with or without `Ent.`. The child's own `_Subscribers` can be empty.
- `Key`, `Order` and 29 other reserved words fail as an alias without brackets. `Precision` and `Disk` do not (round 5, B03). MCE reads both as plain names: `Disk` as a column, a table name, after a dot and in ORDER BY (round 7, B02), and `Precision` as a table alias, after a dot and as a bare column (rounds 7 and 8).
- The query check evaluates a constant `JSON_VALUE` and no other constant: a text that is no JSON, and a `strict` path the text lacks, are refused at Validate (MCE106). No other constant is: `CAST('abc' AS INT)`, `1 / 0`, `CONVERT(DATE, '31/02/1990', 103)` and `DATEFROMPARTS(2026, 2, 30)` pass Validate and fail the run.
- A run that fails ends with status FatalError and no reason in SQL Studio, and can look like a finished run with 0 rows. These cause it: a division by zero, a `CAST` or `CONVERT` of a value that does not convert, `JSON_VALUE` on text that is not valid JSON, a `CONVERT` style SQL Server lacks, an int overflow (`DATEADD` with Unix milliseconds, an int column times 1000000000 or a product past an int, `DATEDIFF` in `SECOND` over more than 68 years), a negative length in `LEFT` or `SUBSTRING`, `DATEFROMPARTS` of a date that does not exist, `STRING_AGG` past 4,000 characters, and a `--` comment that closes the query.
- The cures are `NULLIF`, `TRY_CAST` or `TRY_CONVERT`, `ISJSON`, `BIGINT`, `DATEDIFF_BIG`, a guard on the length, and a cast to `NVARCHAR(MAX)` inside `STRING_AGG`. A failed Append inserts nothing, and a failed Overwrite leaves the rows the target held. A failed Update can keep the update of the keys the target held and lose the insert of the rest: it updated a key the target held, then failed on a new key its result held twice, and the update stayed. [Likely] MCE runs an Update as an update of the held keys and then an insert of the rest, with no transaction around both.
- Automation Studio's Action Log, after a Run Once, names the cause for some failures. A text into a Number field: "Query failed during execution. Error: Conversion failed when converting the nvarchar value '<value>' to data type int." A value longer than its field: "Query failed during execution. Error: String or binary data would be truncated in table '<database>.<Data Extension>', column '<field>'. Truncated value: '<value>'."
- A `CAST` or `CONVERT` of an email address to a number fails the run for every row with an address, as no address is a number, and the Action Log of the run quotes the address for a conversion to INT, SMALLINT, TINYINT or BIT. Deleting the Query Activity does not delete the log (MCE105).
- Two more Action Log causes come as two rows. A NULL into a required field or a primary key: "Cannot insert a NULL value into a non-nullable column." and then "Automation failed due to system error." A duplicate key on Append, one the target holds or one repeated within the result: "Violation of PRIMARY KEY constraint. Cannot insert duplicate key." and then "Query failed during execution. Error: Violation of PRIMARY KEY constraint. Cannot insert duplicate key in object '<Data Extension>'. The duplicate key value is (<key>)."
- A conversion to DATE gets a reason in the Action Log as well, in two rows: "Could not convert date and/or time from string data type." and then "Automation failed due to system error." That holds for `CONVERT` and `CAST`, for text that is no date and for an impossible date in the right format (`CONVERT(DATE, '31/02/2026', 103)`), and SQL Server's own error 241 sits behind it. The reason depends on the target type: a conversion to BIGINT, DATETIME or DECIMAL gets only the system-error line, and so does a text written into a Date field (a Date field is a DATETIME) or into a Decimal field, where a conversion to INT, SMALLINT, TINYINT or BIT, and a text written into a Number field, name the cause and quote the value (round 3 and 4, G04, G11, H01 to H04, round 6, B02). For a date, `TRY_CONVERT` to DATE with the style of the data is the safe form.
- The Action Log says only "Automation failed due to system error." for a division by zero, `JSON_VALUE` on text that is not valid JSON, an int overflow (round 6, B05: a product past an int), a `DATEDIFF` overflow, a negative length in `LEFT`, a `CONVERT` style SQL Server lacks, `DATEFROMPARTS` of a date that does not exist, `STRING_AGG` past 4,000 characters, a `--` comment that closes the query (round 3, G01 to G07) and a conversion to BIGINT, DATETIME or DECIMAL (round 4, H02 and H04, round 6, B02). The values it quotes can be personal data. An entry can take about 90 seconds and a refresh to appear.
- A failed run of SQL Studio leaves an entry in the Action Log of its own pool Query Activity too, with the source Run Once and the same texts as a Run Once from Automation Studio (round 4, H07).
- Where a result holds one key more than once (round 3, G08 to G10): Append fails the whole run on it, even into an empty target, and writes none of its rows. Update fails the same way on a repeated key the target lacks, and for a key the target holds it completes and keeps the first row of the key in the source's read order. Overwrite writes one row per key, the last in the source's read order, with no error, and the same rows on a second run. In the test that row was also the one with the highest value in the other column, so it could not tell the read order from the highest value. Nothing in the query picks the row (MCE104). Overwrite with a result of no rows empties the target.
- Column names match the target's fields without regard to case. A column the target lacks is left out with no error, and a target field the query does not give stays empty.
- Give a Data View field such as `_ContactID` an alias (MCE015). Against an existing target, MCE saves and runs an output name that starts with an underscore and leaves the column out, so the data is lost with no error.
- A required target field that the query leaves out is refused at the save: "Error saving the Query field.Field '<field>' is a required for the Target Data Extension. Ensure this field is specified in your query text." A NULL in a required field passes the save and fails the run.
- Update into a target with no primary key is refused at the save: "Error saving the Query field.The Target Data Extension must have at least one primary key field." Update into a target whose fields are all key fields is refused too, with "...must have at least one non-primary-key field."
- A Number field cuts a decimal number: 1.5 becomes 1. A text goes in as an int (round 5, B02): '1.5' and '1e3' fail with "Conversion failed when converting the nvarchar value '<value>' to data type int.", '' becomes 0 and ' 7 ' becomes 7. A Decimal(18, 2) field takes the texts '1.5' and ' 7 ', fails '1e3' and '' with only "Automation failed due to system error.", and rounds the number 1.239 to 1.24. An EmailAddress field takes any text. A Date field takes the texts '12/31/2026' and '2026-12-31', and the run fails on '31/12/2026', as the session reads month first (round 2, D17).
- A query that writes NULL into a required field or a primary key passes the save and fails the run, with the two rows of the Action Log above (round 2, D11 and D22). A required field with a default value that the query leaves out is saved, and the run fills the field with its default (round 5, A11b).
- `_Subscribers.Locale` is an int with MaxLength 4, not a text (round 5, B04b). A Data Extension's Locale field is a varchar of 5 characters.
- A new Data Extension may take the name of one in the Recycle Bin: MCE accepted it twice (round 5, A16), where Salesforce Help says the name cannot be reused while MCE retains the deleted one.
- Append and Overwrite are refused at the save when the query reads the target anywhere: in `FROM`, a `LEFT JOIN`, a subquery or a later `UNION` branch (MCE050). Update saves. The target's name in a block comment or a text value is no read.
- Automation Studio's editor runs the same check as Validate. A CTE or `STRING_SPLIT` is refused there too, and its Finish gives the save's errors, such as "Cannot find table 0." for a `--` comment before `SELECT`.
- A raw binary value in the output (`HASHBYTES`, `@@DBTS`) can leave the rows unreadable, or SQL Studio fails to fetch the results with "Could not fetch results: Internal Server Error". Write it as hex with `CONVERT(VARCHAR(n), x, 2)` (MCE099).
- `USER_NAME()` returns one generic database user for the whole account, and `HOST_NAME()` returns an MCE server name.
