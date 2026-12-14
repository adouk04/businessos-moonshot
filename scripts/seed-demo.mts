/**
 * Demo data seed (ROADMAP Milestone 4). Creates ONE clearly labeled demo
 * account and business with about four months of made-up activity, so the
 * dashboard, Opportunities, Experiments and Business Memory have something to
 * show. Real businesses are never touched, and the app itself never shows
 * sample data (CLAUDE.md: no fabricated data in the UI).
 *
 *   node --env-file=.env.local scripts/seed-demo.mts
 *
 * Re-running it deletes the previous demo account and business and starts
 * fresh, with dates relative to today. The password is random unless
 * DEMO_PASSWORD is set; it is printed at the end.
 *
 * The service-role key is used only to create/delete the demo user. All data
 * is written as that signed-in user, so RLS and every DB constraint apply.
 */
import { randomBytes } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "../src/lib/calendar.ts";
import { todayIn, zonedLocalToUtc } from "../src/lib/dates.ts";

const DEMO_EMAIL = "demo-owner@example.test";
const BUSINESS_NAME = "Demo: Fade Factory (sample data)";
const TIMEZONE = "America/Los_Angeles";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anonKey || !serviceKey) {
  console.error(
    "Missing Supabase variables. Run with: node --env-file=.env.local scripts/seed-demo.mts",
  );
  process.exit(1);
}
const password =
  process.env.DEMO_PASSWORD || `Demo-${randomBytes(9).toString("base64url")}`;

// Deterministic "randomness" so every run produces the same story.
let seed = 42;
const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];

/** Throws on a Supabase error; returns the data (callers state its shape). */
function check(
  result: { data?: unknown; error: { message: string } | null },
  what: string,
): unknown {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data;
}

async function removePreviousDemo(admin: SupabaseClient) {
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) throw new Error(`listUsers: ${error.message}`);
    const user = data.users.find((u) => u.email === DEMO_EMAIL);
    if (user) {
      const members = check(
        await admin
          .from("business_members")
          .select("business_id")
          .eq("user_id", user.id),
        "find demo business",
      ) as { business_id: string }[];
      for (const m of members)
        check(
          await admin.from("businesses").delete().eq("id", m.business_id),
          "delete demo business",
        );
      check(await admin.auth.admin.deleteUser(user.id), "delete demo user");
      console.log("Removed the previous demo account.");
      return;
    }
    if (data.users.length < 200) return;
  }
}

