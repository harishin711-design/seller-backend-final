// ------------------------------------------------------------------
// Travel Stages 3-10 — shared helpers for the read-only catalogue APIs.
//
// Used only by the Stage 3-10 travel modules (hotels, packages, buses,
// trains, cars, activities, visa, insurance). Travel Stage 1 and
// Stage 2 files do not use this file and are not changed by it.
// Nothing here touches MongoDB.
// ------------------------------------------------------------------
const mongoose = require("mongoose");
const slugify = require("../../shared/utils/slugify");

// Every catalogue response says where its data comes from: fictitious
// internal data, never a live provider.
const DATA_SOURCE = "internal-catalog";
const CURRENCY = "INR";
const TIME_ZONE = "Asia/Kolkata";

const WHOLE_NUMBER_PATTERN = /^\d+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PLACE_INPUT_PATTERN = /^[A-Za-z][A-Za-z .-]{0,59}$/;

const badRequest = (res, message) => res.status(400).json({ success: false, message });
const notFound = (res, message) => res.status(404).json({ success: false, message });
const serverError = (res, message, error) =>
  res.status(500).json({ success: false, message, error: error.message });

// Rejects unsupported, repeated or nested query parameters.
// Returns an error message, or null when the query is acceptable.
const checkQueryShape = (query, allowed) => {
  const unsupported = Object.keys(query || {}).filter((name) => !allowed.includes(name));
  if (unsupported.length > 0) {
    return `Unsupported query parameter(s): ${unsupported.join(", ")}. Supported parameters are: ${allowed.join(", ")}`;
  }
  for (const name of allowed) {
    if (query[name] !== undefined && typeof query[name] !== "string") {
      return `${name} must be provided only once as a single value`;
    }
  }
  return null;
};

const missingParams = (query, names) =>
  names.filter((name) => query[name] === undefined || query[name] === "");

// Optional whole number in [min, max]. Returns { value } or { error }.
const parseWholeNumber = (raw, fallback, min, max, message) => {
  if (raw === undefined) return { value: fallback };
  const value = WHOLE_NUMBER_PATTERN.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(value) || value < min || (max !== null && value > max)) {
    return { error: message };
  }
  return { value };
};

// Optional value from a fixed list. Returns { value } or { error }.
const parseEnum = (raw, allowed, fallback, name) => {
  if (raw === undefined) return { value: fallback };
  if (!allowed.includes(raw)) return { error: `${name} must be one of: ${allowed.join(", ")}` };
  return { value: raw };
};

// Optional "true" / "false". Returns { value: true | false | null } or { error }.
const parseBooleanFlag = (raw, name) => {
  if (raw === undefined) return { value: null };
  if (raw !== "true" && raw !== "false") return { error: `${name} must be either "true" or "false"` };
  return { value: raw === "true" };
};

// A city or place given as text ("Goa", "new delhi") or as a slug
// ("new-delhi"). Returns { value: slug } or { error }.
const parsePlace = (raw, name) => {
  if (!PLACE_INPUT_PATTERN.test(raw)) {
    return { error: `${name} must be a place name of letters, spaces or hyphens (at most 60 characters)` };
  }
  const value = slugify(raw);
  if (!SLUG_PATTERN.test(value)) {
    return { error: `${name} must be a place name of letters, spaces or hyphens (at most 60 characters)` };
  }
  return { value };
};

// True only for a real calendar date written as YYYY-MM-DD.
const isCalendarDate = (value) => {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const addDays = (value, days) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};

// Whole days from `from` to `to` (both YYYY-MM-DD).
const daysBetween = (from, to) => {
  const toUtc = (value) => {
    const [year, month, day] = value.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtc(to) - toUtc(from)) / 86400000);
};

// Today's calendar date in Asia/Kolkata (YYYY-MM-DD), via Node's Intl.
const todayInTimeZone = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
};

// A date that must be a real date and not before today (Asia/Kolkata).
// Returns { value } or { error }.
const parseUpcomingDate = (raw, name, today) => {
  if (!isCalendarDate(raw)) return { error: `${name} must be a real date in YYYY-MM-DD format` };
  if (raw < today) return { error: `${name} must not be in the past (today is ${today} in ${TIME_ZONE})` };
  return { value: raw };
};

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const hasValue = (value) => value !== null && value !== undefined;
const effectiveOf = (base, discount) => (hasValue(discount) ? discount : base);
const discountPercentOf = (base, discount) =>
  hasValue(discount) ? Math.round(((base - discount) / base) * 100) : 0;

// A price block with stage-specific field names, e.g.
// priceBlock(8000, 6400, ["nightlyRate", "discountRate", "effectiveRate"], "roomNight")
const priceBlock = (base, discount, [baseName, discountName, effectiveName], per) => ({
  [baseName]: base,
  [discountName]: hasValue(discount) ? discount : null,
  [effectiveName]: effectiveOf(base, discount),
  discountPercent: discountPercentOf(base, discount),
  hasDiscount: hasValue(discount),
  currency: CURRENCY,
  per,
});

// $facet stage for one page of results plus the total.
const pageFacet = (page, limit) => ({
  $facet: {
    total: [{ $count: "count" }],
    rows: [{ $skip: (page - 1) * limit }, { $limit: limit }],
  },
});

const readFacet = (result) => ({
  total: result && result.total.length > 0 ? result.total[0].count : 0,
  rows: result ? result.rows : [],
});

const paginationOf = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: total === 0 ? 0 : Math.ceil(total / limit),
});

module.exports = {
  DATA_SOURCE,
  CURRENCY,
  TIME_ZONE,
  TIME_PATTERN,
  SLUG_PATTERN,
  badRequest,
  notFound,
  serverError,
  checkQueryShape,
  missingParams,
  parseWholeNumber,
  parseEnum,
  parseBooleanFlag,
  parsePlace,
  isCalendarDate,
  addDays,
  daysBetween,
  todayInTimeZone,
  parseUpcomingDate,
  isValidId,
  hasValue,
  effectiveOf,
  discountPercentOf,
  priceBlock,
  pageFacet,
  readFacet,
  paginationOf,
};
