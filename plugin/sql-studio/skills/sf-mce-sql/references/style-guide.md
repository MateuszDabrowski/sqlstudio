# SQL style guide

The author's MCE SQL Style Guide, kept to the rules. It is Mateusz Dąbrowski's, from mateuszdabrowski.pl, and it is a preference. Two rules are the must-haves: be consistent across the codebase, and strive for good readability. If the user's team has another convention, use theirs.

## Who applies what

`node scripts/sf-mce-sql.js format` applies the layout. Run it. Do not lay a query out by hand.

`format` does these:

- Writes keywords, functions and type names in UPPERCASE.
- Indents by 4 spaces. The select list is indented by 6 on its first line and 4 on the others, so the commas line up.
- Puts a comma at the start of each line.
- Puts one column, one condition and one `JOIN` or `ON` per line. A `GROUP BY` or `ORDER BY` of two or more items puts each on its own line, and so does a `ROLLUP` or `CUBE` of two or more, inside its parentheses. `OFFSET` and `FETCH` go on a line of their own after `ORDER BY`.
- Puts a blank line before and after `UNION`, `UNION ALL`, `INTERSECT` and `EXCEPT` between whole queries. Inside parentheses, the queries stay together.
- Puts a blank line before a comment of two or more lines that closes the query, such as an Output block. A one-line comment at the end stays right under the query.
- Keeps rows of sample values one a line (see below).
- Writes every `--` comment as a `/* */` block comment.
- Lines up `END` after a `CASE` in the select list, and the `)` of a subquery there, with the first character of the item, as rule 13 says. A select list of one such item puts it on its own line under `SELECT`.
- Puts a group in parentheses on lines of its own when it joins three or more conditions, or when every condition beside it is a group too. So does a call such as `IIF` whose condition joins three or more, an `OVER` with two or more of `PARTITION BY`, `ORDER BY` and a frame, and the `BETWEEN` of a condition that would run past column 100.
- Aligns the `AS` of the select list, the `THEN` of a `CASE`, the `AS` of the table aliases of a query level and the comments at the end of the select list's lines on a tab stop (see below).
- Adds `AS` before an alias and `INNER` before a bare `JOIN`.
- Writes `!=` for `<>`, and full date parts for abbreviations (`MONTH` for `mm`).
- Writes a `--` comment as a `/* */` comment, as the save of a Query Activity treats a line comment as never closed (MCE100).
- Leaves a query it cannot lay out as it is, and says why. A query that starts with `WITH` is one (see MCE007).

You do these, because `format` does not touch names:

- PascalCase table and column names, and column aliases that suggest the type.
- `AS` only where the output name differs from the column's own: a rename, and every computed column (rule 17).
- Aliases for tables, and no alias for a query on one table.
- The first column after `ON` comes from the newly joined table.
- No apostrophes in comments.
- Single quotes for text, and no `N` in front of it.

## Rules

