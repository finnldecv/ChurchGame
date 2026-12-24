import type { Recipe } from "../types";
import { AREA_RECIPES } from "./areas";
import { DECOR_RECIPES } from "./decor";
import { FURNITURE_RECIPES } from "./furniture";

export const RECIPES: Recipe[] = [...FURNITURE_RECIPES, ...DECOR_RECIPES, ...AREA_RECIPES];
