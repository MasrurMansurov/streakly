import { describe, expect, it } from "vitest"

import { BRAND_NAME as PUSH_BRAND } from "../../supabase/functions/send-reminders/lab"
import { BRAND_NAME, BRAND_SLUG } from "./brand"

describe("brand", () => {
  it("the reminders function names the product the same way as the app", () => {
    expect(PUSH_BRAND).toBe(BRAND_NAME)
  })
  it("the slug is the lowercase name", () => {
    expect(BRAND_SLUG).toBe(BRAND_NAME.toLowerCase())
  })
})
