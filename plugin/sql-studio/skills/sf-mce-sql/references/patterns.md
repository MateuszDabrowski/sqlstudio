# Query patterns

Short recipes for questions that come up often. Each query is lint-clean and laid out as `format` lays it out, and follows the style guide: one table has no alias and no prefix, a join has an alias on every table and a prefix on every column, and a plain column has no `AS` while a renamed or computed column has one. Version 1.5.1.

Change the names to the user's. `Orders` and its fields are an example Data Extension.

## The latest row per group

Use it when each group has many rows and you want the newest one, with all its columns: the latest order of each subscriber.

```sql
SELECT
      OrderID
    , SubscriberKey
    , OrderDate
    , Total
FROM (
    SELECT
          OrderID
        , SubscriberKey
        , OrderDate
        , Total
        , ROW_NUMBER() OVER (
            PARTITION BY SubscriberKey
            ORDER BY OrderDate DESC, OrderID DESC
          ) AS RowNumber
    FROM Orders
) AS ranked
WHERE RowNumber = 1
```

Number the rows in a derived table, and keep number 1 outside it. A window function cannot sit in `WHERE` (MCE076), so the filter has to be outside the query that holds it. Put a tie-breaker after the date in the `ORDER BY` (here `OrderID`), so two rows with the same date do not leave the winner to chance. The outer `SELECT` names its columns, which leaves `RowNumber` out of the result.

MCE062 reads the bare columns inside the derived table when the schema file lists `Orders` with its fields. Without the file, check `OrderID`, `SubscriberKey`, `OrderDate` and `Total` against the fields of `Orders` by hand, here and in the query you write.

## A but never B

Use it for the rows of one set that have no match in another: the subscribers a send reached that never opened it.

```sql
SELECT s.SubscriberKey
FROM _Sent AS s
WHERE
    s.JobID = 1234
    AND NOT EXISTS (
        SELECT 1
        FROM _Open AS o
        WHERE
            o.JobID = s.JobID
            AND o.ListID = s.ListID
            AND o.BatchID = s.BatchID
            AND o.SubscriberID = s.SubscriberID
    )
```

`NOT EXISTS` finds the rows with no match. `NOT IN (SELECT ...)` is risky: it returns no row at all when the subquery yields a single NULL (MCE027). The subquery reads a column of the outer query, so both tables have an alias and a prefix. Match a send to its open on JobID, ListID, BatchID and SubscriberID together. For the subscribers who have no row at all in a tracking view in a window, see "No row in a tracking view".

## No row in a tracking view

Use it for the subscribers with no row in a tracking view in a window: the active subscribers who were sent nothing in the last 90 days.

```sql
SELECT
      sub.SubscriberKey
    , sub.EmailAddress
FROM _Subscribers AS sub
WHERE
    sub.Status = 'active'
    AND NOT EXISTS (
        SELECT 1
        FROM _Sent AS s
        WHERE
            s.SubscriberID = sub.SubscriberID
            AND s.EventDate >= DATEADD(DAY, -90, GETDATE())
    )
```

`NOT EXISTS` finds the subscribers with no matching row. Match on `SubscriberID`, which both views hold. Put the `EventDate` filter inside the subquery. A tracking view is large (up to six months of data) and a query stops after 30 minutes, so the subquery should read only the window you mean. MCE045 reads the subquery too, and warns when it has no filter. A view keeps six months at most, so this query cannot test "never sent anything": a subscriber whose last send is older than 90 days comes back. The subquery reads a column of the outer query, so both tables have an alias and a prefix.

## One row per primary key

Use it when the target Data Extension has a primary key: the query should return one row for each key value. A primary key names one row. An Append of a key the target already holds fails the run, and so does an Append of a key that its own result holds more than once, even into an empty target. An Update fails on a repeated key that the target lacks, and for a key the target holds it kept the first row of the key in the source's read order. An Overwrite of such a result wrote one row per key, the last in the source's read order, and gave no error. Nothing in the query picks any of these rows, so do not rely on them: return one row for each key. MCE104 reports a query that can return a key more than once.

```sql
SELECT
      SubscriberKey
    , MIN(OrderDate)    AS FirstOrderDate
    , MAX(OrderDate)    AS LastOrderDate
    , COUNT(*)          AS OrderCount
FROM Orders
GROUP BY SubscriberKey
```

`GROUP BY` the key gives one row per value, with the other columns as aggregates. When the other columns have to come from one row, use "The latest row per group" with the key as the group.

## The last N days of a tracking view

Use it for `_Sent`, `_Open`, `_Click`, `_Bounce`, `_Complaint` and `_Unsubscribe`.

```sql
SELECT
      SubscriberKey
    , JobID
    , EventDate AS SentDate
FROM _Sent
WHERE EventDate >= DATEADD(DAY, -30, GETDATE())
```

A tracking view holds up to six months of data, and a query that reads all of it can hit the 30-minute limit (MCE045). `EventDate` is MCE server time, as `GETDATE()` is, so the comparison needs no time zone (MCE033).

## Sends with their email name

Use it to add the email's name, subject or delivery time to a send-log view.

```sql
SELECT
      s.SubscriberKey
    , j.EmailName
    , s.EventDate AS SentDate
FROM _Sent          AS s
    INNER JOIN _Job AS j
        ON j.JobID = s.JobID
WHERE s.EventDate >= DATEADD(DAY, -30, GETDATE())
```

`_Job` holds the email name, subject and delivery time of a send, and joins on JobID. The condition names the column of the newly joined table first.

## The last open of each subscriber

Use it for the date of the latest event of each subscriber.

```sql
SELECT
      SubscriberKey
    , MAX(EventDate) AS LastOpenDate
FROM _Open
WHERE EventDate >= DATEADD(DAY, -90, GETDATE())
GROUP BY SubscriberKey
```

Do not add `IsUnique = 1` here. It keeps only the first event of a subscriber for a send, so the date would be that of the first open. Leave it out as well when you count every event.

## The parent's subscribers from a child Business Unit

Use it in a child Business Unit when the query needs the subscribers of the parent.

```sql
SELECT
      SubscriberKey
    , EmailAddress
FROM Ent._Subscribers
WHERE Status = 'active'
```

In a child, `_Subscribers` holds the child's own rows, and `Ent._Subscribers` the parent-level subscribers. The parent Business Unit refuses the `Ent.` prefix (MCE064), so run this one only in a child.
