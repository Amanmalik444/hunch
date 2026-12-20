import type { CategoryContent } from "../content.ts";
import type { CategoryId } from "../meta.ts";
import { bollywood } from "./bollywood.ts";
import { campus } from "./campus.ts";
import { careers } from "./careers.ts";
import { cricket } from "./cricket.ts";
import { desiLife } from "./desi-life.ts";
import { heartland } from "./heartland.ts";
import { music } from "./music.ts";
import { office } from "./office.ts";
import { shaadi } from "./shaadi.ts";
import { streetFood } from "./street-food.ts";
import { tech } from "./tech.ts";
import { travel } from "./travel.ts";

export const CONTENT: Readonly<Record<CategoryId, CategoryContent>> = {
  bollywood,
  music,
  campus,
  heartland,
  street_food: streetFood,
  shaadi,
  desi_life: desiLife,
  careers,
  office,
  travel,
  cricket,
  tech,
};
