// Phase 18 — locked backend validation list for customer return/exchange
// reasons and sub-reasons. Single source of truth, imported by both the
// Refund model (light defense-in-depth validation) and the customer
// return controller (primary validation with user-facing error
// messages). Do not add/remove values here without an explicit business
// rule change — these six reasons and their sub-reasons are fixed per
// the Phase 18 spec.
const RETURN_REASONS = {
  product_not_needed: [
    "found_lower_price",
    "did_not_like_product",
    "delivery_was_late",
    "ordered_by_mistake",
    "changed_mind",
  ],
  quality_issue: ["poor_quality_or_performance"],
  size_fit_issue: ["ordered_by_mistake", "changed_mind"],
  damaged_used_product: ["dirty_old_used", "broken_or_torn", "packaging_and_product_damaged"],
  item_missing: ["product_not_received", "incomplete_product_received"],
  different_product_delivered: ["different_size", "different_colour", "completely_different_product"],
};

const REASON_KEYS = Object.keys(RETURN_REASONS);

// True only when reason is one of the six locked keys AND subReason is
// one of that reason's own locked sub-reasons — a mismatched pair
// (valid reason, but a subReason belonging to a different reason) is
// rejected just like an outright invalid value.
const isValidReasonSubReasonPair = (reason, subReason) => {
  if (!REASON_KEYS.includes(reason)) return false;
  return RETURN_REASONS[reason].includes(subReason);
};

module.exports = { RETURN_REASONS, REASON_KEYS, isValidReasonSubReasonPair };