1. **Be consistent.** One style across the codebase.
2. **Strive for readability.** Use comments for the context a query needs, such as the reason for a filter.
3. **Block comments only.** Write `/* */`, never `--`, even for a short note at the end of a line. MCE saves the query as a Query Activity, as SQL Studio does before every run, and the save treats a line comment as never closed, where the syntax check ends it with its line. In the middle of the query, the save fails with an error about a column that has nothing wrong with it, such as "Invalid column name 'SubscriberKey'". Before `SELECT`, it fails with "Cannot find table 0." At the very end, the save goes through and the run fails with no reason. The syntax check passes all three.
4. **No apostrophes in comments.** MCE adds the `N` prefix to every text value itself. It finds the values by their apostrophes and does not skip comments. One apostrophe in a comment fails the save with "Error while processing square brackets". Apostrophes in two different comments pair up, and the `N` then lands inside your text: `'a'` came back as `aN`. A pair inside one comment is safe. A comment with no apostrophes is the only kind you need not think about. This is lint rule MCE069.
5. **UPPERCASE for SQL syntax.** `SELECT`, `FROM`, `DATEADD`, `GETDATE`. Not `Select`, not `select`.
6. **PascalCase for table and column names.** `WelcomeCampaignSegment`, `OpenDate`. Treat it as a soft rule. Another system's convention can win, and a custom convention for Data Extension names (`WEL_WelcomeCampaignSegment_20201011_OTH`) is fine. Avoid hyphens in names, as they need square brackets. Square brackets round every name is the safest style and the heaviest to read. It is a choice.
7. **One piece of information per line.** Each select column, each `WHERE` condition, each `CASE` condition, each `JOIN` and each `ON` condition on its own line. The same for each item of a `GROUP BY` or `ORDER BY` with two or more, and for each item of a `ROLLUP` or `CUBE` with two or more, indented inside its parentheses. Rows of sample values are the one exception (see below).
8. **A single column or condition stays on the `SELECT` or `WHERE` line.** `SELECT SubscriberKey` and `WHERE Domain = 'mateuszdabrowski.pl'`. With `DISTINCT` or `TOP`, keep it on the `SELECT` line and move the single column to its own line.
9. **Main keywords start at the left edge.** No keywords aligned to the right of a column.
10. **Indent a line that depends on the line above.** Columns under `SELECT`. `JOIN` lines under the table of `FROM`. `ON` under its `JOIN`. `CASE` conditions under `CASE`. Conditions under `WHERE`. A subquery follows the same rules at its own level. Use 4 spaces.
11. **Spaces around operators and after commas.** `o.JobID = s.JobID`, `DATEDIFF(HOUR, s.EventDate, o.EventDate)`. Not `o.JobID=s.JobID`.
12. **Blank lines between the parts that stand on their own.** Within one query, no blank lines. Put one before and after `UNION`, `UNION ALL`, `INTERSECT` and `EXCEPT`, so each query keeps its own block, and one before a closing comment of two or more lines, such as an Output block.
13. **Commas at the start of the line.** The first column is indented to line up with the others: `SELECT`, then `      SubscriberKey` on the next line, then `    , EmailAddress`. The same for `END` after a `CASE` in the select list.
14. **Full date parts.** `DATEADD(MONTH, -1, GETDATE())`, not `DATEADD(M, -1, GETDATE())`.
15. **`INNER JOIN`, not `JOIN`.** It is longer and explicit, and it matches `LEFT JOIN`.
16. **After `ON`, name the column of the newly joined table first.** `ON o.SubscriberKey = wel.SubscriberKey`, with `o` the table just joined.
17. **Aliases follow the number of tables.**
    - One table and no `JOIN`: no alias, no prefix.
    - Any `JOIN`: an alias for every table, and every column prefixed with it.
    - Make the alias meaningful, the first letters of the words of the table name (`wel` for `WelcomeCampaignSegment`). Not `a`, `b`, `c`.
    - The System Data Views follow this rule, with the underscore left out: `s` for `_Sent`, `o` for `_Open`, `c` for `_Click`, `j` for `_Job` and `sub` for `_Subscribers`, which would clash with `s`. These are the first letters of the name, so they are meaningful. They are not the `a`, `b`, `c` in sequence that the rule rules out. The examples in this skill use them.
    - Always `AS` between the table and its alias.
    - A plain column keeps its own name with no `AS`: `SubscriberKey` in a query on one table, `wel.SubscriberKey` in a join.
    - `AS` is for an output name that differs from the column's own. That is a rename (`o.EventDate AS OpenDate`) and every computed column: a function, a `CASE`, arithmetic or a literal. A computed column needs a name anyway (MCE010). A Data View field that starts with an underscore gets an alias without it, `_ContactID AS ContactID` (MCE015).
18. **`!=`, not `<>`.**
19. **Column names that suggest the type.** Prefer a long clear name (`IsTrackingSuppressed`) to a short unclear one (`trk`). A boolean starts with `Is`, `Has` or `Does`. A date ends with `Date`.

