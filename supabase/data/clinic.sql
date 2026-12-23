-- Real clinic catalog: branches, contacts and treatments.
-- Source: the clinic's v1 site, read 2026-12-23. No patient records.
-- Safe to run again. Load it once on a new project, after the migrations.
--
-- UNCONFIRMED, the clinic must check: phone number, which days each branch is
-- open (no hours are loaded here), treatment lengths (all 30 minutes), the
-- empty prices, and the Tagalog names.

insert into public.clinic_profile (singleton, phone, email, messenger_url, facebook_url, instagram_url)
values (true, '0912 345 6789', 'leidibuddentals@gmail.com', 'https://www.messenger.com/t/105864438662342',
  'https://www.facebook.com/Leidi.Bud.Dentals', 'https://www.instagram.com/leidi_bud_dentals/')
on conflict (singleton) do nothing;

insert into public.branches (id, name, time_zone, active, start_spacing_minutes, cleanup_minutes, address_en, address_tl, map_code, sort_order)
values
  ('f1000000-0000-4000-8000-000000000001', 'San Juan', 'Asia/Manila', true, 15, 10, 'San Juan - Laiya Road, San Juan, Batangas', 'San Juan - Laiya Road, San Juan, Batangas', 'R98X+P8G', 1),
  ('f1000000-0000-4000-8000-000000000002', 'Rosario', 'Asia/Manila', true, 15, 10, 'Rosario, Batangas', 'Rosario, Batangas', 'R6QC+CCM', 2)
on conflict (id) do update set name = excluded.name, address_en = excluded.address_en, address_tl = excluded.address_tl, map_code = excluded.map_code, sort_order = excluded.sort_order;

insert into public.service_groups (id, name_en, name_tl, sort_order)
values
  ('checkup', 'Checkup', 'Checkup', 1),
  ('fillings', 'Fillings', 'Pasta', 2),
  ('rootcanal', 'Root canal', 'Root canal', 3),
  ('crowns', 'Crowns, bridges', 'Crown, bridge', 4),
  ('dentures', 'Dentures', 'Pustiso', 5),
  ('braces', 'Braces, retainers', 'Braces, retainer', 6),
  ('veneers', 'Veneers', 'Veneer', 7),
  ('whitening', 'Whitening', 'Whitening', 8),
  ('extraction', 'Extraction, gums', 'Bunot, gilagid', 9),
  ('others', 'Others', 'Iba pa', 10)
on conflict (id) do update set name_en = excluded.name_en, name_tl = excluded.name_tl, sort_order = excluded.sort_order;

