alter table public.yesboss_service_catalog
  drop constraint if exists yesboss_service_catalog_item_type_check;
alter table public.yesboss_service_catalog
  add constraint yesboss_service_catalog_item_type_check
  check (item_type in ('service','package','extra'));
insert into public.yesboss_service_catalog(item_type,code,name,description,features,price_mode,price_amount,display_order)
values
('service','point_to_point','Point-to-Point Transfer','Private transfer between two locations',array['Direct private journey','Pickup and drop-off coordination'],'quote',null,1),
('service','airport_transfer','Airport Transfer','Airport pickup and drop-off service',array['Flight details can be supplied','Meet & Greet can be requested'],'quote',null,2),
('service','hourly_chauffeur','Hourly Chauffeur','Book a chauffeur by the hour',array['Choose a 2–12 hour duration','Multiple stops during booked time'],'quote',null,3),
('service','city_tour','City Tour','Private chauffeur for city sightseeing',array['Flexible sightseeing route','Stops can be requested'],'quote',null,4),
('service','multi_stop_journey','Multi-Stop Journey','One booking with multiple destinations',array['Add multiple journey stops'],'quote',null,5)
on conflict(code) do nothing;