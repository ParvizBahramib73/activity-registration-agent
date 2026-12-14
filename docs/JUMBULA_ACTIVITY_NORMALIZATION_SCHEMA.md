# JumbulaActivity normalization schema

Status: implemented on `feat/jumbula-readonly-foundation`; live API contract not exercised.

## Contract
One normalized record represents one Activity under one trusted server-provisioned tenant. Activities and Sessions are joined only by exact `activityId` within that tenant. A missing/invalid activity ID is quarantined and can never become a recommendation or registration URL.

Every mapped field has provenance:
- `observed`: value present with valid type.
- `explicitNull`: JSON property present as null.
- `missing`: property omitted.
- `derived`: computed from named source fields or trusted server configuration.
- `invalid`: value has an unsupported type or conflicts with trusted tenant data.
- `notApplicable`: source restriction type makes the normalized field inapplicable.
- `unknown`: source does not establish the field.

Zero, false, empty array, null and omitted fields remain distinct. No missing boolean is converted to false. Source endpoint, JSON pointer and retrieval timestamp are retained. The mapper accepts no user-provided tenant identity or arbitrary URL.

## Normalized model

| Field | Type | Source / rule |
|---|---|---|
| activityId | string, required | Activities `data.result[].activityId`; opaque identifier, invalid/missing ID quarantines the row. |
| activityType | string or null | Activities `activityType`; exact case preserved. Only source-supported `Class` is eligible for FamilyHub URL generation in this pilot. |
| tenantKey | string | Trusted server-side tenant resolver, never model output. |
| businessDomain | string or null | Activities `business.domain`; must match the provisioned tenant business domain. Missing/conflicting domain blocks FamilyHub URL. Never substitute the row's separate `domain` slug. |
| name | string or null | Activities `name`. |
| description | sanitized string or null | Activities `description`; script/style blocks and HTML tags stripped; capped at 3,000 characters. |
| category | array or null | Activities `category[].category/subCategory`; absent/null differs from observed empty array. |
| minAge / maxAge | integer or null | Activities `restriction.minimumAge/maximumAge` only when `ageType === "age"`. Grade restrictions remain in rawRestriction metadata; no grade-to-age conversion. |
| price | object or null | Activities `priceRange.minimum/maximum` as decimal strings; no currency or billing-unit inference. |
| currency | string or null | Activities `business.currency`; no default. |
| schedules | array or null | Activities `day[]` weekday/time summaries; no fabricated session IDs. |
| sessions | array, null or missing-provenance null | Sessions `activitySession[]` joined by activityId. Wire `session[].scheduleId` is normalized as `sessionId`, because ActivityGate assigns the session record ID to it. |
| sessionDateRange | object or null | Activities summary date range, normalized to UTC ISO where parseable. |
| timezone | string or null | Activities `business.timeZone`; raw source label retained, no guessed conversion. |
| location | safe display object or null | Activities `location`; selected venue fields only. Online meeting URL is deliberately omitted from model context. |
| availability | object | `remainingSeats` is always null because no endpoint provides it. `spotLeft` maps only to `reportedScheduleCapacityMaximum`. Zero remains zero and never means full. |
| registrationStatus | object or null | Activities `registration` plus isExpired/isFrozen. Raw unknown enum strings preserved. |
| recommendationState | eligible / waitlist / unavailable / unknown | Conservative derived status. Eligible requires `eligible=Regular`, `isExpired=false`, `isFrozen=false`. WaitList is separate. Missing or unknown flags remain unknown. |
| familyHubUrl | string or null | Derived only for supported Class type, valid activity ID, and activity business.domain matching trusted tenant businessDomain; built using the fixed environment host and existing FamilyHub builder. |
| sourceMetadata | object | Retrieval timestamp, source endpoints, raw restriction fields and sanitized diagnostics. |
| fieldProvenance | object | Per-field source endpoint, JSON pointer, retrieval timestamp and state. |

## Important source semantics
- `spotLeft` is the maximum configured schedule capacity in the summary projection, not remaining seats.
- `scheduleId` in the Sessions response is the Session record ID, not a stable parent Schedule ID.
- Registration expiration and exclusion from the published catalog are different conditions.
- Summary ActivityType is `Class` in the inspected projection. Unknown values are preserved but cannot produce a link.
- Price is a tuition range across projected class schedules. Fees, taxes, billing unit, checkout total and current capacity are not established.
- Age bounds apply only for `ageType=age`; grade is not converted.
- Session rows may be missing independently of the summary; missing response is not treated as an observed empty array.
- FamilyHub owns final eligibility, capacity, checkout and payment. A catalog recommendation never guarantees registration.

## Endpoint envelopes
- Activities: requires object `data` and array `data.result`.
- Sessions: when supplied, requires object `data` and array `data.activitySession`.
- Configuration and Filters: parsed separately from per-activity records.
- `success=false`, missing data or invalid collection shape throws `JumbulaContractError`; an error is never silently converted into an empty catalog.

## Runtime integration
The private QA handler fetches one guarded snapshot: GetWebConnectFilter first (active-widget preflight), then Configuration, Activities and Sessions. The snapshot is normalized before returning to the private console. It remains disabled by default; all tests use mocked fetch. The preflight is not atomic and does not replace the ActivityGate active-status fix required for customer rollout.
