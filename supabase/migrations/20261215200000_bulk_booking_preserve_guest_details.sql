-- Preserve passenger and customer details during WhatsApp / spreadsheet bulk booking imports.
-- Idempotently upgrades the server-side bulk RPC without replacing its dispatch logic.
do $block$
declare
  v_def text;
  v_old_decl text := 'v_result jsonb := ''[]''::jsonb; v_index integer := 0;';
  v_new_decl text := 'v_result jsonb := ''[]''::jsonb; v_index integer := 0; v_passenger_count integer; v_special_instructions text; v_customer_id uuid;';
  v_old_phone text := 'v_phone := nullif(trim(v_item->>''guest_phone''),'''');';
  v_new_phone text := 'v_phone := nullif(trim(v_item->>''guest_phone''),'''');' || E'
' ||
    '    v_passenger_count := coalesce(nullif(v_item->>''passenger_count'','''')::integer,1);' || E'
' ||
    '    v_special_instructions := nullif(trim(v_item->>''special_instructions''),'''');' || E'
' ||
    '    v_customer_id := nullif(v_item->>''customer_id'','''')::uuid;';
  v_old_validate text := 'if v_required_vehicle not in (''Sedan'',''SUV'',''Van'') then raise exception ''Booking row % has an invalid vehicle requirement'', v_index; end if;';
  v_new_validate text := 'if v_required_vehicle not in (''Sedan'',''SUV'',''Van'') then raise exception ''Booking row % has an invalid vehicle requirement'', v_index; end if;' || E'
' ||
    '    if v_passenger_count < 1 or v_passenger_count > 50 then raise exception ''Booking row % passenger count must be between 1 and 50'', v_index; end if;';
  v_old_columns text := 'assigned_driver,assigned_vehicle_id,required_vehicle_type,status,created_by,assigned_by,source_reference';
  v_new_columns text := 'assigned_driver,assigned_vehicle_id,required_vehicle_type,passenger_count,special_instructions,customer_id,status,created_by,assigned_by,source_reference';
  v_old_values text := 'v_driver,v_vehicle,v_required_vehicle,v_status,auth.uid(),';
  v_new_values text := 'v_driver,v_vehicle,v_required_vehicle,v_passenger_count,v_special_instructions,v_customer_id,v_status,auth.uid(),';
begin
  select pg_get_functiondef('public.yesboss_bulk_create_bookings(jsonb,boolean)'::regprocedure) into v_def;

  if position('v_passenger_count integer' in v_def) > 0
     and position('passenger_count,special_instructions,customer_id' in v_def) > 0 then
    return;
  end if;

  if position(v_old_decl in v_def)=0
     or position(v_old_phone in v_def)=0
     or position(v_old_validate in v_def)=0
     or position(v_old_columns in v_def)=0
     or position(v_old_values in v_def)=0 then
    raise exception 'Bulk booking RPC definition did not match expected version; passenger-data migration stopped safely';
  end if;

  v_def := replace(v_def,v_old_decl,v_new_decl);
  v_def := replace(v_def,v_old_phone,v_new_phone);
  v_def := replace(v_def,v_old_validate,v_new_validate);
  v_def := replace(v_def,v_old_columns,v_new_columns);
  v_def := replace(v_def,v_old_values,v_new_values);

  execute v_def;
end
$block$;