async function main() {
  const admin = createClient(url!, serviceKey!, {
    auth: { persistSession: false },
  });
  await removePreviousDemo(admin);

  check(
    await admin.auth.admin.createUser({
      email: DEMO_EMAIL,
      password,
      email_confirm: true,
    }),
    "create demo user",
  );
  const db = createClient(url!, anonKey!, { auth: { persistSession: false } });
  check(
    await db.auth.signInWithPassword({ email: DEMO_EMAIL, password }),
    "sign in",
  );

  const businessId = check(
    await db.rpc("create_business", {
      p_name: BUSINESS_NAME,
      p_industry: "barbershop",
    }),
    "create business",
  ) as string;
  check(
    await db
      .from("businesses")
      .update({ timezone: TIMEZONE })
      .eq("id", businessId),
    "set timezone",
  );

  const today = todayIn(TIMEZONE);
  const at = (date: string, hour: number) =>
    zonedLocalToUtc(`${date}T${String(hour).padStart(2, "0")}:00`, TIMEZONE)!;

  // Services
  const serviceDefs = [
    { name: "Haircut", price_cents: 3500, duration_minutes: 30 },
    { name: "Beard trim", price_cents: 2000, duration_minutes: 15 },
    { name: "Cut and beard", price_cents: 5000, duration_minutes: 45 },
    { name: "Kids cut", price_cents: 2500, duration_minutes: 30 },
  ];
  const services = check(
    await db
      .from("services")
      .insert(serviceDefs.map((s) => ({ business_id: businessId, ...s })))
      .select("id, name, price_cents"),
    "insert services",
  ) as { id: string; name: string; price_cents: number }[];
  const svc = (name: string) => services.find((s) => s.name === name)!;

  // Customers and their visit patterns: every `gap` days, last visit `lastAgo` days ago.
  // Some are deliberately overdue so Opportunities has real results to explain.
  const people = [
    { name: "Marcus Lee", gap: 14, visits: 8, lastAgo: 5, service: "Haircut" },
    {
      name: "Darnell Brooks",
      gap: 21,
      visits: 5,
      lastAgo: 10,
      service: "Cut and beard",
    },
    { name: "Sam Ortiz", gap: 14, visits: 6, lastAgo: 41, service: "Haircut" }, // overdue (personal pattern)
    { name: "Jordan Kim", gap: 28, visits: 4, lastAgo: 12, service: "Haircut" },
    {
      name: "Eli Turner",
      gap: 18,
      visits: 5,
      lastAgo: 55,
      service: "Cut and beard",
    }, // overdue
    {
      name: "Noah Patel",
      gap: 21,
      visits: 4,
      lastAgo: 9,
      service: "Beard trim",
      upcoming: 3,
    },
    {
      name: "Chris Alvarez",
      gap: 30,
      visits: 3,
      lastAgo: 20,
      service: "Haircut",
    },
    { name: "Leo Nguyen", gap: 0, visits: 2, lastAgo: 62, service: "Kids cut" }, // few visits, past 45-day default
    {
      name: "Andre Wilson",
      gap: 10,
      visits: 9,
      lastAgo: 3,
      service: "Haircut",
    },
    { name: "Ryan Murphy", gap: 0, visits: 1, lastAgo: 30, service: "Haircut" },
    {
      name: "Tyler Scott",
      gap: 25,
      visits: 4,
      lastAgo: 16,
      service: "Cut and beard",
      upcoming: 6,
    },
    {
      name: "Ben Carter",
      gap: 14,
      visits: 5,
      lastAgo: 30,
      service: "Beard trim",
    }, // overdue
  ];
  const customers = check(
    await db
      .from("customers")
      .insert(
        people.map((p) => ({
          business_id: businessId,
          name: p.name,
          notes: "Demo customer (made-up).",
        })),
      )
      .select("id, name"),
    "insert customers",
  ) as { id: string; name: string }[];
  const customerId = (name: string) =>
    customers.find((c) => c.name === name)!.id;

  type Appt = {
    customer: string;
    service: string;
    date: string;
    hour: number;
    status: string;
    tip: number;
  };
  const appts: Appt[] = [];
  for (const p of people) {
    const gap = p.gap || 35;
    for (let k = 0; k < p.visits; k++) {
      const jitter = k === 0 ? 0 : Math.round(rand() * 4) - 2;
      const date = addDays(today, -(p.lastAgo + k * gap + jitter));
      appts.push({
        customer: p.name,
        service: p.service,
        date,
        hour: 9 + Math.floor(rand() * 8),
        status: "completed",
        tip: rand() < 0.3 ? 500 : 0,
      });
    }
    if (p.upcoming) {
      appts.push({
        customer: p.name,
        service: p.service,
        date: addDays(today, p.upcoming),
        hour: 11,
        status: "scheduled",
        tip: 0,
      });
    }
  }
  // A few no-shows and cancellations, which never count as visits or revenue.
  appts.push({
    customer: "Chris Alvarez",
    service: "Haircut",
    date: addDays(today, -35),
    hour: 15,
    status: "no_show",
    tip: 0,
  });
  appts.push({
    customer: "Jordan Kim",
    service: "Haircut",
    date: addDays(today, -26),
    hour: 10,
    status: "cancelled",
    tip: 0,
  });
  appts.push({
    customer: "Marcus Lee",
    service: "Haircut",
    date: addDays(today, 2),
    hour: 9,
    status: "scheduled",
    tip: 0,
  });

  const inserted = check(
    await db
      .from("appointments")
      .insert(
        appts.map((a) => ({
          business_id: businessId,
          customer_id: customerId(a.customer),
          service_id: svc(a.service).id,
          starts_at: at(a.date, a.hour),
          price_cents: svc(a.service).price_cents,
          status: a.status,
          completed_at:
            a.status === "completed" ? at(a.date, a.hour + 1) : null,
        })),
      )
      .select("id"),
    "insert appointments",
  ) as { id: string }[];

  // A sale for each completed visit (sales are always recorded explicitly in the app).
  const sales: Record<string, unknown>[] = appts
    .map((a, i) => ({ a, id: inserted[i].id }))
    .filter(({ a }) => a.status === "completed")
    .map(({ a, id }) => ({
      business_id: businessId,
      kind: "sale",
      amount_cents: svc(a.service).price_cents + a.tip,
      occurred_on: a.date,
      description: a.tip ? "Includes tip" : "",
      appointment_id: id,
      customer_id: customerId(a.customer),
    }));
  // Walk-ins with no appointment: zero to three most days.
  for (let d = 1; d < 120; d++) {
    const count = Math.floor(rand() * 4);
    for (let i = 0; i < count; i++) {
      sales.push({
        business_id: businessId,
        kind: "sale",
        amount_cents: pick([2000, 3500, 3500, 3500, 2500, 5000]),
        occurred_on: addDays(today, -d),
        description: "Walk-in",
        appointment_id: null,
        customer_id: null,
      });
    }
  }
  check(await db.from("transactions").insert(sales), "insert sales");

  // Monthly expenses for the last four months (only dates up to today).
  const expenses: Record<string, unknown>[] = [];
  const [y, m] = today.split("-").map(Number);
  for (let back = 0; back < 4; back++) {
    const month = new Date(Date.UTC(y, m - 1 - back, 1))
      .toISOString()
      .slice(0, 7);
    const items = [
      {
        day: "01",
        category: "rent",
        amount_cents: 120000,
        description: "Shop rent",
      },
      {
        day: "05",
        category: "software",
        amount_cents: 4500,
        description: "Booking software",
      },
      {
        day: "08",
        category: "supplies",
        amount_cents: 9500,
        description: "Clippers, blades, products",
      },
      {
        day: "15",
        category: "utilities",
        amount_cents: 18000,
        description: "Power and water",
      },
      {
        day: "22",
        category: "supplies",
        amount_cents: 6000,
        description: "Towels and capes",
      },
    ];
    if (back === 2)
      items.push({
        day: "10",
        category: "marketing",
        amount_cents: 15000,
        description: "Social media ads",
      });
    for (const { day, ...item } of items) {
      const date = `${month}-${day}`;
      if (date <= today)
        expenses.push({
          business_id: businessId,
          kind: "expense",
          occurred_on: date,
          ...item,
        });
    }
  }
  check(await db.from("transactions").insert(expenses), "insert expenses");

  // Experiments and the decision log.
  const experiments = check(
    await db
      .from("experiments")
      .insert(
        [
          {
            business_id: businessId,
            name: "Tuesday afternoon discount",
            hypothesis:
              "10% off on slow Tuesday afternoons brings in more bookings without hurting other days.",
            start_date: addDays(today, -60),
            end_date: addDays(today, -30),
            target_metric: "Tuesday 1-5pm bookings per month",
            baseline_value: "8 per month",
            proposed_action:
              "10% off any service booked Tuesday 1-5pm, posted in the shop and on social media.",
            expected_outcome: "12 bookings per month",
            actual_outcome:
              "11 bookings per month. Most were regulars moving from Saturday, so new demand was smaller.",
            status: "completed",
            notes: "Demo experiment (made-up).",
          },
          {
            business_id: businessId,
            name: "Text reminders the day before",
            hypothesis: "A reminder text the day before cuts no-shows.",
            start_date: addDays(today, -14),
            target_metric: "No-shows per month",
            baseline_value: "3 per month",
            proposed_action:
              "Send every customer a reminder text the afternoon before their appointment.",
            expected_outcome: "1 no-show per month or fewer",
            status: "active",
            notes: "Demo experiment (made-up).",
          },
          {
            business_id: businessId,
            name: "Weekend kids cut special",
            hypothesis:
              "Parents would book kids cuts together with their own on Saturdays.",
            target_metric: "Kids cuts per month",
            baseline_value: "2 per month",
            proposed_action:
              "Kids cut for $20 when booked with an adult haircut on Saturday.",
            expected_outcome: "6 per month",
            status: "draft",
          },
        ].map((x) => ({
          start_date: null,
          end_date: null,
          actual_outcome: "",
          notes: "",
          ...x,
        })),
      )
      .select("id, name"),
    "insert experiments",
  ) as { id: string; name: string }[];

  check(
    await db.from("business_decisions").insert(
      [
        {
          business_id: businessId,
          decision: "Raise the haircut price from $32 to $35",
          reason:
            "Supplies went up and the simulator showed break-even even if bookings dropped about 8%.",
          decided_on: addDays(today, -110),
          expected_result: "Revenue up about 5% with a small drop in bookings",
          observed_result:
            "Bookings stayed about the same over the next two months.",
        },
        {
          business_id: businessId,
          decision: "Keep the Tuesday discount through January",
          reason: "Tuesday afternoons went from 8 to 11 bookings a month.",
          decided_on: addDays(today, -28),
          expected_result: "Tuesday afternoons stay above 10 bookings a month",
          experiment_id: experiments.find(
            (x) => x.name === "Tuesday afternoon discount",
          )!.id,
        },
        {
          business_id: businessId,
          decision: "Stop paid social media ads",
          reason: "One month of ads brought no bookings we could trace.",
          decided_on: addDays(today, -45),
          expected_result: "Save $150 a month with no drop in new customers",
        },
      ].map((d) => ({ observed_result: "", experiment_id: null, ...d })),
    ),
    "insert decisions",
  );

  console.log(`\nDemo business ready: ${BUSINESS_NAME}`);
  console.log(
    `  ${services.length} services, ${customers.length} customers, ${appts.length} appointments,`,
  );
  console.log(
    `  ${sales.length} sales, ${expenses.length} expenses, ${experiments.length} experiments, 3 decisions`,
  );
  console.log(
    `\nSign in with:\n  Email:    ${DEMO_EMAIL}\n  Password: ${password}`,
  );
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