insert into public.services (id, name_en, name_tl, duration_minutes, active, group_id, subgroup_en, subgroup_tl, description_en, description_tl, price_min, price_max, sort_order, requires_note)
values
  ('ca7a1095-0000-4000-8000-000000000001', 'Consultation', 'Konsultasyon', 30, true, 'checkup', null, null, 'Exam and advice', 'Pagsusuri at payo', 300, 500, 10, false),
  ('ca7a1095-0000-4000-8000-000000000002', 'Teeth cleaning', 'Paglilinis ng ngipin', 30, true, 'checkup', null, null, null, null, null, null, 20, false),
  ('ca7a1095-0000-4000-8000-000000000003', 'Fluoride', 'Fluoride', 30, true, 'checkup', null, null, null, null, null, null, 30, false),
  ('ca7a1095-0000-4000-8000-000000000004', 'Dental X-ray', 'Dental X-ray', 30, true, 'checkup', null, null, null, null, null, null, 40, false),
  ('ca7a1095-0000-4000-8000-000000000005', 'Dental sealant', 'Dental sealant', 30, true, 'checkup', null, null, 'Coating that helps prevent decay', 'Patong na pang-iwas sa sira', 800, 800, 50, false),
  ('ca7a1095-0000-4000-8000-000000000006', 'Tooth filling', 'Pasta ng ngipin', 30, true, 'fillings', null, null, null, null, null, null, 60, false),
  ('ca7a1095-0000-4000-8000-000000000007', 'Composite inlay or onlay', 'Composite inlay o onlay', 30, true, 'fillings', null, null, 'Custom-made repair for a damaged tooth', 'Sadyang gawa para sa sirang ngipin', 4000, 4000, 70, false),
  ('ca7a1095-0000-4000-8000-000000000008', 'Ceramage inlay or onlay', 'Ceramage inlay o onlay', 30, true, 'fillings', null, null, 'Ceramic and composite mix', 'Halo ng ceramic at composite', 5500, 5500, 80, false),
  ('ca7a1095-0000-4000-8000-000000000009', 'Porcelain inlay or onlay', 'Porcelain inlay o onlay', 30, true, 'fillings', null, null, 'Strong and natural-looking', 'Matibay at mukhang natural', 6500, 6500, 90, false),
  ('ca7a1095-0000-4000-8000-000000000010', 'Root canal, front tooth', 'Root canal, ngipin sa harap', 30, true, 'rootcanal', null, null, null, null, 6500, 6500, 100, false),
  ('ca7a1095-0000-4000-8000-000000000011', 'Root canal, premolar, one root', 'Root canal, premolar na isang ugat', 30, true, 'rootcanal', null, null, null, null, 7500, 7500, 110, false),
  ('ca7a1095-0000-4000-8000-000000000012', 'Root canal, premolar, two roots', 'Root canal, premolar na dalawang ugat', 30, true, 'rootcanal', null, null, null, null, 8000, 8000, 120, false),
  ('ca7a1095-0000-4000-8000-000000000013', 'Drain an infection', 'Pagpapalabas ng nana', 30, true, 'rootcanal', null, null, 'Relieves pain and swelling', 'Pang-alis ng sakit at pamamaga', 500, 500, 130, false),
  ('ca7a1095-0000-4000-8000-000000000014', 'Plastic crown', 'Plastic crown', 30, true, 'crowns', 'Crowns', 'Crown', 'Temporary', 'Pansamantala', 5000, 5000, 140, false),
  ('ca7a1095-0000-4000-8000-000000000015', 'Porcelain on metal (PFM) crown', 'Porcelain sa metal (PFM) crown', 30, true, 'crowns', 'Crowns', 'Crown', null, null, 8500, 8500, 150, false),
  ('ca7a1095-0000-4000-8000-000000000016', 'Tilite crown', 'Tilite crown', 30, true, 'crowns', 'Crowns', 'Crown', null, null, 12000, 12000, 160, false),
  ('ca7a1095-0000-4000-8000-000000000017', 'Ceramage crown', 'Ceramage crown', 30, true, 'crowns', 'Crowns', 'Crown', null, null, 13000, 13000, 170, false),
  ('ca7a1095-0000-4000-8000-000000000018', 'All-porcelain crown', 'All-porcelain crown', 30, true, 'crowns', 'Crowns', 'Crown', 'Metal-free', 'Walang metal', 15000, 15000, 180, false),
  ('ca7a1095-0000-4000-8000-000000000019', 'E-max crown', 'E-max crown', 30, true, 'crowns', 'Crowns', 'Crown', null, null, 18000, 18000, 190, false),
  ('ca7a1095-0000-4000-8000-000000000020', 'Zirconia crown', 'Zirconia crown', 30, true, 'crowns', 'Crowns', 'Crown', null, null, 20000, 20000, 200, false),
  ('ca7a1095-0000-4000-8000-000000000021', 'Maryland bridge', 'Maryland bridge', 30, true, 'crowns', 'Bridges and repairs', 'Bridge at repair', 'Replaces a missing tooth', 'Pamalit sa nawalang ngipin', 12000, 12000, 210, false),
  ('ca7a1095-0000-4000-8000-000000000022', 'Re-cement crown or bridge', 'Muling pagdikit ng crown o bridge', 30, true, 'crowns', 'Bridges and repairs', 'Bridge at repair', null, null, 1000, 1000, 220, false),
  ('ca7a1095-0000-4000-8000-000000000023', 'Replace a bridge tooth', 'Palit ng ngipin sa bridge', 30, true, 'crowns', 'Bridges and repairs', 'Bridge at repair', null, null, 15000, 15500, 230, false),
  ('ca7a1095-0000-4000-8000-000000000024', 'Porcelain coating', 'Porcelain coating', 30, true, 'crowns', 'Bridges and repairs', 'Bridge at repair', null, null, 3500, 3500, 240, false),
  ('ca7a1095-0000-4000-8000-000000000025', 'Acrylic denture, 1 to 3 teeth', 'Acrylic na pustiso, 1 hanggang 3 ngipin', 30, true, 'dentures', 'Acrylic', 'Acrylic', null, null, 4500, 4500, 250, false),
  ('ca7a1095-0000-4000-8000-000000000026', 'Acrylic denture, 4 to 6 teeth', 'Acrylic na pustiso, 4 hanggang 6 na ngipin', 30, true, 'dentures', 'Acrylic', 'Acrylic', null, null, 5500, 5500, 260, false),
  ('ca7a1095-0000-4000-8000-000000000027', 'Acrylic denture, 7 to 9 teeth', 'Acrylic na pustiso, 7 hanggang 9 na ngipin', 30, true, 'dentures', 'Acrylic', 'Acrylic', null, null, 6500, 6500, 270, false),
  ('ca7a1095-0000-4000-8000-000000000028', 'Acrylic denture, 10 teeth or full set', 'Acrylic na pustiso, 10 ngipin o buong set', 30, true, 'dentures', 'Acrylic', 'Acrylic', null, null, 7500, 7500, 280, false),
  ('ca7a1095-0000-4000-8000-000000000029', 'Vertex denture, 1 to 3 teeth', 'Vertex na pustiso, 1 hanggang 3 ngipin', 30, true, 'dentures', 'Vertex', 'Vertex', null, null, 15000, 15000, 290, false),
  ('ca7a1095-0000-4000-8000-000000000030', 'Vertex denture, 4 to 6 teeth', 'Vertex na pustiso, 4 hanggang 6 na ngipin', 30, true, 'dentures', 'Vertex', 'Vertex', null, null, 18000, 18000, 300, false),
  ('ca7a1095-0000-4000-8000-000000000031', 'Vertex denture, 7 to 9 teeth', 'Vertex na pustiso, 7 hanggang 9 na ngipin', 30, true, 'dentures', 'Vertex', 'Vertex', null, null, 20000, 20000, 310, false),
  ('ca7a1095-0000-4000-8000-000000000032', 'Vertex denture, 10 teeth or full set', 'Vertex na pustiso, 10 ngipin o buong set', 30, true, 'dentures', 'Vertex', 'Vertex', null, null, 25000, 25000, 320, false),
  ('ca7a1095-0000-4000-8000-000000000033', 'Flexible denture, 1 to 3 teeth, one side', 'Flexible na pustiso, 1 hanggang 3 ngipin, isang panig', 30, true, 'dentures', 'Flexible', 'Flexible', null, null, 12000, 12000, 330, false),
  ('ca7a1095-0000-4000-8000-000000000034', 'Flexible denture, 4 to 6 teeth, both sides', 'Flexible na pustiso, 4 hanggang 6 na ngipin, magkabilang panig', 30, true, 'dentures', 'Flexible', 'Flexible', null, null, 15000, 15000, 340, false),
  ('ca7a1095-0000-4000-8000-000000000035', 'Flexible denture, 7 to 9 teeth, both sides', 'Flexible na pustiso, 7 hanggang 9 na ngipin, magkabilang panig', 30, true, 'dentures', 'Flexible', 'Flexible', null, null, 18000, 18000, 350, false),
  ('ca7a1095-0000-4000-8000-000000000036', 'Flexible denture, 10 teeth or full set', 'Flexible na pustiso, 10 ngipin o buong set', 30, true, 'dentures', 'Flexible', 'Flexible', null, null, 20000, 20000, 360, false),
  ('ca7a1095-0000-4000-8000-000000000037', 'Metal frame denture, one side', 'Metal frame na pustiso, isang panig', 30, true, 'dentures', 'Metal frame', 'Metal frame', null, null, 4500, 4500, 370, false),
  ('ca7a1095-0000-4000-8000-000000000038', 'Metal frame denture, both sides', 'Metal frame na pustiso, magkabilang panig', 30, true, 'dentures', 'Metal frame', 'Metal frame', null, null, 9500, 9500, 380, false),
  ('ca7a1095-0000-4000-8000-000000000039', 'Metal frame denture, 10 teeth or full set', 'Metal frame na pustiso, 10 ngipin o buong set', 30, true, 'dentures', 'Metal frame', 'Metal frame', null, null, 33000, 33000, 390, false),
  ('ca7a1095-0000-4000-8000-000000000040', 'Denture repair', 'Repair ng pustiso', 30, true, 'dentures', 'Repairs', 'Repair', null, null, 2000, 2000, 400, false),
  ('ca7a1095-0000-4000-8000-000000000041', 'Reline or rebase', 'Reline o rebase', 30, true, 'dentures', 'Repairs', 'Repair', 'For a loose denture', 'Para sa maluwag na pustiso', 2500, 2500, 410, false),
  ('ca7a1095-0000-4000-8000-000000000042', 'Upper and lower metal braces', 'Metal braces sa taas at baba', 30, true, 'braces', 'Braces', 'Braces', null, null, 40000, 50000, 420, false),
  ('ca7a1095-0000-4000-8000-000000000043', 'One arch only braces', 'Braces sa taas o baba lang', 30, true, 'braces', 'Braces', 'Braces', 'Upper or lower teeth', 'Ngipin sa taas o baba', 25000, 30000, 430, false),
  ('ca7a1095-0000-4000-8000-000000000044', 'Re-attach a bracket', 'Muling pagkabit ng bracket', 30, true, 'braces', 'Braces', 'Braces', 'Price per bracket', 'Presyo bawat bracket', 1000, 1000, 440, false),
  ('ca7a1095-0000-4000-8000-000000000045', 'Clear retainer', 'Clear retainer', 30, true, 'braces', 'Retainers', 'Retainer', null, null, 6000, 6000, 450, false),
  ('ca7a1095-0000-4000-8000-000000000046', 'Fixed retainer', 'Fixed retainer', 30, true, 'braces', 'Retainers', 'Retainer', 'Stays behind your teeth', 'Nakadikit sa likod ng ngipin', 6000, 6000, 460, false),
  ('ca7a1095-0000-4000-8000-000000000047', 'Hawley retainer', 'Hawley retainer', 30, true, 'braces', 'Retainers', 'Retainer', 'Removable', 'Natatanggal', 6000, 6000, 470, false),
  ('ca7a1095-0000-4000-8000-000000000048', 'Retainer with false tooth', 'Retainer na may pustisong ngipin', 30, true, 'braces', 'Retainers', 'Retainer', null, null, 7500, 7500, 480, false),
  ('ca7a1095-0000-4000-8000-000000000049', 'Close gaps, composite veneers', 'Pagsasara ng siwang, composite veneer', 30, true, 'veneers', null, null, null, null, 3500, 5000, 490, false),
  ('ca7a1095-0000-4000-8000-000000000050', 'Ceramage veneer', 'Ceramage veneer', 30, true, 'veneers', null, null, null, null, 13000, 13000, 500, false),
  ('ca7a1095-0000-4000-8000-000000000051', 'E-max veneer', 'E-max veneer', 30, true, 'veneers', null, null, null, null, 18000, 18000, 510, false),
  ('ca7a1095-0000-4000-8000-000000000052', 'Zirconia veneer', 'Zirconia veneer', 30, true, 'veneers', null, null, null, null, 20000, 20000, 520, false),
  ('ca7a1095-0000-4000-8000-000000000053', 'Teeth whitening', 'Pagpapaputi ng ngipin', 30, true, 'whitening', null, null, 'Removes stains', 'Pang-alis ng mantsa', 15000, 15000, 530, false),
  ('ca7a1095-0000-4000-8000-000000000054', 'Tooth extraction', 'Bunot', 30, true, 'extraction', null, null, null, null, null, null, 540, false),
  ('ca7a1095-0000-4000-8000-000000000055', 'Surgical extraction', 'Surgical na bunot', 30, true, 'extraction', null, null, 'For impacted teeth (odontectomy)', 'Para sa nakabaong ngipin (odontectomy)', 7500, 7500, 550, false),
  ('ca7a1095-0000-4000-8000-000000000056', 'Gum reshaping', 'Pag-ayos ng hugis ng gilagid', 30, true, 'extraction', null, null, 'Gingivectomy', 'Gingivectomy', 2000, 2000, 560, false),
  ('ca7a1095-0000-4000-8000-000000000057', 'Laser gum treatment', 'Laser na gamot sa gilagid', 30, true, 'extraction', null, null, null, null, 3500, 3500, 570, false),
  ('ca7a1095-0000-4000-8000-000000000058', 'Another service', 'Ibang serbisyo', 30, true, 'others', null, null, 'Not on this list', 'Wala sa listahan', null, null, 580, true),
  ('ca7a1095-0000-4000-8000-000000000059', 'I have a question', 'May tanong ako', 30, true, 'others', null, null, 'Ask before or during your visit', 'Magtanong bago o habang bumibisita', null, null, 590, true)
on conflict (id) do update set name_en = excluded.name_en, name_tl = excluded.name_tl, group_id = excluded.group_id, subgroup_en = excluded.subgroup_en, subgroup_tl = excluded.subgroup_tl, description_en = excluded.description_en, description_tl = excluded.description_tl, price_min = excluded.price_min, price_max = excluded.price_max, sort_order = excluded.sort_order, requires_note = excluded.requires_note;

-- Both branches offer the same list. Existing choices are never overwritten.
insert into public.branch_services (branch_id, service_id, duration_minutes, online_booking_enabled)
select b.id, s.id, s.duration_minutes, true
from public.branches b
cross join public.services s
where b.id in ('f1000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000002')
  and s.group_id is not null
on conflict (branch_id, service_id) do nothing;