## The alignment override

The guide equalizes `AS` and `THEN` where it reads well, at the first tab stop after the longest line, and table aliases as a group of their own. SQL Studio's Format, and so `format`, decides by these rules:

- The aligned word starts at the smallest multiple of 4 that is greater than the end of the longest line of the group.
- Four groups align on their own: the `AS` of the select list, the `THEN` of one `CASE`, the `AS` of the table aliases of one query level, and the comments at the end of the select list's lines.
- A group of one keeps one space.
- Every single-line item of the select list with an alias aligns, a plain column or a computed one. The longest keeps one space when it is at least 2.5 times as long as the next longest and 16 or more characters longer, the guide's huge imbalance: `DATEDIFF(HOUR, s.EventDate, o.EventDate) AS TimeToOpen` under five plain columns. An item that ends past column 100 keeps one space too.
- The `END AS x` or `) AS x` line of a multi-line item joins the alignment of the single-line items, and makes none of its own.
- A `CASE` aligns its `THEN` unless a `WHEN` joins conditions with `OR`, the guide's single complex `WHEN`.
- The comments at the end of the select list's lines start on the tab stop after the longest line that has one. A comment alone keeps one space, and so does the comment of a line far longer than the rest, 2.5 times as long as the next and 16 characters longer, as for `AS`. The length of a comment never moves the `AS` column.

Do not align by hand. Run `format`.

## The shape of a finished query

```sql
SELECT
      s.SubscriberKey
    , j.EmailName
    , s.EventDate   AS SentDate
    , o.EventDate   AS OpenDate
    , DATEDIFF(HOUR, s.EventDate, o.EventDate) AS TimeToOpen
FROM _Sent          AS s
    LEFT JOIN _Job  AS j
        ON j.JobID = s.JobID
    LEFT JOIN _Open AS o
        ON o.JobID = s.JobID
        AND o.ListID = s.ListID
        AND o.BatchID = s.BatchID
        AND o.SubscriberID = s.SubscriberID
        AND o.IsUnique = 1
WHERE
    s.EventDate >= DATEADD(DAY, -30, GETDATE())
    AND 1 = CASE
        WHEN j.EmailName LIKE 'UPS_%'   THEN 1
        WHEN j.EmailName LIKE 'CRS_%'   THEN 1
        ELSE 0
    END
```

## Blank lines, comments and sample rows

A `UNION ALL` of two queries, with the Output block that closes the example:

```sql
SELECT SubscriberKey
FROM _Subscribers
WHERE Status = 'active'

UNION ALL

SELECT SubscriberKey
FROM _Unsubscribe
WHERE JobID = 1234

/* Output:
SubscriberKey
anna-1042
ben-2077
*/
```

Comments at the end of the select list's lines, on one tab stop:

```sql
SELECT
      Domain    AS EmailDomain      /* the part after the @ */
    , COUNT(*)  AS SubscriberCount  /* subscribers on that domain */
FROM _Subscribers
GROUP BY Domain
```

A `ROLLUP` of two items:

```sql
SELECT
      Domain
    , DATEPART(YEAR, DateJoined) AS YearJoined
    , COUNT(*) AS SubscriberCount
FROM _Subscribers
GROUP BY ROLLUP (
          Domain
        , DATEPART(YEAR, DateJoined)
    )
```

Rows of sample values are the exception to one piece of information per line. When you build a small table to test a query against, the first `SELECT` names the columns as usual, and every next row goes in one `UNION ALL SELECT` line, with no blank lines, so the rows read as the table they stand for. `format` keeps this layout only when every row is a `SELECT` of literal values with no `FROM`, the first one included:

```sql
SELECT
      'anna-1042'   AS SubscriberKey
    , 'ORD-1042'    AS OrderID
    , 74.98         AS OrderTotal
UNION ALL SELECT 'anna-1042', 'ORD-1187', 24.99
UNION ALL SELECT 'ben-2077', 'ORD-1100', 59.00
```
