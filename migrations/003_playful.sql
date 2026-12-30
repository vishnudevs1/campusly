alter table users add column handle text;
alter table users add column bio text;
alter table circles add column description text;
alter table circles add column visibility text not null default 'public';
alter table circles add column mark text;
alter table circles add column snippet_count int not null default 0;
alter table circles add column event_count int not null default 0;
alter table circles add column note_count int not null default 0;
alter table activity add column unread boolean not null default true;
alter table activity add column group_label text;

update users set handle = '@vishnuio', bio = 'Build Club VGU · Building agent commerce, x402 and VidhiScan AI.' where id = 'u-vishnu';

update circles set description = 'Student builders shipping AI, Web3 and indie apps at VGU.', visibility = 'public', mark = 'BC', snippet_count = 38, event_count = 6, note_count = 14, member_count = 214 where id = 'cir-build';
update circles set description = 'Official batch notes, lab manuals, PYQs and assignment deadlines.', visibility = 'private', mark = 'S4', snippet_count = 94, event_count = 0, note_count = 12, member_count = 68 where id = 'cir-cs4b';
update circles set description = 'Hackathon workspace for Vishnu, Alok, Mohit & Nitish.', visibility = 'invite', mark = 'VS', snippet_count = 19, event_count = 0, note_count = 4, member_count = 4 where id = 'cir-vidhi';

insert into circles (id, name, member_count, lounge_id, description, visibility, mark, snippet_count, event_count, note_count) values
  ('cir-place', 'VGU Placements 2027/28', 412, 'lounge-place', 'Public · Internship alerts & OA questions', 'public', 'JP', 0, 0, 0),
  ('cir-dev3', 'Dev3Pack & Base India Fellows', 126, 'lounge-dev3', 'Private · Smart contracts & demo days', 'private', 'D3', 0, 0, 0);

insert into conversations (id, kind, circle_id, title, theme) values
  ('lounge-place', 'lounge', 'cir-place', 'VGU Placements lounge', 'default'),
  ('lounge-dev3', 'lounge', 'cir-dev3', 'Dev3Pack lounge', 'default');

update conversations set title = '# Build Club Lounge', theme = 'chai-sunset' where id = 'lounge-build';
update conversations set title = '# CS Sem 4 Lounge' where id = 'lounge-cs4b';
update conversations set title = '# VidhiScan AI Crew' where id = 'lounge-vidhi';

insert into messages (id, conversation_id, author_id, body, kind, link_url, link_state, link_title, link_description, created_at) values
  ('msg-safe', 'lounge-build', 'u-alok', 'Pushed the Base Sepolia starter repo for tonight''s Builders Night! Clone it before 5:30 👇', 'text', 'https://github.com/buildclub-jaipur', 'safe', 'eventpass-x402-starter', 'Minimal Solidity ticket gate · Next.js checkout template', '2026-12-30T11:42:00Z'),
  ('msg-sus', 'lounge-build', 'u-mohit', 'Anyone know if this faucet mirror works?', 'text', 'https://bit.ly/free-sepolia-eth-drop', 'suspicious', null, null, '2026-12-30T11:44:00Z'),
  ('msg-block', 'lounge-build', 'u-ananya', 'Link removed: flagged as spam', 'text', 'https://example.invalid/claim', 'blocked', null, null, '2026-12-30T11:45:00Z'),
  ('msg-qna', 'thread-evt-meta', 'u-ananya', 'Can first-year students join if we''re brand new to Solidity?', 'text', null, null, null, null, '2026-12-30T10:00:00Z');

insert into reactions (message_id, user_id, emoji) values
  ('msg-safe', 'u-vishnu', '🔥'),
  ('msg-safe', 'u-riya', '🔥'),
  ('msg-safe', 'u-mohit', '🚀');

delete from activity;
insert into activity (id, user_id, kind, text, href, created_at, unread, group_label) values
  ('act-1', 'u-vishnu', 'event', 'Event reminder: MetaMask & Base Builders Night starts in 1 hour', '/events/evt-metamask', '2026-12-30T16:30:00Z', true, 'TODAY'),
  ('act-2', 'u-vishnu', 'fork', 'Alok Kumar forked your snippet EventPass.sol', '/snippets/snip-x402', '2026-12-30T14:30:00Z', true, 'TODAY'),
  ('act-3', 'u-vishnu', 'note', 'New PYQ in CS Sem 4: DSA End-Sem Solved Papers (2023–25)', '/notes/note-pyq-dsa', '2026-12-30T13:00:00Z', true, 'TODAY'),
  ('act-4', 'u-vishnu', 'mention', 'Mohit Kumar mentioned you in a comment on Unit 3 DP Notes', '/notes/note-dp-trees', '2026-12-29T18:00:00Z', false, 'THIS WEEK'),
  ('act-5', 'u-vishnu', 'invite', 'Circle invite: Ananya Verma invited you to VGU Placements 2027/28', '/circles/cir-place', '2026-12-28T12:00:00Z', false, 'THIS WEEK');
