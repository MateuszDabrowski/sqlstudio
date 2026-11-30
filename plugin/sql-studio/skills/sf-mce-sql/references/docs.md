# The author's MCE SQL documentation

Mateusz Dąbrowski, who wrote the style guide this skill applies, documents MCE SQL at mateuszdabrowski.pl. Point the user to it when they want to learn a function, a clause or an error, or when you say "see the article" about something you found. Link the section when the question is about one function or clause, and the article when it is about the topic. The sections below are those of SQL Studio's hover help, so a user who has both sees the same page.

Every link was checked against the headings of the site. A section link opens the article at its heading, and an article link opens its top.

## Reading and shaping data

- MCE SQL Basics, a learning path from `SELECT` to window functions, and the order of operations: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-basics/
  - Order of operations: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-basics/#order-of-operations
- MCE SQL Select: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-select/
  - Aliasing with `AS`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-select/#aliasing-with-as
  - `TOP`, with `PERCENT` and `WITH TIES`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-select/#top
  - `ORDER BY`, `ASC` and `DESC`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-select/#top-with-order-by
  - Why `ORDER BY` needs `TOP`, and `OFFSET` with `FETCH`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-select/#order-by-without-top
  - `DISTINCT`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-select/#distinct
- MCE SQL From: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-from/
  - System Data Views: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-from/#system-data-views
  - The `Ent.` prefix of a child Business Unit: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-from/#enterprise-data-extension
- MCE SQL Join: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-join/
  - Join types: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-join/#join-types
  - `ON` and the table name prefix: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-join/#joining-on
  - `UNION`, `INTERSECT` and `EXCEPT`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-join/#union
- MCE SQL Where: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-where/
  - `AND` and `OR`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-where/#logical-operators
  - `BETWEEN` and `IN`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-where/#between-shorthand
- MCE SQL Case, with `IIF`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-case/
- MCE SQL Like, wildcards and `NOT LIKE`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-like/
- MCE SQL Null Functions: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-null-functions/
  - `IS NULL` and `IS NOT NULL`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-null-functions/#is-null
  - `ISNULL`, `COALESCE` and `NULLIF`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-null-functions/#isnull

## Functions

- MCE SQL String Functions: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-string-functions/
  - `LEFT` and `RIGHT`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-string-functions/#left--right
  - `CHARINDEX` and `PATINDEX`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-string-functions/#charindex
  - `SUBSTRING`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-string-functions/#substring
  - `REPLACE` and `TRANSLATE`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-string-functions/#replace-and-translate
  - `CONCAT`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-string-functions/#concat
  - `STRING_AGG`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-string-functions/#string_agg
  - `STRING_SPLIT`, which MCE refuses, and the workaround: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-string-functions/#string_split
  - `LTRIM`, `RTRIM` and `TRIM`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-string-functions/#ltrim-rtrim-and-trim
- MCE SQL Date Functions: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-date-functions/
  - `GETDATE`, `GETUTCDATE` and the server time zone: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-date-functions/#getdate--getutcdate
  - `DATEPART` and the date parts: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-date-functions/#datepart
  - `DATEADD`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-date-functions/#dateadd
  - `DATEDIFF`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-date-functions/#datediff
  - `AT TIME ZONE`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-date-functions/#at-time-zone
  - `FORMAT` with dates: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-date-functions/#format-with-dates
  - Date recipes, such as the last full month and birthdays: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-date-functions/#date-recipes
- MCE SQL Numeric Functions: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-numeric-functions/
- MCE SQL Conversion Functions: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-conversion-functions/
  - `CAST` and `CONVERT`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-conversion-functions/#cast--convert
  - `CONVERT` date style codes: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-conversion-functions/#convert-date-style-codes
  - `TRY_CONVERT`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-conversion-functions/#try_convert
- MCE SQL Aggregate Functions: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-aggregate-functions/
  - `GROUP BY`, with `ROLLUP` and `CUBE`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-aggregate-functions/#group-by
  - `COUNT`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-aggregate-functions/#count
  - `HAVING`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-aggregate-functions/#having
- MCE SQL Window Functions: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-window-functions/
  - `OVER` and `PARTITION BY`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-window-functions/#over-and-partition-by
  - `ROW_NUMBER`, the latest row per group: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-window-functions/#row_number
  - `RANK` and `DENSE_RANK`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-window-functions/#rank-and-dense_rank
  - Running totals and frames: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-window-functions/#running-totals-and-frames
  - `LAG` and `LEAD`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-window-functions/#lag-and-lead
  - `IGNORE NULLS`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-window-functions/#ignore-nulls
- MCE SQL JSON Functions: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-json-functions/
  - `ISJSON`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-json-functions/#isjson
  - `JSON_VALUE`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-json-functions/#json_value
  - `JSON_QUERY`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-json-functions/#json_query
  - `OPENJSON`, which MCE refuses, and the workaround: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-json-functions/#openjson
  - `JSON_OBJECT` and `JSON_ARRAY`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-json-functions/#json_object-and-json_array
  - `FOR JSON PATH`: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-json-functions/#for-json-path

## Style and errors

- MCE SQL Style Guide, the guide `format` follows: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-style-guide/
  - Comments, and why a `--` comment breaks a Query Activity: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-style-guide/#comments
- MCE SQL Errors, each message of the query check, the save and the run with its cause and fix: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-errors/
  - The syntax check errors: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-errors/#mce-sql-syntax-check-errors
  - The save errors of a Query Activity: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-errors/#mce-query-activity-save-errors
  - The run errors of a Query Activity: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/sql-errors/#mce-query-activity-run-errors

## Data Views

- MCE System Data Views, with `_Subscribers`, `_Job`, `_Sent`, `_Open`, `_Click`, `_Bounce` and the others: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/config/system-data-views/
  - A view has a heading of its own, named as the view in lower case, such as https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/config/system-data-views/#_sent
- MCE Mobile Connect Data Views: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/config/mobile-connect-data-views/
- MCE MobilePush Data Views: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/config/mobile-push-data-views/

## Debugging recipes

- Email send debugging, step by step: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/snippets/sql-debugging-email-sends/
- Problems with the All Contacts list: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/snippets/sql-debugging-all-contacts/
- Values too long for their field: https://mateuszdabrowski.pl/docs/salesforce/marketing-cloud-engagement/sql/snippets/sql-debugging-value-length/
