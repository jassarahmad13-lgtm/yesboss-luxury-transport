-- Consolidate overlapping driver/office policies without changing access.
-- Staff retain full management access; drivers retain own-row reads and pending leave creation.

drop policy if exists driver_attendance_staff_all on public.driver_attendance;
drop policy if exists driver_attendance_driver_read_own on public.driver_attendance;
drop policy if exists driver_attendance_read_staff_or_owner on public.driver_attendance;
create policy driver_attendance_read_staff_or_owner
on public.driver_attendance for select to authenticated
using ((select public.is_staff()) or driver_id = (select auth.uid()));
drop policy if exists driver_attendance_staff_insert on public.driver_attendance;
create policy driver_attendance_staff_insert
on public.driver_attendance for insert to authenticated
with check ((select public.is_staff()));
drop policy if exists driver_attendance_staff_update on public.driver_attendance;
create policy driver_attendance_staff_update
on public.driver_attendance for update to authenticated
using ((select public.is_staff()))
with check ((select public.is_staff()));
drop policy if exists driver_attendance_staff_delete on public.driver_attendance;
create policy driver_attendance_staff_delete
on public.driver_attendance for delete to authenticated
using ((select public.is_staff()));

drop policy if exists driver_leave_staff_all on public.driver_leave_requests;
drop policy if exists driver_leave_driver_create_own on public.driver_leave_requests;
drop policy if exists driver_leave_driver_read_own on public.driver_leave_requests;
drop policy if exists driver_leave_read_staff_or_owner on public.driver_leave_requests;
create policy driver_leave_read_staff_or_owner
on public.driver_leave_requests for select to authenticated
using ((select public.is_staff()) or driver_id = (select auth.uid()));
drop policy if exists driver_leave_insert_staff_or_owner on public.driver_leave_requests;
create policy driver_leave_insert_staff_or_owner
on public.driver_leave_requests for insert to authenticated
with check (
  (select public.is_staff())
  or (
    driver_id = (select auth.uid())
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  )
);
drop policy if exists driver_leave_staff_update on public.driver_leave_requests;
create policy driver_leave_staff_update
on public.driver_leave_requests for update to authenticated
using ((select public.is_staff()))
with check ((select public.is_staff()));
drop policy if exists driver_leave_staff_delete on public.driver_leave_requests;
create policy driver_leave_staff_delete
on public.driver_leave_requests for delete to authenticated
using ((select public.is_staff()));

drop policy if exists driver_shifts_staff_all on public.driver_shifts;
drop policy if exists driver_shifts_driver_read_own on public.driver_shifts;
drop policy if exists driver_shifts_read_staff_or_owner on public.driver_shifts;
create policy driver_shifts_read_staff_or_owner
on public.driver_shifts for select to authenticated
using ((select public.is_staff()) or driver_id = (select auth.uid()));
drop policy if exists driver_shifts_staff_insert on public.driver_shifts;
create policy driver_shifts_staff_insert
on public.driver_shifts for insert to authenticated
with check ((select public.is_staff()));
drop policy if exists driver_shifts_staff_update on public.driver_shifts;
create policy driver_shifts_staff_update
on public.driver_shifts for update to authenticated
using ((select public.is_staff()))
with check ((select public.is_staff()));
drop policy if exists driver_shifts_staff_delete on public.driver_shifts;
create policy driver_shifts_staff_delete
on public.driver_shifts for delete to authenticated
using ((select public.is_staff()));
