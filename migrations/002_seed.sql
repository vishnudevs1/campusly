insert into users (id, email, name, initials, college, branch, semester, section, interests, onboarded, created_at) values
  ('u-vishnu', 'vishnu.kumar@vgu.ac.in', 'Vishnu Kumar', 'VK', 'VGU Jaipur', 'CS', 4, 'B', array['DSA & CP','Web3 & Solidity','AI / ML','Product Design','Hackathons'], true, '2025-08-12T10:00:00Z'),
  ('u-riya', 'riya.sharma@vgu.ac.in', 'Riya Sharma', 'RS', 'VGU Jaipur', 'CS', 4, 'B', array['DSA & CP'], true, '2025-08-12T10:00:00Z'),
  ('u-alok', 'alok.kumar@vgu.ac.in', 'Alok Kumar', 'AK', 'VGU Jaipur', 'CS', 6, 'A', array['Web3 & Solidity'], true, '2025-08-12T10:00:00Z'),
  ('u-mohit', 'mohit.kumar@vgu.ac.in', 'Mohit Kumar', 'MK', 'VGU Jaipur', 'CS', 4, 'B', array['Placements & Internships'], true, '2025-08-12T10:00:00Z'),
  ('u-ananya', 'ananya.verma@vgu.ac.in', 'Ananya Verma', 'AV', 'VGU Jaipur', 'CS', 4, 'C', array['DBMS & SQL'], true, '2025-08-12T10:00:00Z'),
  ('u-karan', 'karan.jain@vgu.ac.in', 'Karan Jain', 'KJ', 'VGU Jaipur', 'CS', 4, 'A', array['Systems & OS'], true, '2025-08-12T10:00:00Z'),
  ('u-priya', 'priya.saini@vgu.ac.in', 'Priya Saini', 'PS', 'VGU Jaipur', 'CS', 4, 'B', array['GATE / Masters'], true, '2025-08-12T10:00:00Z'),
  ('u-nitish', 'nitish.k@vgu.ac.in', 'Nitish K.', 'NK', 'VGU Jaipur', 'CS', 4, 'A', array['DSA & CP'], true, '2025-08-12T10:00:00Z');

