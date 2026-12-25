import type { Recipe } from "../types";
import { AREA_RECIPES } from "./areas";
import { CHURCH_RECIPES } from "./church";
import { DECOR_RECIPES } from "./decor";
import { FURNITURE_RECIPES } from "./furniture";

export const RECIPES: Recipe[] = [
  ...FURNITURE_RECIPES,
  ...DECOR_RECIPES,
  ...AREA_RECIPES,
  ...CHURCH_RECIPES,
];
