-- Re-check active account role on every chat read and send, including sessions left open after deactivation.
drop policy if exists customer_driver_chat_thread_select_participant on public.customer_driver_chat_threads;
create policy customer_driver_chat_thread_select_participant
  on public.customer_driver_chat_threads for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id=(select auth.uid()) and p.is_active is true
        and (
          (p.role='customer' and customer_user_id=(select auth.uid()))
          or (
            p.role='driver'
            and driver_user_id=(select auth.uid())
            and exists (
              select 1 from public.bookings b
              where b.id=booking_id and b.assigned_driver=(select auth.uid())
            )
          )
        )
    )
  );

drop policy if exists customer_driver_chat_message_select_participant on public.customer_driver_chat_messages;
create policy customer_driver_chat_message_select_participant
  on public.customer_driver_chat_messages for select to authenticated
  using (
    exists (
      select 1
      from public.customer_driver_chat_threads t
      join public.profiles p on p.id=(select auth.uid()) and p.is_active is true
      where t.id=thread_id
        and (
          (p.role='customer' and t.customer_user_id=(select auth.uid()))
          or (
            p.role='driver'
            and t.driver_user_id=(select auth.uid())
            and exists (
              select 1 from public.bookings b
              where b.id=t.booking_id and b.assigned_driver=(select auth.uid())
            )
          )
        )
    )
  );

drop policy if exists customer_driver_chat_message_insert_sender on public.customer_driver_chat_messages;
create policy customer_driver_chat_message_insert_sender
  on public.customer_driver_chat_messages for insert to authenticated
  with check (
    sender_user_id=(select auth.uid())
    and exists (
      select 1
      from public.customer_driver_chat_threads t
      join public.profiles p on p.id=(select auth.uid()) and p.is_active is true
      where t.id=thread_id
        and (
          (p.role='customer' and t.customer_user_id=(select auth.uid()))
          or (
            p.role='driver'
            and t.driver_user_id=(select auth.uid())
            and exists (
              select 1 from public.bookings b
              where b.id=t.booking_id and b.assigned_driver=(select auth.uid())
            )
          )
        )
    )
  );