insert into snippets (id, author_id, title, language, code, description, stars, forks, linked_note_id, linked_event_id, version, created_at) values
  ('snip-x402', 'u-alok', 'Minimal x402 Payment Gate for Campus Event Tickets', 'Solidity',
   E'// SPDX-License-Identifier: MIT\npragma solidity ^0.8.24;\n\ncontract EventPass {\n    address public immutable organiser;\n    uint256 public constant FEE = 0.001 ether;\n    mapping(address => bool) public hasTicket;\n    constructor() { organiser = msg.sender; }\n    function rsvp() external payable {\n        require(msg.value == FEE, ''Wrong fee'');\n        require(!hasTicket[msg.sender], ''Already RSVP''''d'');\n        hasTicket[msg.sender] = true;\n    }\n}',
   'Drop-in Base Sepolia ticket gate we used at last month''s Jaipur Builders Night. Fork it to add ERC-20 USDC or x402 facilitator verification.',
   28, 9, null, 'evt-metamask', 2, '2026-12-30T12:00:00Z'),
  ('snip-knapsack', 'u-riya', '0/1 Knapsack — Space-Optimized O(W) DP Template', 'C++',
   E'for (int i = 0; i < n; i++)\n  for (int w = W; w >= wt[i]; w--)\n    dp[w] = max(dp[w], val[i] + dp[w - wt[i]]);',
   'Space-optimized 0/1 knapsack used in Unit 3 notes.',
   41, 14, 'note-dp-trees', null, 1, '2026-12-30T09:00:00Z'),
  ('snip-rr', 'u-nitish', 'OS Lab 4: Round-Robin & SJF Scheduler Simulator', 'Python',
   E'from collections import deque\ndef round_robin(procs, quantum=2):\n    q = deque(procs)\n    ...',
   'Lab simulator for RR and SJF.',
   19, 8, null, null, 1, '2026-12-29T15:00:00Z'),
  ('snip-sql', 'u-ananya', 'DBMS Lab: Top-N Salaries & Window Functions Cheatsheet', 'SQL',
   E'SELECT dept, name, salary,\nDENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS rnk\nFROM employees WHERE rnk <= 3;',
   'Window function cheatsheet for DBMS lab.',
   33, 11, null, null, 1, '2026-12-28T11:00:00Z');

insert into snippet_versions (id, snippet_id, version, label, created_at) values
  ('sv-x402-2', 'snip-x402', 2, 'Current — Add duplicate RSVP guard', '2026-12-30T12:00:00Z'),
  ('sv-x402-1b', 'snip-x402', 1, 'Yesterday — Switch to immutable organiser', '2026-12-29T12:00:00Z'),
  ('sv-x402-1', 'snip-x402', 1, '2d ago — Initial Base Sepolia contract', '2026-12-28T12:00:00Z');

insert into notes (id, author_id, title, body, kind, unit, pages, file_name, tags, rating, saves, likes, attached_snippet_id, created_at) values
  ('note-dp-trees', 'u-riya', 'Unit 3: Dynamic Programming & Trees Handwritten Notes',
   E'UNIT 3 · LECTURE 14–19\n\n1. 0/1 Knapsack & Optimal Substructure\n\nState definition: dp[i][w] = maximum value using first i items with remaining capacity w.\nTransition: take item i if wt[i] ≤ w, otherwise skip. Time complexity O(n·W), space can be compressed to a single 1D array iterating w backwards.\n\ndp[i][w] = max(dp[i-1][w], val[i] + dp[i-1][w - wt[i]])',
   'note', 'Unit 3 · DSA', 18, 'DSA_Unit3_DP_Trees_2026.pdf', array['DSA','Unit 3'], 4.9, 64, 42, 'snip-knapsack', '2026-12-30T14:00:00Z'),
  ('note-pyq-dsa', 'u-nitish', 'DSA End-Sem Solved Papers (2023, 2024, 2025)',
   'Includes marking scheme + Big-O proofs for every 10-mark question.',
   'pyq', '2023-25', 24, 'DSA_EndSem_Solved.pdf', array['PYQ','DSA'], 4.9, 112, 18, null, '2026-12-20T10:00:00Z'),
  ('note-os', 'u-mohit', 'CPU Scheduling, Semaphores & Deadlock Cheatsheet',
   'Banker''s algorithm numerical examples + Gantt chart shortcuts.',
   'note', 'Unit 2 · OS', 8, 'OS_Unit2_Cheatsheet.pdf', array['OS'], 4.8, 51, 12, null, '2026-12-22T10:00:00Z'),
  ('note-dbms', 'u-ananya', 'DBMS Mid-Sem Question Bank (Sec A, B & C)',
   'Normalization (INF–BCNF) + SQL nested queries from 2024 batch.',
   'pyq', 'Mid-Sem', 12, 'DBMS_MidSem_QB.pdf', array['PYQ','DBMS'], 4.7, 89, 9, null, '2026-12-18T10:00:00Z'),
  ('note-coa', 'u-karan', 'Pipelining, Cache Mapping & Hazards Summary',
   'Formula sheet for hit ratio, effective access time & CPI.',
   'note', 'Unit 4 · COA', 15, 'COA_Unit4.pdf', array['COA'], 4.6, 37, 7, null, '2026-12-16T10:00:00Z'),
  ('note-maths', 'u-priya', 'Discrete Maths: Graph Theory & Recurrence Relations',
   'Scanned class notebook from Dr. Agarwal''s morning batch.',
   'note', 'Unit 1 · Maths', 11, 'DM_Unit1.pdf', array['Maths'], 4.8, 44, 6, null, '2026-12-14T10:00:00Z');

insert into news (id, author_id, title, summary, url, source, category, featured, upvotes, created_at) values
  ('news-flipkart', 'u-mohit', 'Flipkart GRID 7.0 & Summer 2027 SWE Internships Open for Pre-Final Year B.Tech Students',
   'Teams of 2–3 can register until Jan 18. Round 1 is an online DSA + CS fundamentals quiz — check our Sem 4 PYQ folder for prep.',
   'https://unstop.com', 'unstop.com', 'Placements', true, 14, '2026-12-30T13:00:00Z'),
  ('news-midsem', 'u-vishnu', 'Mid-Sem Exam Seating Plan & Lab Viva Dates Updated for CS Sem 4',
   'Seating plan posted on the VGU notice board. Lab vivas start next week.',
   'https://vgu.ac.in', 'vgu.ac.in', 'Campus', false, 21, '2026-12-30T11:00:00Z'),
  ('news-base', 'u-alok', 'Base India Grants Wave 4: ₹2L Micro-Grants for Student Onchain Apps',
   'Student teams can apply for micro-grants for onchain campus apps.',
   'https://base.org', 'base.org', 'Tech', false, 39, '2026-12-30T07:00:00Z'),
  ('news-razorpay', 'u-mohit', 'Razorpay & Postman Student Expert Cohorts Closing This Sunday',
   'Student expert applications close Sunday night.',
   'https://postman.com', 'postman.com', 'Placements', false, 47, '2026-12-29T15:00:00Z');

insert into events (id, author_id, title, description, starts_at, ends_at, place, campus, category, going, attached_snippet_id, created_at) values
  ('evt-metamask', 'u-alok', 'MetaMask & Base Builders Night — VGU',
   'Build club meetup with a Solidity snippet attached.',
   '2026-12-30T17:30:00+05:30', '2026-12-30T20:00:00+05:30', 'VGU Innovation Hub', 'VGU Jaipur', 'Tech', 62, 'snip-x402', '2026-12-20T10:00:00Z'),
  ('evt-eth', 'u-alok', 'VGU ETH & Agent Commerce Mini-Hackathon',
   'Prize pool hackathon at VGU.',
   '2027-01-10T10:00:00+05:30', '2027-01-10T19:00:00+05:30', 'VGU Innovation Hub', 'VGU Jaipur', 'Hackathons', 118, null, '2026-12-18T10:00:00Z'),
  ('evt-pizza', 'u-riya', 'VGU Student Builders Pizza Meetup',
   'Community pizza meetup.',
   '2027-01-10T18:00:00+05:30', '2027-01-10T21:00:00+05:30', 'VGU campus lawn', 'VGU Jaipur', 'Cultural', 46, null, '2026-12-18T11:00:00Z'),
  ('evt-dsa', 'u-mohit', 'DSA Mock Interview & Resume Roast Session',
   'Placements prep at VGU CS Club.',
   '2027-01-12T16:00:00+05:30', '2027-01-12T18:00:00+05:30', 'CS Block Lab 3', 'VGU Jaipur', 'Placements', 39, null, '2026-12-19T10:00:00Z');

insert into circles (id, name, member_count, lounge_id) values
  ('cir-cs4b', 'B.Tech CS Sem 4 (Sec B)', 68, 'lounge-cs4b'),
  ('cir-build', 'Build Club VGU', 214, 'lounge-build'),
  ('cir-vidhi', 'VidhiScan AI Crew', 4, 'lounge-vidhi');

insert into circle_members (circle_id, user_id) values
  ('cir-cs4b', 'u-vishnu'), ('cir-cs4b', 'u-riya'), ('cir-cs4b', 'u-mohit'), ('cir-cs4b', 'u-priya'),
  ('cir-build', 'u-vishnu'), ('cir-build', 'u-alok'),
  ('cir-vidhi', 'u-vishnu');

insert into conversations (id, kind, item_kind, item_id, circle_id, title, theme) values
  ('thread-note-dp', 'thread', 'note', 'note-dp-trees', null, 'Unit 3 DP notes', 'default'),
  ('thread-snip-x402', 'thread', 'snippet', 'snip-x402', null, 'x402 Payment Gate', 'default'),
  ('thread-evt-meta', 'thread', 'event', 'evt-metamask', null, 'MetaMask & Base Builders Night', 'default'),
  ('thread-news-flip', 'thread', 'news', 'news-flipkart', null, 'Flipkart GRID 7.0', 'default'),
  ('lounge-cs4b', 'lounge', null, null, 'cir-cs4b', 'CS Sem 4 Sec B lounge', 'default'),
  ('lounge-build', 'lounge', null, null, 'cir-build', 'Build Club VGU lounge', 'default'),
  ('lounge-vidhi', 'lounge', null, null, 'cir-vidhi', 'VidhiScan AI Crew lounge', 'default'),
  ('dm-riya', 'dm', null, null, null, 'Riya Sharma', 'default');

insert into conversation_members (conversation_id, user_id) values
  ('lounge-cs4b', 'u-vishnu'), ('lounge-cs4b', 'u-riya'), ('lounge-cs4b', 'u-mohit'),
  ('lounge-build', 'u-vishnu'), ('lounge-build', 'u-alok'),
  ('lounge-vidhi', 'u-vishnu'),
  ('dm-riya', 'u-vishnu'), ('dm-riya', 'u-riya'),
  ('thread-note-dp', 'u-vishnu'), ('thread-note-dp', 'u-riya'),
  ('thread-snip-x402', 'u-vishnu'), ('thread-snip-x402', 'u-alok'),
  ('thread-evt-meta', 'u-vishnu'), ('thread-evt-meta', 'u-alok'),
  ('thread-news-flip', 'u-vishnu'), ('thread-news-flip', 'u-mohit');

insert into messages (id, conversation_id, author_id, body, kind, created_at) values
  ('msg-1', 'thread-note-dp', 'u-mohit', 'Page 12 tree DP diagram literally saved my mid-sem prep, tysm!', 'text', '2026-12-30T13:18:00Z'),
  ('msg-2', 'thread-snip-x402', 'u-vishnu', 'Forked this for Base Sepolia — added a withdraw() function for the club treasury too!', 'text', '2026-12-30T14:00:00Z'),
  ('msg-3', 'lounge-cs4b', 'u-riya', 'Anyone have the seating plan PDF? https://vgu.ac.in', 'text', '2026-12-30T10:00:00Z'),
  ('msg-4', 'lounge-build', 'u-alok', 'Builders night starts at 5:30. Bring laptops.', 'text', '2026-12-30T09:00:00Z'),
  ('msg-5', 'dm-riya', 'u-riya', 'Can you share the knapsack snippet after class?', 'text', '2026-12-30T08:30:00Z');

update messages set line_ref = 10 where id = 'msg-2';

insert into rsvps (event_id, user_id, status) values
  ('evt-metamask', 'u-vishnu', 'going'),
  ('evt-pizza', 'u-vishnu', 'interested'),
  ('evt-eth', 'u-vishnu', 'going');

insert into activity (id, user_id, kind, text, href, created_at) values
  ('act-1', 'u-vishnu', 'comment', 'Mohit commented on Unit 3 DP notes', '/notes/note-dp-trees', '2026-12-30T13:18:00Z'),
  ('act-2', 'u-vishnu', 'event', 'MetaMask & Base Builders Night starts today', '/events/evt-metamask', '2026-12-30T08:00:00Z'),
  ('act-3', 'u-vishnu', 'save', 'Riya saved your fork of the x402 gate', '/snippets/snip-x402', '2026-12-29T18:00:00Z');
