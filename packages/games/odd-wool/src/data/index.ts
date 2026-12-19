import type { CategoryContent } from "../content.ts";
import type { CategoryId } from "../meta.ts";
import { bollywood } from "./bollywood.ts";
import { cricket } from "./cricket.ts";
import { desiLife } from "./desi-life.ts";
import { office } from "./office.ts";
import { shaadi } from "./shaadi.ts";
import { streetFood } from "./street-food.ts";
import { tech } from "./tech.ts";
import { travel } from "./travel.ts";

export const CONTENT: Readonly<Record<CategoryId, CategoryContent>> = {
  bollywood,
  cricket,
  street_food: streetFood,
  desi_life: desiLife,
  travel,
  tech,
  office,
  shaadi,
};
