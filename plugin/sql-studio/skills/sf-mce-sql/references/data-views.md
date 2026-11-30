# System Data Views

Generated from SQL Studio 1.5.1. Do not edit it by hand: the build writes it from the same data the linter reads.

A System Data View is a table MCE keeps for you. Its name starts with an underscore, and a query reads it as it reads a Data Extension. Open the section of the view you need, with grep for its heading, and not the whole file.

| View | Fields | Joins on |
|---|---|---|
| _Subscribers | 11 | SubscriberID / SubscriberKey |
| _EnterpriseAttribute | 2 | _SubscriberID |
| _Job | 37 | JobID |
| _Sent | 11 | JobID, ListID, BatchID, SubscriberID / SubscriberKey |
| _Open | 12 | JobID, ListID, BatchID, SubscriberID / SubscriberKey |
| _Click | 15 | JobID, ListID, BatchID, SubscriberID / SubscriberKey |
| _Bounce | 22 | JobID, ListID, BatchID, SubscriberID / SubscriberKey |
| _Complaint | 10 | JobID, ListID, BatchID, SubscriberID / SubscriberKey |
| _Unsubscribe | 10 | JobID, ListID, BatchID, SubscriberID / SubscriberKey |
| _BusinessUnitUnsubscribes | 5 | SubscriberID / SubscriberKey |
| _ListSubscribers | 12 | SubscriberID / SubscriberKey, ListID |
| _ReconcilableDispositionView | 10 | SubscriberKey, MessageKey |
| _Journey | 8 | VersionID |
| _JourneyActivity | 6 | VersionID, ActivityID |
| _AutomationInstance | 17 | AutomationInstanceID |
| _AutomationActivityInstance | 15 | AutomationInstanceID, ActivityInstanceID |
| _MobileAddress | 21 | _ContactID, _MobileNumber |
| _MobileSubscription | 13 | _MobileNumber |
| _SubscriberSMS | 10 | SubscriberID / SubscriberKey |
| _SMSSubscriptionLog | 14 | SubscriberKey, SubscriptionDefinitionID |
| _SMSMessageTracking | 46 | SubscriberID / SubscriberKey, Mobile |
| _UndeliverableSMS | 5 | MobileNumber |
| _Coupon | 5 | ExternalKey |
| _FTAF | 12 | JobID, SubscriberID / SubscriberKey |
| _SurveyResponse | 19 | JobID, SubscriberID / SubscriberKey, SurveyID, QuestionID |
| _SocialNetworkTracking | 19 | SubscriberID / SubscriberKey |
| _SocialNetworkImpressions | 15 | JobID |
| _PushAddress | 35 | _ContactID, _DeviceID, _APID |
| _PushTag | 7 | _DeviceID, _APID |

## _Subscribers

Core subscriber record for every entry on the All Subscribers list: identity, status and top-level bounce/join/unsubscribe dates.

- Joins on: SubscriberID / SubscriberKey
- Alias SQL Studio uses in joins: `sub`
- Enterprise level: in a child Business Unit, write `Ent._Subscribers` to read the parent level. The parent refuses the prefix (MCE064).
- Notes: No 6-month retention limit, unlike most tracking views. From a child Business Unit, add the Ent. prefix (Ent._Subscribers) to see parent-level subscribers instead of only the child BU's own rows.

| Field | Type | Notes |
|---|---|---|
| SubscriberID | Number |  |
| DateUndeliverable | Date |  |
| DateJoined | Date |  |
| DateUnsubscribed | Date |  |
| Domain | Text(254) |  |
| EmailAddress | EmailAddress(254) |  |
| BounceCount | Number |  |
| SubscriberKey | Text(254) |  |
| SubscriberType | Text(100) | Values: ExactTarget, Unknown External System |
| Status | Text(12) | Values: active, held, unsubscribed, bounced |
| Locale | Locale |  |

## _EnterpriseAttribute

Profile and Preference Attributes captured in Email Studio, one row per subscriber.

