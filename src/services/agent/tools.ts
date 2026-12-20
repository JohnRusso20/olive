/**
 * Tool definitions for Olive's agent. Shared by the server (sent to the model)
 * and the client (which executes them against the local-first store).
 */
const nutrientProps = {
  calories: { type: "number", description: "kcal per ONE serving" },
  protein: { type: "number", description: "grams per serving" },
  carbs: { type: "number", description: "grams per serving" },
  fat: { type: "number", description: "grams per serving" },
  fiber: { type: "number", description: "grams per serving" },
  sugar: { type: "number", description: "grams per serving" },
  sat_fat: { type: "number", description: "grams per serving" },
  sodium: { type: "number", description: "milligrams per serving" },
} as const;

const meal = { type: "string", enum: ["breakfast", "lunch", "dinner", "snack"], description: "snack also covers dessert" } as const;

export const AGENT_TOOLS = [
  {
    name: "search_foods",
    description:
      "Search nutrition data: the user's own food history first, then a curated database and public databases (USDA, Open Food Facts). Returns candidates with ids and per-serving nutrition. Use before logging anything you are not sure about.",
    input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
  },
  {
    name: "search_history",
    description:
      "Look through what the user has eaten before. Returns matching past entries with dates and meals, plus their usual meals. Use for 'my usual', 'what I had Tuesday', 'the salad from last week'.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Optional food name filter" },
        days_back: { type: "number", description: "How many days to look back (default 14)" },
      },
    },
  },
  {
    name: "get_day",
    description: "Get all entries and totals for a date (YYYY-MM-DD). Entries include ids for editing.",
    input_schema: { type: "object", properties: { date: { type: "string" } }, required: ["date"] },
  },
  {
    name: "log_foods",
    description:
      "Log one or more foods to a meal. Prefer passing candidate_id from search_foods / search_history. If nothing fits, give your best estimate with name, serving_label and nutrients. Nutrients are PER SERVING; quantity is the number of servings.",
    input_schema: {
      type: "object",
      properties: {
        date: { type: "string", description: "YYYY-MM-DD; defaults to the day being viewed" },
        meal,
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              candidate_id: { type: "string" },
              name: { type: "string" },
              brand: { type: "string" },
              serving_label: { type: "string", description: "e.g. '1 cup', '16 oz latte'" },
              grams: { type: "number" },
              quantity: { type: "number", description: "servings, default 1" },
              ...nutrientProps,
            },
          },
        },
      },
      required: ["meal", "items"],
    },
  },
  {
    name: "update_entry",
    description: "Change an existing entry: quantity, meal, name, or nutrients (per serving).",
    input_schema: {
      type: "object",
      properties: {
        entry_id: { type: "string" },
        quantity: { type: "number" },
        meal,
        name: { type: "string" },
        ...nutrientProps,
      },
      required: ["entry_id"],
    },
  },
  {
    name: "remove_entries",
    description: "Remove entries by id.",
    input_schema: {
      type: "object",
      properties: { entry_ids: { type: "array", items: { type: "string" } } },
      required: ["entry_ids"],
    },
  },
  {
    name: "copy_meal",
    description: "Copy every item of a meal from one day into a meal on the viewed day (e.g. 'same breakfast as yesterday').",
    input_schema: {
      type: "object",
      properties: { from_date: { type: "string" }, from_meal: meal, to_meal: meal },
      required: ["from_date", "from_meal"],
    },
  },
  {
    name: "set_goals",
    description: "Update daily goals. Only when the user explicitly asks.",
    input_schema: {
      type: "object",
      properties: {
        calories: { type: "number" }, protein: { type: "number" }, carbs: { type: "number" }, fat: { type: "number" }, fiber: { type: "number" },
      },
    },
  },
] as const;

export type AgentToolName = (typeof AGENT_TOOLS)[number]["name"];

export const VISION_TOOL = {
  name: "report_foods",
  description: "Report every distinct food or drink visible in the photo with estimated portion and nutrition.",
  input_schema: {
    type: "object",
    properties: {
      title: { type: "string", description: "Short friendly name for the whole plate, e.g. 'Salmon poke bowl'" },
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string", description: "Simple, specific food name in Title case, e.g. 'Grilled salmon'" },
            serving_label: { type: "string", description: "Estimated visible portion, e.g. '5 oz', '1 cup'" },
            grams: { type: "number" },
            category: {
              type: "string",
              enum: ["fruit", "vegetable", "grain", "bakery", "protein", "seafood", "dairy", "egg", "legume", "nuts", "drink", "coffee", "sweet", "snack", "dish", "salad", "soup", "sauce"],
            },
            confidence: { type: "number", description: "0..1" },
            ...nutrientProps,
          },
          required: ["name", "serving_label", "calories", "protein", "carbs", "fat", "fiber"],
        },
      },
    },
    required: ["title", "items"],
  },
} as const;
