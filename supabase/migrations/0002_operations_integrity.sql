-- BusinessOS migration 0002: integrity rules needed by Milestone 2 (operations).
-- Apply after 0001 (Supabase dashboard > SQL editor, run once).
-- See docs/DECISIONS.md ADR-011.

-- ---------------------------------------------------------------------------
-- 1. Customers are archived, not deleted.
--    Appointments and sales reference customers with RESTRICT-style foreign keys,
--    so deleting a customer with history fails. Archiving hides them from lists
--    and booking while preserving history.
-- ---------------------------------------------------------------------------
alter table customers add column archived_at timestamptz;
create index customers_business_active_idx on customers (business_id) where archived_at is null;

-- ---------------------------------------------------------------------------
-- 2. completed_at is set if and only if the appointment is completed.
--    The app derives both from transitionAppointment(); the DB enforces it.
-- ---------------------------------------------------------------------------
alter table appointments
  add constraint appointments_completed_at_matches_status
  check ((status = 'completed') = (completed_at is not null));

-- ---------------------------------------------------------------------------
-- 3. A sale linked to an appointment belongs to that appointment's customer.
--    If customer_id is omitted it is filled in from the appointment; if it is
--    given and differs, the write is rejected. Runs as the invoking user, so
--    RLS still applies to the appointment lookup (the composite FK already
--    guarantees the appointment is in the same business).
-- ---------------------------------------------------------------------------
create or replace function transactions_match_appointment_customer() returns trigger
language plpgsql as $$
declare
  appt_customer uuid;
begin
  if new.appointment_id is null then
    return new;
  end if;
  select customer_id into appt_customer
    from appointments
    where id = new.appointment_id and business_id = new.business_id;
  if appt_customer is null then
    return new;  -- the composite FK reports the missing appointment
  end if;
  if new.customer_id is null then
    new.customer_id := appt_customer;
  elsif new.customer_id <> appt_customer then
    raise exception 'sale customer does not match appointment customer'
      using errcode = '23514';  -- check_violation
  end if;
  return new;
end;
$$;

create trigger transactions_match_appointment_customer
  before insert or update of appointment_id, customer_id on transactions
  for each row execute function transactions_match_appointment_customer();
