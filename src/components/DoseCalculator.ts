import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"

// The dosing calculator on the Ask EADÉN page: pick what you take, see the
// typical starting dose and schedule for each (standard by default, or a
// microdose), adjust a dose to match your prescription, and see the week laid
// out, with week one at half dose while you learn how your body responds.
//
// The doses are typical published starting points to confirm against the
// prescribing partner's protocols; every visitor's prescription overrides
// them, as the notes under the calculator say.

type Days = readonly [boolean, boolean, boolean, boolean, boolean, boolean, boolean]

const weekly: Days = [true, false, false, false, false, false, false]
const fiveOnTwoOff: Days = [true, true, true, true, true, false, false]
const daily: Days = [true, true, true, true, true, true, true]
const threeTimes: Days = [true, false, true, false, true, false, false]
const twice: Days = [true, false, false, true, false, false, false]

interface Peptide {
  readonly id: string
  readonly name: string
  readonly unit: string
  readonly standard: number
  readonly micro: number
  readonly how: string
  readonly schedule: string
  // `null`: as needed, so no fixed days.
  readonly days: Days | null
}

const peptides: ReadonlyArray<Peptide> = [
  {
    id: "tirzepatide",
    name: "Tirzepatide",
    unit: "mg",
    standard: 2.5,
    micro: 1,
    how: "Injection under the skin",
    schedule: "Once a week, same day each week",
    days: weekly
  },
  {
    id: "ghk-cu",
    name: "GHK-Cu Cream",
    unit: "pump",
    standard: 1,
    micro: 0.5,
    how: "Applied to clean skin, evening",
    schedule: "5 days on, 2 days off",
    days: fiveOnTwoOff
  },
  {
    id: "mots-c",
    name: "MOTS-c",
    unit: "mg",
    standard: 5,
    micro: 1,
    how: "Injection under the skin",
    schedule: "5 days on, 2 days off",
    days: fiveOnTwoOff
  },
  {
    id: "bpc-157",
    name: "BPC-157",
    unit: "mcg",
    standard: 250,
    micro: 100,
    how: "Injection under the skin",
    schedule: "Once a day",
    days: daily
  },
  {
    id: "tb-500",
    name: "TB-500",
    unit: "mg",
    standard: 2,
    micro: 0.5,
    how: "Injection under the skin",
    schedule: "Twice a week",
    days: twice
  },
  {
    id: "nad",
    name: "NAD+",
    unit: "mg",
    standard: 100,
    micro: 25,
    how: "Injection under the skin",
    schedule: "Three times a week",
    days: threeTimes
  },
  {
    id: "epitalon",
    name: "Epitalon",
    unit: "mg",
    standard: 5,
    micro: 1,
    how: "Injection under the skin, in a 10 to 20 day course",
    schedule: "Once a day during a course",
    days: daily
  },
  {
    id: "kpv",
    name: "KPV",
    unit: "mcg",
    standard: 500,
    micro: 200,
    how: "Injection under the skin",
    schedule: "Once a day",
    days: daily
  },
  {
    id: "pt-141",
    name: "PT-141",
    unit: "mg",
    standard: 1.75,
    micro: 0.5,
    how: "Injection under the skin, about 45 minutes before",
    schedule: "As needed, no more than once in 24 hours",
    days: null
  }
]

const byId = new Map(peptides.map((peptide) => [peptide.id, peptide]))
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const

const Level = Schema.Literals(["standard", "micro"])

const DoseCalculatorModel = Schema.Struct({
  // `dose`: the visitor's own amount as typed; empty means the typical dose.
  picks: Schema.Array(Schema.Struct({ id: Schema.String, dose: Schema.String })),
  level: Level,
  halfFirstWeek: Schema.Boolean
})
type DoseCalculatorModel = typeof DoseCalculatorModel.Type

export const DoseCalculatorMessage = UiSchema.TaggedEnum({
  ToggledPeptide: { id: Schema.String },
  ChangedDose: { id: Schema.String, value: Schema.String },
  ChoseLevel: { level: Level },
  ToggledHalfFirstWeek: {}
})

const typical = (peptide: Peptide, level: typeof Level.Type) =>
  level === "micro" ? peptide.micro : peptide.standard

