-- Launch is VGU only. Keep the colleges table for a later multi-college rollout.
delete from colleges where id <> 'col-vgu';

update events set
  title = 'VGU ETH & Agent Commerce Mini-Hackathon',
  description = 'Prize pool hackathon at VGU.',
  place = 'VGU Innovation Hub',
  campus = 'VGU Jaipur'
where id = 'evt-eth';

update events set
  title = 'VGU Student Builders Pizza Meetup',
  place = 'VGU campus lawn',
  campus = 'VGU Jaipur'
where id = 'evt-pizza';

update events set
  title = 'MetaMask & Base Builders Night — VGU',
  campus = 'VGU Jaipur'
where id = 'evt-metamask';

update events set campus = 'VGU Jaipur' where campus <> 'VGU Jaipur';

update circles set name = 'Build Club VGU', description = 'Student builders shipping AI, Web3 and indie apps at VGU.' where id = 'cir-build';
update circles set name = 'VGU Placements 2027/28' where id = 'cir-place';
update conversations set title = 'Build Club VGU lounge' where id = 'lounge-build';
update conversations set title = 'VGU Placements lounge' where id = 'lounge-place';