- Joins on: _SubscriberID
- Alias SQL Studio uses in joins: `ea`
- Enterprise level: in a child Business Unit, write `Ent._EnterpriseAttribute` to read the parent level. The parent refuses the prefix (MCE064).
- Notes: Enterprise 2.0 only. From a child Business Unit, query it as Ent._EnterpriseAttribute. In the parent, leave the prefix out, since the parent refuses Ent. (org check, 2026-09-28). Joins to _Subscribers on _SubscriberID (leading underscore, unlike every other view's SubscriberID). Attribute column names containing spaces need [brackets]. No 6-month retention limit.

| Field | Type | Notes |
|---|---|---|
| _SubscriberID | Number |  |
| [Profile/Preference Attribute] | Text | Not confirmed on an org |

## _Job

One row per email send job: subject, from address, schedule and delivery timing, useful for context missing from the tracking views.

- Joins on: JobID
- Alias SQL Studio uses in joins: `job`
- Notes: Business-Unit-specific. 6-month retention. Join to _Sent/_Open/_Click/_Bounce/_Complaint/_Unsubscribe on JobID.

| Field | Type | Notes |
|---|---|---|
| JobID | Number |  |
| EmailID | Number |  |
| AccountID | Number |  |
| AccountUserID | Number |  |
| FromName | Text(130) |  |
| FromEmail | EmailAddress(100) |  |
| SchedTime | Date |  |
| PickupTime | Date |  |
| DeliveredTime | Date |  |
| EventID | Text(50) |  |
| IsMultipart | Boolean |  |
| JobType | Text(50) | Values: null, MULTIPLE_SEND |
| JobStatus | Text(50) | Values: Deleted, New |
| ModifiedBy | Number |  |
| ModifiedDate | Date |  |
| EmailName | Text(100) |  |
| EmailSubject | Text(200) |  |
| IsWrapped | Boolean |  |
| TestEmailAddr | EmailAddress(128) |  |
| Category | Text(100) | Values: Test Send Emails, Triggered Sends |
| BccEmail | EmailAddress(100) |  |
| OriginalSchedTime | Date |  |
| CreatedDate | Date |  |
| CharacterSet | Text(30) | Values: Unicode - UTF-8 |
| IPAddress | Text(50) |  |
| SalesForceTotalSubscriberCount | Number |  |
| SalesForceErrorSubscriberCount | Number |  |
| SendType | Text(128) | Values: ExactTargetSend |
| DynamicEmailSubject | Text |  |
| SuppressTracking | Boolean |  |
| SendClassificationType | Text(32) | Values: Default Commercial, Default Transactional |
| SendClassification | Text(36) |  |
| ResolveLinksWithCurrentData | Boolean |  |
| EmailSendDefinition | Text(36) |  |
| DeduplicateByEmail | Boolean |  |
| TriggererSendDefinitionObjectID | Text |  |
| TriggeredSendCustomerKey | Text |  |

## _Sent

One row per successful send event: who received a given email job and when.

- Joins on: JobID, ListID, BatchID, SubscriberID / SubscriberKey
- Alias SQL Studio uses in joins: `s`
- Notes: 6-month retention. Readable at the parent level across Business Units via OYBAccountID. Filter by EventDate or JobID to avoid the 30-minute AutoKill timeout on this potentially large view.

| Field | Type | Notes |
|---|---|---|
| AccountID | Number |  |
| OYBAccountID | Number |  |
| JobID | Number |  |
| ListID | Number |  |
| BatchID | Number |  |
| SubscriberID | Number |  |
| SubscriberKey | Text(254) |  |
| EventDate | Date |  |
| Domain | Text(128) |  |
| TriggererSendDefinitionObjectID | Text |  |
| TriggeredSendCustomerKey | Text |  |

## _Open

One row per email open event, based on the tracking pixel loading.

- Joins on: JobID, ListID, BatchID, SubscriberID / SubscriberKey
- Alias SQL Studio uses in joins: `o`
- Notes: 6-month retention. Relies on an invisible 1px tracking image loading, so opens can be under-reported when images are blocked. Use IsUnique = 1 to count first opens instead of every reopen.

| Field | Type | Notes |
|---|---|---|
| AccountID | Number |  |
| OYBAccountID | Number |  |
| JobID | Number |  |
| ListID | Number |  |
| BatchID | Number |  |
| SubscriberID | Number |  |
| SubscriberKey | Text(254) |  |
| EventDate | Date |  |
| Domain | Text(128) |  |
| IsUnique | Boolean |  |
| TriggererSendDefinitionObjectID | Text |  |
| TriggeredSendCustomerKey | Text |  |

## _Click

One row per link click event inside a tracked email.

- Joins on: JobID, ListID, BatchID, SubscriberID / SubscriberKey
- Alias SQL Studio uses in joins: `c`
- Notes: 6-month retention. Use IsUnique = 1 to count first clicks. Group by URL rather than LinkContent to avoid splitting one link across its many personalized final values.

| Field | Type | Notes |
|---|---|---|
| AccountID | Number |  |
| OYBAccountID | Number |  |
| JobID | Number |  |
| ListID | Number |  |
| BatchID | Number |  |
| SubscriberID | Number |  |
| SubscriberKey | Text(254) |  |
| EventDate | Date |  |
| Domain | Text(128) |  |
| URL | Text(900) |  |
| LinkName | Text(1024) |  |
| LinkContent | Text |  |
| IsUnique | Boolean |  |
| TriggererSendDefinitionObjectID | Text |  |
| TriggeredSendCustomerKey | Text |  |

## _Bounce

One row per bounce event, categorized by bounce type and reason.

- Joins on: JobID, ListID, BatchID, SubscriberID / SubscriberKey
- Alias SQL Studio uses in joins: `b`
- Notes: 6-month retention. Watch SMTPCode 541/554 as spam/blocklist indicators. SMTPBounceReason is nvarchar(max); LEFT(SMTPBounceReason, 4000) before writing it to a Data Extension text field. Use IsUnique = 1 to isolate first bounces.

| Field | Type | Notes |
|---|---|---|
| AccountID | Number |  |
| OYBAccountID | Number |  |
| JobID | Number |  |
| ListID | Number |  |
| BatchID | Number |  |
| SubscriberID | Number |  |
| SubscriberKey | Text(254) |  |
| EventDate | Date |  |
| IsUnique | Boolean |  |
| Domain | Text(128) |  |
| BounceCategoryID | Number | Values: 1 (Hard Bounce), 2 (Soft Bounce), 3 (Block Bounce), 4 (Unknown Bounce), 5 (Technical/Other Bounce) |
| BounceCategory | Text(50) | Values: Hard Bounce, Soft Bounce, Block Bounce, Unknown Bounce, Technical/Other Bounce |
| BounceSubcategoryID | Number |  |
| BounceSubcategory | Text(50) | Values: Complaints, Blocked, Content, Authentication, User Unknown, Domain Unknown, Bad Address Syntax, Mailbox Full, Inactive Account, Server Too Busy, Data Format Error, Network Error, Other, Unknown |
| BounceTypeID | Number | Values: 0 (immediate), 1 (delayed) |
| BounceType | Text(50) | Values: immediate, delayed |
| SMTPBounceReason | Text |  |
| SMTPMessage | Text |  |
| SMTPCode | Number |  |
| TriggererSendDefinitionObjectID | Text |  |
| TriggeredSendCustomerKey | Text |  |
| IsFalseBounce | Boolean |  |

## _Complaint

One row per spam complaint reported through an Email Service Provider Feedback Loop (FBL).

- Joins on: JobID, ListID, BatchID, SubscriberID / SubscriberKey
- Alias SQL Studio uses in joins: `comp`
- Notes: 6-month retention. FBL is supported for many mailbox providers but not Yahoo or Gmail, which use separate complaint systems. Complaints also generate a matching row in _Unsubscribe.

| Field | Type | Notes |
|---|---|---|
| AccountID | Number |  |
| OYBAccountID | Number |  |
| JobID | Number |  |
| ListID | Number |  |
| BatchID | Number |  |
| SubscriberID | Number |  |
| SubscriberKey | Text(254) |  |
| EventDate | Date |  |
| IsUnique | Boolean |  |
| Domain | Text(128) |  |

## _Unsubscribe

One row per unsubscribe event: the act of unsubscribing, not the subscriber's current status.

- Joins on: JobID, ListID, BatchID, SubscriberID / SubscriberKey
- Alias SQL Studio uses in joins: `u`
- Notes: 6-month retention. Sources include the List-Unsubscribe header, the LogUnsubEvent API, Reply Mail Management, spam complaints, and the Preference Center. Status changes made via import, API, or a manual UI edit show up in _Subscribers but not here. Use IsUnique = 1 to isolate first events.

| Field | Type | Notes |
|---|---|---|
| AccountID | Number |  |
| OYBAccountID | Number |  |
| JobID | Number |  |
| ListID | Number |  |
| BatchID | Number |  |
| SubscriberID | Number |  |
| SubscriberKey | Text(254) |  |
| EventDate | Date |  |
| IsUnique | Boolean |  |
| Domain | Text(128) |  |

## _BusinessUnitUnsubscribes

Current list of contacts unsubscribed at the Business Unit level (not a historical event log).

- Joins on: SubscriberID / SubscriberKey
- Alias SQL Studio uses in joins: `buu`
- Notes: No 6-month retention limit; rows disappear if the contact is deleted or resubscribes. UnsubDateUTC is in UTC, unlike most other views which use Central Standard Time. To match a row here to its _Unsubscribe.EventDate counterpart, compare with a 6-hour offset, e.g. DATEDIFF(MINUTE, u.EventDate, DATEADD(HOUR, -6, b.UnsubDateUTC)) < 1.

| Field | Type | Notes |
|---|---|---|
| BusinessUnitID | Number |  |
| SubscriberID | Number |  |
| SubscriberKey | Text(254) |  |
| UnsubDateUTC | Date | Time zone: UTC |
| UnsubReason | Text(100) | Values: Spam Complaint, Unsubscribed from list details on subscriber properties dialog., Unsubscribed by Salesforce MCE RMM service based on subscriber Leave/Reply email., Unsubscribed by subscriber edit API call., Unsubscribed from the Subscription Center, Unsubscribed via Import |

## _ListSubscribers

Current subscription status of every subscriber across every list and suppression list, not only the All Subscribers list.

- Joins on: SubscriberID / SubscriberKey, ListID
- Alias SQL Studio uses in joins: `ls`
- Notes: No 6-month retention limit. Business-Unit-specific; a parent BU cannot query a child BU's lists here except via the shared All Subscribers list.

| Field | Type | Notes |
|---|---|---|
| AddedBy | Number |  |
| AddMethod | Text(17) | Values: API, Imported, WebApplication, DataExtensionSend, Unknown |
| CreatedDate | Date |  |
| DateUnsubscribed | Date |  |
| EmailAddress | Text(254) |  |
| ListID | Number |  |
| ListName | Text(50) |  |
| ListType | Text(16) | Values: Publication List, Suppression List, List, Group, FTAF List, Unknown |
| Status | Text(12) | Values: active, held, unsubscribed, bounced |
| SubscriberID | Number |  |
| SubscriberKey | Text(254) |  |
| SubscriberType | Text(100) |  |

## _ReconcilableDispositionView

Final delivery status (queued, sent, or not sent) for transactional sends configured for reconciliation.

- Joins on: SubscriberKey, MessageKey
- Alias SQL Studio uses in joins: `rd`
- Notes: Only 7 days of retention, far shorter than other views. Requires a sendable reconcilable Data Extension template and transactional reconciliation to be configured. Without that setup, Validate says it is not a known data view. MessageKey lets you match a row back to the source system to prevent duplicate sends.

| Field | Type | Notes |
|---|---|---|
| JobId | Number |  |
| Channel | Number | Values: 0 (Email), 1 (SMS) |
| Disposition | Number | Values: 0 (Queued), 1 (Sent), 2 (NotSent) |
| MessageKey | Text(100) |  |
| SubscriberKey | Text(254) |  |
| SubscriberID | Number |  |
| ErrorCodeID | Number |  |
| ErrorName | Text |  |
| ErrorDescription | Text |  |
| StartTime | Date |  |

## _Journey

Metadata and version history for every Journey (Journey Builder canvas).

- Joins on: VersionID
- Alias SQL Studio uses in joins: `j`
- Notes: Business-Unit-specific. 6-month retention. Use VersionID to join to _JourneyActivity; use JourneyStatus in WHERE/CASE logic to focus reporting on Running journeys.

| Field | Type | Notes |
|---|---|---|
| VersionID | Text |  |
| JourneyID | Text |  |
| JourneyName | Text(200) |  |
| VersionNumber | Number |  |
| CreatedDate | Date |  |
| LastPublishedDate | Date |  |
| ModifiedDate | Date |  |
| JourneyStatus | Text(100) | Values: Draft, Running, Finishing, Stopped, Deleted |

## _JourneyActivity

One row per activity (email, wait, decision split, API event, ...) defined on a Journey canvas.

- Joins on: VersionID, ActivityID
- Alias SQL Studio uses in joins: `ja`
- Notes: Business-Unit-specific. 6-month retention. JourneyActivityObjectID maps to TriggererSendDefinitionObjectID on _Job/_Sent/_Open/_Click/_Bounce, which is how a Journey's send activities link to engagement data. VersionID joins back to _Journey.

| Field | Type | Notes |
|---|---|---|
| VersionID | Text |  |
| ActivityID | Text |  |
| ActivityName | Text(200) |  |
| ActivityExternalKey | Text(200) |  |
| JourneyActivityObjectID | Text |  |
| ActivityType | Text(512) | Values: null, APIEvent, Audience, AutomationAudience, CloudPagesSmartCaptureSubmissionEvent, ContactEvent, EMAILAUDIENCE, EMAILV2, ENGAGEMENTDECISION, Event, ExitCriteria, MULTICRITERIADECISION, NOOP, PUSHNOTIFICATIONACTIVITY, RANDOMSPLIT, SENDTOLINESYNC, StartActivity, STOWAIT, transactional-api, UPDATECONTACTDATA, WAIT |

## _AutomationInstance

One row per historical run of an Automation Studio automation.

- Joins on: AutomationInstanceID
- Alias SQL Studio uses in joins: `ai`
- Notes: Business-Unit-specific. Dates are UTC; compare with GETUTCDATE(). AutomationInstanceID joins to _AutomationActivityInstance.

| Field | Type | Notes |
|---|---|---|
| MemberID | Number |  |
| AutomationName | Text |  |
| AutomationDescription | Text |  |
| AutomationCustomerKey | Text |  |
| AutomationInstanceID | Text |  |
| AutomationType | Text | Values: Schedule, File Drop, Trigger |
| AutomationNotificationRecipient_Complete | Text |  |
| AutomationNotificationRecipient_Error | Text |  |
| AutomationNotificationRecipient_Skip | Text |  |
| AutomationStepCount | Number |  |
| AutomationInstanceIsRunOnce | Boolean |  |
| FilenameFromTrigger | Text |  |
| AutomationInstanceScheduledTime_UTC | Date | Time zone: UTC |
| AutomationInstanceStartTime_UTC | Date | Time zone: UTC |
| AutomationInstanceEndTime_UTC | Date | Time zone: UTC |
| AutomationInstanceStatus | Text | Values: QueuedFile, Initialized, Executing, Stopped, Complete, Error |
| AutomationInstanceActivityErrorDetails | Text |  |

## _AutomationActivityInstance

One row per activity execution within an automation run, useful for finding which step failed or ran slowly.

- Joins on: AutomationInstanceID, ActivityInstanceID
- Alias SQL Studio uses in joins: `aai`
- Notes: Business-Unit-specific. Dates are UTC; compare with GETUTCDATE(). AutomationInstanceID joins back to _AutomationInstance; JobID joins to _Job for email-send steps.

| Field | Type | Notes |
|---|---|---|
| MemberID | Number |  |
| JobID | Number |  |
| AutomationName | Text |  |
| AutomationCustomerKey | Text |  |
| AutomationInstanceID | Text |  |
| ActivityCustomerKey | Text |  |
| ActivityInstanceID | Text |  |
| ActivityType | Number | Values: 33 (SMS Activity), 42 (Send Email), 43 (Import File), 45 (Refresh Group), 53 (File Transfer), 73 (Data Extract), 84 (Report Definition), 300 (SQL Query), 303 (Filter), 423 (Script), 425 (Data Factory Utility Activity), 426 (Refresh Segment Template), 427 (Publish Audience), 467 (Wait), 724 (Refresh Mobile Filtered List), 725 (Send SMS), 726 (Import Mobile Contacts), 733 (Journey Builder Event Activity), 736 (Send Push), 749 (Fire Event), 771 (Salesforce Email Send), 772 (Mobile Connect Send Salesforce Sync Subscriber), 783 (Send GroupConnect), 1000 (Verification), 1010 (Interaction Studio Data), 1101 (Interactions), 1701 (Batch Personalization), 3700 (Contact to Business Unit Mapping) |
| ActivityName | Text |  |
| ActivityDescription | Text |  |
| ActivityInstanceStep | Text |  |
| ActivityInstanceStartTime_UTC | Date | Time zone: UTC |
| ActivityInstanceEndTime_UTC | Date | Time zone: UTC |
| ActivityInstanceStatus | Text | Values: Initialized, Executing, Complete, Error, NotSelected |
| ActivityInstanceStatusDetails | Text(4000) |  |

## _MobileAddress

Mobile Connect contact record: one row per mobile number known to MobileConnect, with source, carrier and locale metadata.

- Joins on: _ContactID, _MobileNumber
- Alias SQL Studio uses in joins: `ma`
- Notes: Officially unsupported by Salesforce but functional in practice. _SMSMessageTracking joins to this view on Mobile = _MobileNumber.

| Field | Type | Notes |
|---|---|---|
| _MobileID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| _ContactID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| _MobileNumber | Text(15) |  |
| _Status | Number | Values: 1 (Active), 2 (Inactive), 3 (Deleted) |
| _Source | Number | Values: 0 (Unspecified), 1 (Webcollect), 2 (API), 3 (FTAF), 4 (Import), 5 (MoveCopy), 6 (Manual), 7 (SalesForce), 8 (Segmentation), 9 (GenericExtension), 10 (CustomObject), 11 (FacebookAPI), 12 (SmartCapture), 13 (MobileOptIn) |
| _SourceObjectId | Text(200) |  |
| _Priority | Number |  |
| _Channel | Text(20) |  |
| _CarrierID | Number |  |
| _CountryCode | Text(2) |  |
| _CreatedDate | Date |  |
| _CreatedBy | Text |  |
| _ModifiedDate | Date |  |
| _ModifiedBy | Text |  |
| _City | Text(200) |  |
| _State | Text(200) |  |
| _ZipCode | Text(20) |  |
| _FirstName | Text(100) |  |
| _LastName | Text(100) |  |
| _UTCOffset | Decimal(4,2) |  |
| _IsHonorDST | Boolean |  |

## _MobileSubscription

Legacy MobileConnect subscription (opt-in/opt-out) log, superseded by _SMSSubscriptionLog.

- Joins on: _MobileNumber
- Alias SQL Studio uses in joins: `ms`
- Notes: Officially unsupported; use _SMSSubscriptionLog instead for new development.

| Field | Type | Notes |
|---|---|---|
| _SubscriptionDefinitionID | Text |  |
| _MobileNumber | Text(15) |  |
| _OptOutStatusID | Text | Values: 0 (NotOptedOut), 1 (OptedOut), 10 (DeletingNotOptedOut), 11 (DeletingOptedOut) |
| _OptOutMethodID | Text | Values: 4 (Import), 6 (Application), 14 (MobileOriginated), 15 (Suppression), NULL (Subscriber texted an Opt-Out Keyword) |
| _OptOutDate | Date |  |
| _OptInStatusID | Text | Values: 0 (NotOptedIn), 1 (OptInPending), 2 (OptedIn), 10 (DeletingNotOptedIn), 11 (DeletingOptInPending), 12 (DeletingOptedIn) |
| _OptInMethodID | Text | Values: 0 (Unspecified), 1 (WebCollect), 2 (API), 3 (FTAF), 4 (Import), 5 (MoveCopy), 6 (Application), 7 (SalesForce), 8 (Segmentation), 9 (GenericExtension), 10 (CustomObject), 11 (RMM), 12 (Mobile Opt-In), 13 (DeviceRegistration) |
| _OptInDate | Date |  |
| _Source | Text | Values: 2 (API), 4 (Import), 6 (Application), 10 (CustomObject), 12 (MobileOptIn) |
| _CreatedDate | Date |  |
| _CreatedBy | Text |  |
| _ModifiedDate | Date |  |
| _ModifiedBy | Text |  |

## _SubscriberSMS

Legacy view of a subscriber's transactional and marketing SMS opt-in/opt-out state.

- Joins on: SubscriberID / SubscriberKey
- Alias SQL Studio uses in joins: `ssms`
- Notes: Legacy and not recommended for new development; prefer _SMSSubscriptionLog and _SMSMessageTracking.

| Field | Type | Notes |
|---|---|---|
| SubscriberID | Number |  |
| SubscriberKey | Text(254) |  |
| MobileNumber | Phone |  |
| TransactionalOptIn | Boolean |  |
| TransactionalOptInDate | Date |  |
| TransactionalOptOutDate | Date |  |
| MarketingOptIn | Boolean |  |
| MarketingOptInDate | Date |  |
| MarketingOptOutDate | Date |  |
| SMSCarrierName | Text |  |

## _SMSSubscriptionLog

Current, supported log of SMS opt-in/opt-out events per keyword subscription; the replacement for _MobileSubscription.

- Joins on: SubscriberKey, SubscriptionDefinitionID
- Alias SQL Studio uses in joins: `ssl`

| Field | Type | Notes |
|---|---|---|
| LogDate | Date |  |
| SubscriberKey | Text(254) |  |
| MobileSubscriptionID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| SubscriptionDefinitionID | Text |  |
| MobileNumber | Phone |  |
| OptOutStatusID | Number | Values: 0 (NotOptedOut), 1 (OptedOut), 10 (DeletingNotOptedOut), 11 (DeletingOptedOut) |
| OptOutMethodID | Number | Values: 4 (Import), 6 (Application), 14 (MobileOriginated), 15 (Suppression), NULL (Subscriber texted an Opt-Out Keyword) |
| OptOutDate | Date |  |
| OptInStatusID | Number | Values: 0 (NotOptedIn), 1 (OptInPending), 2 (OptedIn), 10 (DeletingNotOptedIn), 11 (DeletingOptInPending), 12 (DeletingOptedIn) |
| OptInMethodID | Number | Values: 0 (Unspecified), 1 (WebCollect), 2 (API), 3 (FTAF), 4 (Import), 5 (MoveCopy), 6 (Application), 7 (SalesForce), 8 (Segmentation), 9 (GenericExtension), 10 (CustomObject), 11 (RMM), 12 (Mobile Opt-In), 13 (DeviceRegistration) |
| OptInDate | Date |  |
| Source | Number | Values: 2 (API), 4 (Import), 6 (Application), 10 (CustomObject), 12 (MobileOptIn) |
| CreatedDate | Date |  |
| ModifiedDate | Date |  |

## _SMSMessageTracking

One row per SMS message sent or received through MobileConnect, with delivery status and journey linkage.

- Joins on: SubscriberID / SubscriberKey, Mobile
- Alias SQL Studio uses in joins: `sms`
- Notes: Dates are Central Standard Time, no DST. JBDefinitionID/JBActivityID link to _Journey.VersionID and _JourneyActivity.ActivityID for SMS steps inside a Journey.

| Field | Type | Notes |
|---|---|---|
| MobileMessageTrackingID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| EID | Number |  |
| MID | Number |  |
| Mobile | Phone(15) |  |
| MessageID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| MessageTypeID | Number |  |
| KeywordID | Text |  |
| CodeID | Text |  |
| ConversationID | Text |  |
| CampaignID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| Sent | Boolean |  |
| Delivered | Boolean |  |
| Undelivered | Boolean |  |
| Outbound | Boolean |  |
| Inbound | Boolean |  |
| CreateDateTime | Date |  |
| ModifiedDateTime | Date |  |
| ActionDateTime | Date |  |
| MessageText | Text(160) |  |
| IsTest | Boolean |  |
| MobileMessageRecurrenceID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| ResponseToMobileMessageTrackingID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| IsValid | Boolean |  |
| InvalidationCode | Number |  |
| SMSJobID | Text |  |
| SMSBatchID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| SendDateTime | Date |  |
| DeliveredDateTime | Date |  |
| SendID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| SendSplitID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| SendSegmentID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| SendJobID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| SendGroupID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| SendPersonID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| SubscriberID | Number | Values may not fit an MCE Number field, so SQL Studio keeps this column as Text in a run |
| SubscriberKey | Text(254) |  |
| SMSStandardStatusCodeId | Number |  |
| Description | Text |  |
| Name | Text |  |
| ShortCode | Text |  |
| SharedKeyword | Text |  |
| Ordinal | Number |  |
| FromName | Text(11) |  |
| ConversationStateID | Text |  |
| JBDefinitionID | Text |  |
| JBActivityID | Text |  |

## _UndeliverableSMS

Mobile numbers currently flagged as undeliverable due to repeated bounces.

- Joins on: MobileNumber
- Alias SQL Studio uses in joins: `usms`

| Field | Type | Notes |
|---|---|---|
| MobileNumber | Phone(15) |  |
| Undeliverable | Boolean |  |
| BounceCount | Number |  |
| FirstBounceDate | Date |  |
| HoldDate | Date |  |

## _Coupon

Coupons created for use with live content coupon blocks in Content Builder.

- Joins on: ExternalKey
- Alias SQL Studio uses in joins: `cpn`
- Notes: Not in Salesforce's current Data Views documentation and may have been retired. The field list comes from older, unofficial sources, so treat every field as unverified.

| Field | Type | Notes |
|---|---|---|
| Name | Text(128) | Not confirmed on an org |
| ExternalKey | Text(36) | Not confirmed on an org |
| Description | Text | Not confirmed on an org |
| BeginDate | Date | Not confirmed on an org |
| ExpirationDate | Date | Not confirmed on an org |

## _FTAF

Forward-to-a-Friend events: who forwarded a tracked email using the FTAF block.

- Joins on: JobID, SubscriberID / SubscriberKey
- Alias SQL Studio uses in joins: `ftaf`
- Notes: Field list confirmed against Salesforce's official Data Views reference instead of a community cross-reference.

| Field | Type | Notes |
|---|---|---|
| AccountID | Number |  |
| OYBAccountID | Number |  |
| JobID | Number |  |
| ListID | Number |  |
| BatchID | Number |  |
| SubscriberID | Number |  |
| SubscriberKey | Text(254) |  |
| TransactionTime | Date |  |
| Domain | Text(128) |  |
| IsUnique | Boolean |  |
| TriggererSendDefinitionObjectID | Text |  |
| TriggeredSendCustomerKey | Text(36) |  |

## _SurveyResponse

One row per answer submitted to an email survey question.

- Joins on: JobID, SubscriberID / SubscriberKey, SurveyID, QuestionID
- Alias SQL Studio uses in joins: `sr`
- Notes: Not in Salesforce's current Data Views documentation and may have been retired. The field list comes from older, unofficial sources, so treat every field as unverified.

| Field | Type | Notes |
|---|---|---|
| AccountID | Number | Not confirmed on an org |
| OYBAccountID | Number | Not confirmed on an org |
| JobID | Number | Not confirmed on an org |
| ListID | Number | Not confirmed on an org |
| BatchID | Number | Not confirmed on an org |
| SubscriberID | Number | Not confirmed on an org |
| SubscriberKey | Text(254) | Not confirmed on an org |
| EventDate | Date | Not confirmed on an org |
| IsUnique | Boolean | Not confirmed on an org |
| Domain | Text(128) | Not confirmed on an org |
| SurveyID | Number | Not confirmed on an org |
| SurveyName | Text(100) | Not confirmed on an org |
| QuestionID | Number | Not confirmed on an org |
| QuestionName | Text(50) | Not confirmed on an org |
| Question | Text(4000) | Not confirmed on an org |
| AnswerID | Number | Not confirmed on an org |
| AnswerName | Text(4000) | Not confirmed on an org |
| Answer | Text(4000) | Not confirmed on an org |
| AnswerData | Text | Not confirmed on an org |

## _SocialNetworkTracking

Tracking events for content shared from an email send via the Social Forward action, at the subscriber level.

- Joins on: SubscriberID / SubscriberKey
- Alias SQL Studio uses in joins: `snt`
- Notes: Dates are stored in Central Standard Time and do not observe Daylight Saving Time. Field list confirmed against Salesforce's official Data Views reference instead of a community cross-reference.

| Field | Type | Notes |
|---|---|---|
| SubscriberID | Number |  |
| SubscriberKey | Text(254) |  |
| ListID | Number |  |
| BatchID | Number |  |
| SocialSharingSiteID | Number |  |
| SiteName | Text |  |
| CountryCode | Text |  |
| PublishedSocialContentID | Text |  |
| RegionTitle | Text |  |
| RegionDescription | Text |  |
| RegionHTML | Text |  |
| ContentRegionID | Text |  |
| OYBMemberID | Number |  |
| TransactionTime | Date |  |
| IsUnique | Boolean |  |
| Domain | Text |  |
| PublishedSocialContentStatusID | Text |  |
| ShortCode | Text |  |
| PublishTime | Date |  |

## _SocialNetworkImpressions

Impression counts on content shared from an email send via the Social Forward action, aggregated by region and site rather than by subscriber.

- Joins on: JobID
- Alias SQL Studio uses in joins: `sni`
- Notes: Field list confirmed against Salesforce's official Data Views reference.

| Field | Type | Notes |
|---|---|---|
| JobID | Number |  |
| ListID | Number |  |
| RegionTitle | Text |  |
| RegionDescription | Text |  |
| RegionHTML | Text |  |
| ContentRegionID | Number |  |
| SocialSharingSiteID | Number |  |
| SiteName | Text |  |
| CountryCode | Text |  |
| ReferringURL | Text |  |
| IPAddress | Text(50) |  |
| TransactionTime | Date |  |
| PublishedSocialContentStatusID | Text |  |
| ShortCode | Text |  |
| PublishTime | Date |  |

## _PushAddress

MobilePush device registrations: one row per device/app pairing (APID) known for a contact.

- Joins on: _ContactID, _DeviceID, _APID
- Alias SQL Studio uses in joins: `pa`
- Notes: Undocumented by Salesforce. Fields are sourced from the author's own article. _ContactID is Text here and Number in _MobileAddress. Filter by _APID when the Business Unit has more than one app. Use _DeviceID, not _SystemToken, as the device identifier because the token rotates.

| Field | Type | Notes |
|---|---|---|
| _ContactID | Text |  |
| _DeviceID | Text(200) |  |
| _APID | Text(38) |  |
| _Status | Text | Values: 1 (Active (default)), 2 (Inactive) |
| _Source | Text |  |
| _SourceObjectId | Text(200) |  |
| _Platform | Text(100) |  |
| _PlatformVersion | Text(100) |  |
| _Alias | Text(100) |  |
| _OptOutStatusID | Text | Values: 0 (Not opted out), 1 (Opted out) |
| _OptOutMethodID | Text | Values: 0 (Unspecified), 1 (WebCollect), 2 (API), 3 (FTAF), 4 (Import), 5 (MoveCopy), 6 (Application), 7 (SalesForce), 8 (Segmentation), 9 (GenericExtension), 10 (CustomObject), 11 (RMM), 13 (ServiceFeedback), 14 (MobileOriginated), 15 (Contacts Suppression), 16 (User Disabled Push), 17 (Missing or Invalid Device Token), 18 (GlobalStop) |
| _OptOutDate | Date |  |
| _OptInStatusID | Text | Values: 0 (Not opted in (default)), 2 (Opted in) |
| _OptInMethodID | Text | Values: 0 (Unspecified), 1 (WebCollect), 2 (API), 3 (FTAF), 4 (Import), 5 (MoveCopy), 6 (Application), 7 (SalesForce), 8 (Segmentation), 9 (GenericExtension), 10 (CustomObject), 11 (RMM), 12 (Mobile Opt-In), 13 (DeviceRegistration) |
| _OptInDate | Date |  |
| _Channel | Text(20) |  |
| _CreatedDate | Date |  |
| _CreatedBy | Text |  |
| _ModifiedDate | Date |  |
| _ModifiedBy | Text |  |
| _City | Text(200) |  |
| _State | Text(200) |  |
| _ZipCode | Text(20) |  |
| _FirstName | Text(100) |  |
| _LastName | Text(100) |  |
| _UTCOffset | Decimal(4,2) |  |
| _IsHonorDST | Boolean |  |
| _SystemToken | Text(4000) |  |
| _ProviderToken | Text(200) |  |
| _Badge | Number |  |
| _LocationEnabled | Boolean |  |
| _TimeZone | Text(50) |  |
| _Device | Text(100) |  |
| _HardwareId | Text(100) |  |
| _DeviceType | Text(20) |  |

## _PushTag

Tags assigned to MobilePush devices, used to target push sends without a full contact record.

- Joins on: _DeviceID, _APID
- Alias SQL Studio uses in joins: `pt`
- Notes: Undocumented by Salesforce. Fields are sourced from the author's own article. Join to _PushAddress on both _DeviceID and _APID.

| Field | Type | Notes |
|---|---|---|
| _DeviceID | Text(200) |  |
| _APID | Text(38) |  |
| _Value | Text(128) |  |
| _CreatedDate | Date |  |
| _CreatedBy | Text |  |
| _ModifiedDate | Date |  |
| _ModifiedBy | Text |  |

## Joins between views

The joins the data lists. A condition after "also" belongs to the second view and is worth adding when it is on the optional side of a join.

`IsUnique = 1` keeps only the first event of a subscriber for a send, such as the first open or the first click. Leave it out when you want the date of the last event, or a count of all events.

| From | To | On | Also | Note |
|---|---|---|---|---|
| _Sent | _Open | JobID, ListID, BatchID, SubscriberID | IsUnique = 1 (first event only) | JobID, ListID, BatchID and SubscriberID identify one send to one subscriber. IsUnique = 1 keeps the first open, as in the email-sends snippet. |
| _Sent | _Click | JobID, ListID, BatchID, SubscriberID | IsUnique = 1 (first event only) | JobID, ListID, BatchID and SubscriberID identify one send to one subscriber. IsUnique = 1 keeps the first click, as in the email-sends snippet. |
| _Sent | _Bounce | JobID, ListID, BatchID, SubscriberID | IsUnique = 1 (first event only) | JobID, ListID, BatchID and SubscriberID identify one send to one subscriber. IsUnique = 1 keeps the first bounce, as in the email-sends snippet. |
| _Sent | _Unsubscribe | JobID, ListID, BatchID, SubscriberID | IsUnique = 1 (first event only) | JobID, ListID, BatchID and SubscriberID identify one send to one subscriber. IsUnique = 1 keeps the first unsubscribe, as in the email-sends snippet. |
| _Sent | _Complaint | JobID, ListID, BatchID, SubscriberID | IsUnique = 1 (first event only) | JobID, ListID, BatchID and SubscriberID identify one send to one subscriber. IsUnique = 1 keeps the first complaint. |
| _Open | _Click | JobID, ListID, BatchID, SubscriberID |  | JobID, ListID, BatchID and SubscriberID match the events of one send to one subscriber. |
| _Open | _Bounce | JobID, ListID, BatchID, SubscriberID |  | JobID, ListID, BatchID and SubscriberID match the events of one send to one subscriber. |
| _Open | _Complaint | JobID, ListID, BatchID, SubscriberID |  | JobID, ListID, BatchID and SubscriberID match the events of one send to one subscriber. |
| _Click | _Bounce | JobID, ListID, BatchID, SubscriberID |  | JobID, ListID, BatchID and SubscriberID match the events of one send to one subscriber. |
| _Click | _Complaint | JobID, ListID, BatchID, SubscriberID |  | JobID, ListID, BatchID and SubscriberID match the events of one send to one subscriber. |
| _Open | _Unsubscribe | JobID, ListID, BatchID, SubscriberID |  | JobID, ListID, BatchID and SubscriberID match the events of one send to one subscriber. |
| _Click | _Unsubscribe | JobID, ListID, BatchID, SubscriberID |  | JobID, ListID, BatchID and SubscriberID match the events of one send to one subscriber. |
| _Bounce | _Unsubscribe | JobID, ListID, BatchID, SubscriberID |  | JobID, ListID, BatchID and SubscriberID match the events of one send to one subscriber. |
| _Bounce | _Complaint | JobID, ListID, BatchID, SubscriberID |  | JobID, ListID, BatchID and SubscriberID match the events of one send to one subscriber. |
| _Complaint | _Unsubscribe | JobID, ListID, BatchID, SubscriberID |  | JobID, ListID, BatchID and SubscriberID match the events of one send to one subscriber. |
| _Sent | _Job | JobID |  | JobID adds the email name, subject and delivery time of the send. |
| _Open | _Job | JobID |  | JobID adds the email name, subject and delivery time of the send. |
| _Click | _Job | JobID |  | JobID adds the email name, subject and delivery time of the send. |
| _Bounce | _Job | JobID |  | JobID adds the email name, subject and delivery time of the send. |
| _Unsubscribe | _Job | JobID |  | JobID adds the email name, subject and delivery time of the send. |
| _Complaint | _Job | JobID |  | JobID adds the email name, subject and delivery time of the send. |
| _Sent | _JourneyActivity | TriggererSendDefinitionObjectID = JourneyActivityObjectID |  | The triggered send definition ties a send to its Journey activity, and _Journey then gives the Journey and its version. |
| _Open | _JourneyActivity | TriggererSendDefinitionObjectID = JourneyActivityObjectID |  | The triggered send definition ties an open to its Journey activity, and _Journey then gives the Journey and its version. |
| _Click | _JourneyActivity | TriggererSendDefinitionObjectID = JourneyActivityObjectID |  | The triggered send definition ties a click to its Journey activity, and _Journey then gives the Journey and its version. |
| _Bounce | _JourneyActivity | TriggererSendDefinitionObjectID = JourneyActivityObjectID |  | The triggered send definition ties a bounce to its Journey activity, and _Journey then gives the Journey and its version. |
| _Job | _JourneyActivity | TriggererSendDefinitionObjectID = JourneyActivityObjectID |  | The triggered send definition ties a send job to its Journey activity, and _Journey then gives the Journey and its version. |
| _JourneyActivity | _Journey | VersionID |  | Join on VersionID, not JourneyID. The first version reuses the Journey ID, so JourneyID repeats every version. |
| _Journey | _SMSMessageTracking | VersionID = JBDefinitionID |  | JBDefinitionID holds the Journey version, and is empty for SMS activities created before October 2020. |
| _JourneyActivity | _SMSMessageTracking | ActivityID = JBActivityID |  | JBActivityID holds the Journey activity, and is empty for SMS activities created before October 2020. |
| _Sent | _Subscribers | SubscriberID |  | SubscriberID adds the email address and status. In a child Business Unit, Ent._Subscribers holds the parent-level subscribers. |
| _Open | _Subscribers | SubscriberID |  | SubscriberID adds the email address and status. In a child Business Unit, Ent._Subscribers holds the parent-level subscribers. |
| _Click | _Subscribers | SubscriberID |  | SubscriberID adds the email address and status. In a child Business Unit, Ent._Subscribers holds the parent-level subscribers. |
| _Bounce | _Subscribers | SubscriberID |  | SubscriberID adds the email address and status. In a child Business Unit, Ent._Subscribers holds the parent-level subscribers. |
| _Unsubscribe | _Subscribers | SubscriberID |  | SubscriberID adds the email address and status. In a child Business Unit, Ent._Subscribers holds the parent-level subscribers. |
| _Complaint | _Subscribers | SubscriberID |  | SubscriberID adds the email address and status. In a child Business Unit, Ent._Subscribers holds the parent-level subscribers. |
| _Subscribers | _EnterpriseAttribute | SubscriberID = _SubscriberID |  | _EnterpriseAttribute is the one view whose subscriber column starts with an underscore. |
| _AutomationInstance | _AutomationActivityInstance | AutomationInstanceID |  | AutomationInstanceID adds the runs of each activity to the run of the Automation. |
| _AutomationActivityInstance | _Job | JobID |  | JobID ties an email send activity to its send job. |
| _PushAddress | _PushTag | _DeviceID, _APID |  | Tags belong to devices. Matching _APID as well keeps a tag with the device of its own app. |
