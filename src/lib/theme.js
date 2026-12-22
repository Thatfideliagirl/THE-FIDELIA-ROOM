// Shared look of the payment, waitlist and coupon pages: flat colour, no gradients.
// Everything follows the brand colour she picks in Branding (var(--accent)).
export const GOLD = "var(--accent)";
export const GOLD_ON_DARK = "#D9D0F5";
export const HERO = "var(--accent)";
export const BACKDROP = "var(--page)";
export const CARD_SHADOW = { boxShadow: "0 14px 34px -26px rgba(35,28,64,.35)", border: "1px solid var(--line)" };
// The first version of the site used this plum. It is shown as today's violet, without
// changing what is saved in Branding; any other colour she picks is used exactly.
export const brandAccent = (saved) => (!saved || /^#6E4C6B$/i.test(saved) ? "#54408F" : saved);
