// Picks an icon for a menu category, so menu cards look right without photos
// (menu_items has no image column). Matching is by keyword, so "Burgers",
// "Beef Burger" and "burger" all get the burger icon.
import { CupSoda, Drumstick, Hamburger, IceCreamCone, Pizza, Salad, Sandwich, Soup, UtensilsCrossed } from "lucide-react";

const RULES = [
  [/burger/i, Hamburger],
  [/pizza/i, Pizza],
  [/drink|beverage|juice|shake|soda|margarita|tea|coffee/i, CupSoda],
  [/roll|wrap|sandwich|shawarma/i, Sandwich],
  [/dessert|sweet|ice ?cream/i, IceCreamCone],
  [/bbq|grill|chicken|wing|tikka|kabab|kebab/i, Drumstick],
  [/side|fries|salad|starter/i, Salad],
  [/main|karahi|biryani|rice|curry|soup|bowl/i, Soup],
];

export function categoryIcon(category = "") {
  const hit = RULES.find(([re]) => re.test(category));
  return hit ? hit[1] : UtensilsCrossed;
}