// The dose in use: the visitor's, when it is a positive number.
const doseOf = (
  peptide: Peptide,
  typed: string,
  level: typeof Level.Type
) => {
  const own = Number(typed)
  return typed.trim() !== "" && Number.isFinite(own) && own > 0
    ? own
    : typical(peptide, level)
}

const format = (amount: number, unit: string) => {
  const rounded = Math.round(amount * 100) / 100
  return unit === "pump"
    ? `${rounded} ${rounded === 1 ? "pump" : "pumps"}`
    : `${rounded} ${unit}`
}

export const DoseCalculator = Html.component({
  name: "DoseCalculator",
  model: DoseCalculatorModel,
  message: DoseCalculatorMessage
}).make({
  init: () => ({
    picks: [{ id: "tirzepatide", dose: "" }, { id: "ghk-cu", dose: "" }],
    level: "standard",
    halfFirstWeek: true
  }),
  update: ($, message) =>
    DoseCalculatorMessage.match(message, {
      ToggledPeptide: ({ id }) =>
        $.evolve({
          picks: $.model.picks.some((pick) => pick.id === id)
            ? $.model.picks.filter((pick) => pick.id !== id)
            : [...$.model.picks, { id, dose: "" }]
        }),
      ChangedDose: ({ id, value }) =>
        $.evolve({
          picks: $.model.picks.map((pick) =>
            pick.id === id ? { id, dose: value } : pick
          )
        }),
      // Switching level returns every dose to that level's typical amount.
      ChoseLevel: ({ level }) =>
        $.evolve({
          level,
          picks: $.model.picks.map((pick) => ({ id: pick.id, dose: "" }))
        }),
      ToggledHalfFirstWeek: () =>
        $.evolve({ halfFirstWeek: !$.model.halfFirstWeek })
    }),
  view: (h, model) => {
    const picked = model.picks.flatMap((pick) => {
      const peptide = byId.get(pick.id)
      return peptide === undefined
        ? []
        : [{ peptide, typed: pick.dose, dose: doseOf(peptide, pick.dose, model.level) }]
    })
    const scheduled = picked.filter((item) => item.peptide.days !== null)
    const weeks = model.halfFirstWeek
      ? [
        { label: "Week 1", note: "Half dose", factor: 0.5 },
        { label: "Week 2 on", note: "Full dose", factor: 1 }
      ]
      : [{ label: "Every week", note: "Full dose", factor: 1 }]
    return h.section.attr("id", "dose").class("dose").attr("aria-labelledby", "dose-title")
      .children(
        h.div.class("dose-header").children(
          h.p.class("dose-eyebrow eyebrow").children("Dosing calculator"),
          h.h2.attr("id", "dose-title").class("dose-title").children(
            "Plan your week",
            h.sup.class("dose-asterisk").children("*")
          ),
          h.p.class("dose-intro").children(
            "Choose what you take to see the typical starting dose and schedule for each. Adjust any dose to match your prescription."
          )
        ),
        h.div.class("dose-controls").children(
          h.ul.class("dose-picks").attr("aria-label", "Peptides").children(
            peptides.map((peptide) => {
              const on = model.picks.some((pick) => pick.id === peptide.id)
              return h.li.key(peptide.id).children(
                h.button.attrs({
                  type: "button",
                  "aria-pressed": on ? "true" : "false"
                }).class("dose-pick", on && "is-on")
                  .on(
                    "click",
                    DoseCalculatorMessage.ToggledPeptide({ id: peptide.id })
                  )
                  .children(peptide.name)
              )
            })
          ),
          h.div.class("dose-switches").children(
            h.div.class("dose-level").attr("role", "group")
              .attr("aria-label", "Dose level").children(
                (["standard", "micro"] as const).map((level) =>
                  h.button.key(level).attrs({
                    type: "button",
                    "aria-pressed": model.level === level ? "true" : "false"
                  }).class("dose-level-option", model.level === level && "is-on")
                    .on("click", DoseCalculatorMessage.ChoseLevel({ level }))
                    .children(level === "standard" ? "Standard dose" : "Microdose")
                )
              ),
            h.button.attrs({
              type: "button",
              role: "switch",
              "aria-checked": model.halfFirstWeek ? "true" : "false"
            }).class("dose-half", model.halfFirstWeek && "is-on")
              .on("click", DoseCalculatorMessage.ToggledHalfFirstWeek())
              .children(
                h.span.class("dose-half-track").attr("aria-hidden", "true")
                  .children(h.span.class("dose-half-thumb")),
                "Start at half dose for week 1"
              )
          )
        ),
        model.halfFirstWeek &&
          h.p.class("dose-half-note").children(
            "We suggest asking your clinician about taking half of your first dose, or your first week of doses, to see how your body responds before moving to the full amount."
          ),
        picked.length === 0
          ? h.p.class("dose-empty").children(
            "Choose a peptide above to see its dose and schedule."
          )
          : h.div.class("dose-results").children(
            h.ul.class("dose-cards").children(
              picked.map(({ peptide, typed, dose }) =>
                h.li.key(peptide.id).class("dose-card").children(
                  h.h3.class("dose-card-name").children(peptide.name),
                  h.p.class("dose-card-how").children(peptide.how),
                  h.label.class("dose-card-field").children(
                    h.span.class("dose-card-label mono").children("Your dose"),
                    h.span.class("dose-card-input-wrap").children(
                      h.input.attrs({
                        type: "number",
                        inputmode: "decimal",
                        min: "0",
                        step: "any",
                        placeholder: String(typical(peptide, model.level))
                      }).class("dose-card-input")
                        .value(typed)
                        .on("input", ({ value }) =>
                          DoseCalculatorMessage.ChangedDose({
                            id: peptide.id,
                            value
                          })),
                      h.span.class("dose-card-unit").children(
                        peptide.unit === "pump" ? "pumps" : peptide.unit
                      )
                    )
                  ),
                  h.dl.class("dose-card-facts").children(
                    h.div(
                      h.dt.class("mono").children("Typical start"),
                      h.dd(format(peptide.standard, peptide.unit))
                    ),
                    h.div(
                      h.dt.class("mono").children("Microdose"),
                      h.dd(format(peptide.micro, peptide.unit))
                    ),
                    h.div(
                      h.dt.class("mono").children("Schedule"),
                      h.dd(peptide.schedule)
                    ),
                    model.halfFirstWeek &&
                      h.div(
                        h.dt.class("mono").children("Week 1"),
                        h.dd(format(dose / 2, peptide.unit))
                      )
                  )
                )
              )
            ),
            scheduled.length > 0 &&
              h.div.class("dose-week").attr("role", "table")
                .attr("aria-label", "Weekly schedule").children(
                  h.div.class("dose-week-row dose-week-head").attr("role", "row")
                    .children(
                      h.span.attr("role", "columnheader").class("dose-week-label"),
                      weekdays.map((day) =>
                        h.span.key(day).attr("role", "columnheader")
                          .class("mono").children(day)
                      )
                    ),
                  weeks.map((week) =>
                    h.div.key(week.label).class("dose-week-row").attr("role", "row")
                      .children(
                        h.span.attr("role", "rowheader").class("dose-week-label")
                          .children(
                            week.label,
                            h.span.class("mono").children(week.note)
                          ),
                        weekdays.map((day, index) =>
                          h.span.key(day).attr("role", "cell").class("dose-week-day")
                            .children(
                              scheduled.flatMap(({ peptide, dose }) =>
                                peptide.days?.[index] === true
                                  ? [
                                    h.span.key(peptide.id).class("dose-week-dose")
                                      .children(
                                        h.span.class("dose-week-name").children(
                                          peptide.name
                                        ),
                                        format(dose * week.factor, peptide.unit)
                                      )
                                  ]
                                  : []
                              )
                            )
                        )
                      )
                  )
                ),
            picked.some((item) => item.peptide.days === null) &&
              h.p.class("dose-as-needed").children(
                picked.filter((item) => item.peptide.days === null)
                  .map((item) => item.peptide.name).join(", "),
                " is taken as needed, so it isn't on the weekly plan."
              )
          ),
        h.div.class("dose-disclaimer").children(
          h.p(
            "* For general education only, not medical advice. Doses shown are typical starting points; your prescription always comes first. Take exactly what your licensed clinician prescribed and what your pharmacy label says. If anything here differs from your prescription, follow your prescription and ask your clinician or pharmacist."
          ),
          h.p(
            "Never start, stop, or change a dose, including a half dose or microdose, without talking to your clinician. Compounded medications are not FDA-approved. If you have side effects, contact your care team; in an emergency, call 911."
          )
        )
      )
  }
})
