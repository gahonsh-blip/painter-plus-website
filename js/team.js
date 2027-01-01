/* ============================================================
   PAINTER PLUS — TEAM ROSTER & ROLES (shared, localStorage)
   ------------------------------------------------------------
   This is a static site with no backend, so the roster lives in
   localStorage and is shared by every page that loads this file.

   Roles (highest first)
     owner      👑  founder-owner of Painter Plus — full control
     head       🎩  runs the crew — may change anyone's role
     supervisor 🛡️  supervises site work, checks quality, signs off
     painter    🎨  applies the paint and finishes on site
     helper     🧰  assists the painter with preparation/materials

   `gahonsh` is the Head. Every other member starts as a Painter.
   Both Owner and Head may change roles, so the Head can promote any
   member to Painter, Helper, Supervisor, Head or Owner from that
   member's profile page or the Admin page's "Team & Roles" tab.
   The roster can never lose its last Owner/Head.
   ============================================================ */
(function () {
  'use strict';

  const STORE_KEY = 'painterPlusTeam';
  const LEGACY_PROFILE_KEY = 'painterPlusProfile';
  const SESSION_KEY = 'ppAdminUnlocked';
  const CLAIM_KEY = 'ppClaimedMember';
  const OWNER_ID = 'gahonsh';

  // ----- Staff passcode gate -----
  // The passcode is NOT stored in this file. Only a salted SHA-256 digest is,
  // so reading the served JavaScript (view-source, DevTools, a downloaded
  // js/team.js) does not reveal the passcode itself.
  //
  // This is still only a "keep casual visitors out" gate, not real security:
  // this is a static site with no backend, so anyone who can edit the page in
  // their own browser can bypass it, and every write lands in their own
  // localStorage. The digest is public and a weak passcode is brute-forceable —
  // real access control would need a server.
  //
  // To change the passcode: run  node tests/hash-passcode.js "new-passcode"
  // and paste the printed digest into PASSCODE_SHA256.
  const PASSCODE_SALT = 'painter-plus::v1::';
  const PASSCODE_SHA256 = 'bd5d0a0f172395f3302a296fe221ecf42b58bcf6b4fef9a7d418d11b61771fec';

  // Minimal UTF-8-aware SHA-256 (no dependencies, works in every browser we
  // support). Verified against Node's crypto in tests/passcode.test.js.
  function sha256Hex(str) {
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c >= 0xd800 && c < 0xdc00 && i + 1 < str.length) {
        const c2 = str.charCodeAt(++i);
        c = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      } else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    bytes.push(0, 0, 0, 0);
    bytes.push((bitLen >>> 24) & 0xff, (bitLen >>> 16) & 0xff, (bitLen >>> 8) & 0xff, bitLen & 0xff);

    const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a,
        h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
    const w = new Array(64);
    for (let off = 0; off < bytes.length; off += 64) {
      for (let j = 0; j < 16; j++) {
        w[j] = ((bytes[off + j * 4] << 24) | (bytes[off + j * 4 + 1] << 16) |
                (bytes[off + j * 4 + 2] << 8) | bytes[off + j * 4 + 3]) >>> 0;
      }
      for (let j = 16; j < 64; j++) {
        const s0 = (rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3)) >>> 0;
        const s1 = (rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10)) >>> 0;
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let k = 0; k < 64; k++) {
        const S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
        const ch = ((e & f) ^ (~e & g)) >>> 0;
        const t1 = (h + S1 + ch + K[k] + w[k]) >>> 0;
        const S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
        const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    const hex = (x) => ('00000000' + x.toString(16)).slice(-8);
    return hex(h0) + hex(h1) + hex(h2) + hex(h3) + hex(h4) + hex(h5) + hex(h6) + hex(h7);
  }

  function passcodeDigest(passcode) {
    return sha256Hex(PASSCODE_SALT + String(passcode == null ? '' : passcode));
  }

  const ROLES = [
    { id: 'owner', label: 'Owner', icon: '👑', desc: 'Founder-owner of Painter Plus. Full control, and may change anyone\'s role.' },
    { id: 'head', label: 'Head', icon: '🎩', desc: 'Runs the crew day to day and may change anyone\'s role.' },
    { id: 'supervisor', label: 'Supervisor', icon: '🛡️', desc: 'Supervises site work, checks quality and signs off finished jobs.' },
    { id: 'painter', label: 'Painter', icon: '🎨', desc: 'Applies the paint, putty and finishes on site.' },
    { id: 'helper', label: 'Helper', icon: '🧰', desc: 'Assists the painter with surface preparation and materials.' }
  ];

  const ROLE_IDS = ROLES.map(r => r.id);
  // Roles that can open the role controls and change anyone's role.
  const MANAGER_ROLE_IDS = ['owner', 'head'];
  // The roster must always keep at least one of these, so it can never
  // end up without anyone able to run it.
  const LEAD_ROLE_IDS = ['owner', 'head'];

  // Shared contact defaults — the real business details.
  function contactDefaults() {
    return {
      phone: '+91 8825183628',
      email: 'gahonsh@gmail.com',
      address: 'Upar Balalong, Arki, Khunti, Jharkhand – 835225',
      note: 'Active since 2015 · 5-year warranty on every project · Free site inspection'
    };
  }

  function blankMember(role) {
    return Object.assign({
      id: '',
      name: '',
      role: role || 'painter',
      title: '',
      photo: '',
      tagline: '',
      bio: '',
      startYear: '',
      // Optional highlight chips. Left blank on purpose: the profile's real
      // numbers come from the work log (see js/gallery.js), not typed claims.
      stat1: '', stat1label: '',
      stat2: '', stat2label: '',
      stat3: '', stat3label: '',
      stat4: '', stat4label: '',
      quote: '',
      // Professional details a painter maintains about themselves. Kept as
      // text so they survive the account whitelist (which is text-only) and a
      // Supabase profile row; `projects` is the one structured field.
      skills: '',
      languages: '',
      serviceAreas: '',
      availability: '',
      certifications: '',
      tools: '',
      experience: '',
      projects: [],
      order: 99
    }, contactDefaults());
  }

  // A stored text field can hold a number, an object or an array in a
  // hand-edited or half-written store. `String({})` is the literal string
  // "[object Object]", which the profile then rendered in the tagline, bio,
  // quote and note. Treat a non-primitive as empty instead. For every valid
  // (string/number/boolean/null) input this is byte-identical to `String(v||'')`.
  function text(v) { return (v && typeof v === 'object') ? '' : String(v || ''); }

  const TEXT_KEYS = ['name', 'title', 'photo', 'tagline', 'bio', 'startYear',
    'stat1', 'stat1label', 'stat2', 'stat2label', 'stat3', 'stat3label',
    'stat4', 'stat4label', 'quote', 'phone', 'email', 'address', 'note',
    'skills', 'languages', 'serviceAreas', 'availability', 'certifications',
    'tools', 'experience'];

  // A project entry in a painter's history. `projects` can arrive as an array
  // (the roster) or as a JSON string (an account field / a hand-edited store),
  // and each entry is untrusted, so normalise both the list and its fields.
  const PROJECT_KEYS = ['name', 'client', 'role', 'location', 'year', 'area', 'finish', 'note'];
  function cleanProject(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    const out = {};
    PROJECT_KEYS.forEach((k) => { out[k] = text(p[k]); });
    return (out.name || out.location || out.note) ? out : null;
  }
  function cleanProjects(v) {
    let list = v;
    if (typeof v === 'string') {
      try { list = JSON.parse(v); } catch (e) { list = []; }
    }
    if (!Array.isArray(list)) return [];
    return list.map(cleanProject).filter(Boolean).slice(0, 80);
  }

  // The one place a raw stored member becomes a usable one. `id` and `role` are
  // left alone: an id feeds profile links and lookups (coercing an object id to
  // '' would make a corrupt member link to the founder's profile), and an
  // unknown role already falls back to "painter" via roleOf().
  function cleanMember(m) {
    const out = Object.assign(blankMember(m.role), m);
    TEXT_KEYS.forEach((k) => { out[k] = text(out[k]); });
    if (typeof out.id === 'number') out.id = String(out.id);
    out.projects = cleanProjects(out.projects);
    return out;
  }

  // The founding member gahonsh — starts as Head, and is the default
  // member shown on painter-profile.html when no member id is given.
  function ownerMember() {
    return Object.assign(blankMember('head'), {
      id: OWNER_ID,
      name: 'Gahonsh',
      role: 'head',
      title: 'Head & Founder — Painter Plus',
      startYear: '2015',
      tagline: 'Master painter crafting premium finishes across Jharkhand since 2015.',
      bio: 'A hands-on painting specialist with a decade of on-site experience. From precise surface preparation to the final flawless coat, every project is treated as a signature piece. The belief is simple: great paint is 70% preparation and 100% care.',
      quote: '“Paint is the first thing a room says about itself. I make sure it always says quality.”',
      skills: 'Interior painting, Exterior painting, Wall putty, Texture finishes, Colour consultation, Quality assurance',
      languages: 'Hindi, English, Nagpuri',
      serviceAreas: 'Khunti, Ranchi, Arki, Simdega, Gumla',
      availability: 'Mon–Sat · 9:00 am – 6:00 pm · Free site inspection',
      certifications: '5-year workmanship warranty on every project\nTrained in premium emulsion and texture systems',
      tools: 'Airless sprayer, Texture roller, Laser level, Moisture meter, Sanding machine',
      experience: 'Running Painter Plus since 2015 — residential and commercial painting across Jharkhand.\nLeads surface preparation, colour selection and the final quality walkthrough on every site.',
      projects: [
        { name: 'Warm Earth Villa', client: 'Private home', role: 'Lead painter', location: 'Ranchi', year: '2025', area: '3,200 sq ft', finish: 'Textured accent walls', note: 'Full interior repaint with putty, primer and two finish coats.' },
        { name: 'Retail Brand Space', client: 'Retail store', role: 'Supervisor', location: 'Khunti', year: '2024', area: '1,800 sq ft', finish: 'Satin emulsion', note: 'Tight five-day turnaround between fit-out and opening.' }
      ],
      order: 0
    });
  }

  // Verified Painter Plus crew. Locality is part of the display name where
  // needed to distinguish people with the same name; the legacy Sunil id is
  // deliberately retained so old work-log and gallery credits keep resolving.
  const UBL_ADDRESS = 'Upar Balalong, Arki, Khunti, Jharkhand – 835225';
  const HBL_ADDRESS = 'Heth Balalong, Arki, Khunti, Jharkhand – 835225';

  function crewMember(id, name, address, order) {
    const locality = address.indexOf('Heth Balalong') === 0 ? 'Heth Balalong' : 'Upar Balalong';
    return Object.assign(blankMember('painter'), {
      id: id,
      name: name,
      role: 'painter',
      title: 'Painter',
      address: address,
      serviceAreas: locality + ', Arki, Khunti, Jharkhand',
      order: order
    });
  }

  function sampleCrew() {
    return [
      crewMember('vikash', 'Vikash', UBL_ADDRESS, 1),
      crewMember('sunil', 'Sunil UBL', UBL_ADDRESS, 2),
      crewMember('rupesh', 'Rupesh', UBL_ADDRESS, 3),
      crewMember('mahadev', 'Mahadev', UBL_ADDRESS, 4),
      crewMember('bahadur', 'Bahadur', UBL_ADDRESS, 5),
      crewMember('gurucharan', 'Gurucharan', UBL_ADDRESS, 6),
      crewMember('sunil-hbl', 'Sunil HBL', HBL_ADDRESS, 7),
      crewMember('jaddu-hbl', 'Jaddu HBL', HBL_ADDRESS, 8),
      crewMember('abhishek-hbl', 'Abhishek HBL', HBL_ADDRESS, 9)
    ];
  }

  // Apply the roster update to browsers that already have a saved roster.
  // Preserve existing member ids, profile content, work-log references and
  // gallery keys. Only the old Sunil's display name/address are corrected.
  function migrateCrewLocations(source) {
    const members = source.map(cleanMember);
    let changed = false;
    const hblIds = ['sunil-hbl', 'jaddu-hbl', 'abhishek-hbl'];

    members.forEach((m) => {
      if (m.role === 'painter' && hblIds.indexOf(m.id) === -1 && m.address !== UBL_ADDRESS) {
        m.address = UBL_ADDRESS;
        if (!m.serviceAreas) m.serviceAreas = 'Upar Balalong, Arki, Khunti, Jharkhand';
        changed = true;
      }
    });

    let oldSunil = members.find((m) => m.id === 'sunil') ||
      members.find((m) => m.role === 'painter' && String(m.name).trim().toLowerCase() === 'sunil');
    if (!oldSunil) {
      oldSunil = crewMember('sunil', 'Sunil UBL', UBL_ADDRESS, 2);
      members.push(oldSunil);
      changed = true;
    } else {
      if (oldSunil.name !== 'Sunil UBL') { oldSunil.name = 'Sunil UBL'; changed = true; }
      if (oldSunil.address !== UBL_ADDRESS) { oldSunil.address = UBL_ADDRESS; changed = true; }
      if (!oldSunil.serviceAreas) { oldSunil.serviceAreas = 'Upar Balalong, Arki, Khunti, Jharkhand'; changed = true; }
    }

    const additions = [
      ['sunil-hbl', 'Sunil HBL', 'Sunil HBL', 7],
      ['jaddu-hbl', 'Jaddu HBL', 'Jaddu', 8],
      ['abhishek-hbl', 'Abhishek HBL', 'Abhishek', 9]
    ];
    additions.forEach(([id, name, legacyName, order]) => {
      let member = members.find((m) => m.id === id);
      if (!member && legacyName !== name) {
        member = members.find((m) => m.role === 'painter' &&
          String(m.name).trim().toLowerCase() === legacyName.toLowerCase());
      }
      if (!member) {
        members.push(crewMember(id, name, HBL_ADDRESS, order));
        changed = true;
        return;
      }
      if (member.name !== name) { member.name = name; changed = true; }
      if (member.address !== HBL_ADDRESS) { member.address = HBL_ADDRESS; changed = true; }
      if (!member.serviceAreas) { member.serviceAreas = 'Heth Balalong, Arki, Khunti, Jharkhand'; changed = true; }
    });

    if (changed) {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(members)); }
      catch { /* Keep the corrected in-memory roster if storage is unavailable. */ }
    }
    return members;
  }

  // Escapes text AND the quote characters, so it is safe in both text nodes
  // and quoted HTML attributes (names, ids and photo URLs are interpolated
  // into attributes on the team, profile and admin pages).
  // A stored object/array where text belongs must never render as the literal
  // "[object Object]" — drop it to an empty string instead.
  function textOf(s) { return (s == null || typeof s === 'object') ? '' : String(s); }

  function esc(s) {
    const d = document.createElement('div');
    d.textContent = textOf(s);
    return d.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function seedRoster() {
    const seeded = [ownerMember()].concat(sampleCrew());
    // Carry over any profile saved by the older single-profile admin editor.
    try {
      const legacy = JSON.parse(localStorage.getItem(LEGACY_PROFILE_KEY));
      if (legacy && typeof legacy === 'object') Object.assign(seeded[0], legacy, { id: OWNER_ID, role: 'head' });
    } catch { /* ignore malformed legacy data */ }
    // The legacy profile is as untrusted as the roster: a field saved as an
    // object/number would otherwise reach the page unnormalised (and render
    // "[object Object]" or crash a string method) on the very first visit.
    const clean = seeded.map(cleanMember);
    write(clean);
    return clean;
  }

  function read() {
    let stored;
    try { stored = JSON.parse(localStorage.getItem(STORE_KEY)); } catch { stored = null; }

    // A hand-edited roster can hold a null, a scalar or a bare array. Every
    // reader (list/get/head) does `m.role`, `m.name`, so drop anything that is
    // not a plain object before it can throw — and normalise the survivors so a
    // hostile object/array field is dropped rather than rendered as
    // "[object Object]".
    const valid = Array.isArray(stored)
      ? stored
        .filter(m => m && typeof m === 'object' && !Array.isArray(m))
        // An id is what profile links and lookups key on. A non-string/empty id
        // cannot address a profile (and `?id=` would fall back to the founder),
        // so drop that member rather than expose a misleading link.
        .filter(m => (typeof m.id === 'string' && m.id.trim()) || typeof m.id === 'number')
        .map(cleanMember)
      : [];
    // Migrate only the exact three fictitious starter profiles shipped by
    // older versions. Preserve every other member and any custom roster data.
    const oldStarter = [
      ['ramesh-kumar', 'Ramesh Kumar'],
      ['suresh-mahto', 'Suresh Mahto'],
      ['ajay-munda', 'Ajay Munda']
    ];
    const isOldStarterRoster = oldStarter.every(([id, name]) =>
      valid.some(m => m.id === id && m.name === name)
    );
    if (isOldStarterRoster) {
      const retained = valid.filter(m => !oldStarter.some(([id]) => m.id === id));
      const migrated = retained.concat(sampleCrew().map(cleanMember));
      if (write(migrated)) return migrated;
      return valid;
    }

    // An empty or wholly invalid store must not leave the site with no roster
    // at all: every public team/profile page would render nothing. Seed the
    // defaults just as a first visit does.
    if (!valid.length) return seedRoster();
    return migrateCrewLocations(valid);
  }

  function write(members) {
    let ok = true;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(members)); }
    catch { ok = false; }
    emit();
    return ok;
  }

  const STORAGE_ERROR = 'Could not save — this browser\'s storage is full or blocked. Your change was not stored.';

  function emit() {
    document.dispatchEvent(new CustomEvent('ppteam:change'));
  }

  function roleOf(id) {
    return ROLES.find(r => r.id === id) || ROLES.find(r => r.id === 'painter');
  }

  function roleRank(id) {
    const i = ROLE_IDS.indexOf(id);
    return i === -1 ? ROLE_IDS.length : i;
  }

  function list() {
    return read().slice().sort((a, b) => {
      const byRank = roleRank(a.role) - roleRank(b.role);
      if (byRank) return byRank;
      const byOrder = (a.order == null ? 99 : a.order) - (b.order == null ? 99 : b.order);
      return byOrder || String(a.name).localeCompare(String(b.name));
    });
  }

  function get(id) {
    return read().find(m => m.id === id) || null;
  }

  // The member who fronts the crew: the Owner if there is one, else the Head.
  function head() {
    const members = read();
    return members.find(m => m.role === 'owner') ||
           members.find(m => m.role === 'head') ||
           members[0];
  }

  function slugify(name, taken) {
    let base = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'member';
    let id = base;
    let n = 2;
    while (taken.indexOf(id) !== -1) { id = base + '-' + n; n++; }
    return id;
  }

  function save(member) {
    if (!member || typeof member !== 'object' || Array.isArray(member)) {
      return { ok: false, error: 'No member details were provided.' };
    }
    const members = read();
    const clean = cleanMember(member);
    if (clean.id && typeof clean.id !== 'string') return { ok: false, error: 'Invalid member id.' };
    if (!ROLE_IDS.includes(clean.role)) clean.role = 'painter';

    let idx = members.findIndex(m => m.id === clean.id);
    if (!clean.id) {
      clean.id = slugify(clean.name, members.map(m => m.id));
      idx = -1;
    }
    if (idx >= 0) {
      // never let the roster lose its last Owner/Head
      const wasLead = LEAD_ROLE_IDS.includes(members[idx].role);
      const staysLead = LEAD_ROLE_IDS.includes(clean.role);
      if (wasLead && !staysLead && countLeads(members) === 1) {
        return { ok: false, error: 'There must always be at least one Owner or Head. Promote someone else first.' };
      }
      members[idx] = clean;
    } else {
      members.push(clean);
    }
    if (!write(members)) return { ok: false, error: STORAGE_ERROR };
    return { ok: true, member: clean };
  }

  function setRole(id, roleId) {
    if (!ROLE_IDS.includes(roleId)) return { ok: false, error: 'Unknown role.' };
    const member = get(id);
    if (!member) return { ok: false, error: 'Member not found.' };
    member.role = roleId;
    return save(member);
  }

  // True when moving `id` to `roleId` would leave the roster without any
  // Owner or Head. The UI uses this to disable the option before saving.
  function wouldStrandLeads(id, roleId) {
    const members = read();
    const target = members.find(m => m.id === id);
    if (!target) return false;
    if (!LEAD_ROLE_IDS.includes(target.role)) return false;
    if (LEAD_ROLE_IDS.includes(roleId)) return false;
    return countLeads(members) === 1;
  }

  function remove(id) {
    const members = read();
    const target = members.find(m => m.id === id);
    if (!target) return { ok: false, error: 'Member not found.' };
    if (LEAD_ROLE_IDS.includes(target.role) && countLeads(members) === 1) {
      return { ok: false, error: 'The last Owner/Head cannot be removed. Promote someone else first.' };
    }
    if (!write(members.filter(m => m.id !== id))) return { ok: false, error: STORAGE_ERROR };
    // Gallery photos are keyed by member id. Dropping the member without them
    // left orphaned photos that could never be shown or deleted from the UI.
    try {
      if (window.PPGallery && typeof window.PPGallery.removeAll === 'function') window.PPGallery.removeAll(id);
    } catch { /* gallery module absent or storage blocked */ }
    return { ok: true };
  }

  function countLeads(members) {
    return (members || read()).filter(m => LEAD_ROLE_IDS.includes(m.role)).length;
  }

  // Kept for callers that only care about the Head role.
  function countHeads(members) {
    return (members || read()).filter(m => m.role === 'head').length;
  }

  // ----- Head session (the passcode gate shared with admin.html) -----
  function isActingHead() {
    try { return !!sessionStorage.getItem(SESSION_KEY); } catch { return false; }
  }

  // How the staff session was opened: 'passcode' (the legacy gate) or
  // 'account' (a signed-in Admin/Head). An account session must die with the
  // account, so a sign-out cannot leave the panel open for the next visitor.
  function sessionKind() {
    try {
      const v = sessionStorage.getItem(SESSION_KEY);
      return v === 'account' ? 'account' : (v ? 'passcode' : '');
    } catch { return ''; }
  }

  function unlockHead(passcode) {
    // Compare digests, not the raw passcode, so the plaintext is never in the
    // served file. A constant-time-ish compare is unnecessary here: the gate is
    // client-side only and the digest itself is public.
    if (passcodeDigest(passcode) !== PASSCODE_SHA256) return false;
    try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* blocked */ }
    return true;
  }

  // Open the staff session after a real account has already been authorised.
  // PPAuth is the gate here: this must only be called once an active Admin/Head
  // has been confirmed. Passing the stored digest to unlockHead() cannot work
  // (it is hashed again), which left the role controls hidden for a signed-in
  // Admin even though the panel had opened.
  function unlockSession() {
    try { sessionStorage.setItem(SESSION_KEY, 'account'); } catch { /* blocked */ }
  }

  function lockHead() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch { /* blocked */ }
  }

  // True when the signed-in member's own role allows changing roles.
  // Used by the UI to decide whether to offer the role controls.
  function isManager(id) {
    if (!isActingHead()) return false;
    const me = id ? get(id) : head();
    return !!me && MANAGER_ROLE_IDS.includes(me.role);
  }

  // ----- Crew self-service ("this is me") -----
  // A painter can edit their own profile from their phone, but ONLY after
  // entering the staff passcode — the same gate as the admin/worklog/ERP pages.
  // There is no anonymous path: a random visitor viewing the public team or
  // profile pages cannot edit anyone's details or add/remove gallery photos.
  // `isMe` is true for the member who unlocked with the passcode, or for any
  // member while an Owner/Head session is active.
  function claim(id, passcode) {
    if (!id || !get(id)) return false;
    // Entering the passcode is what authorises the edit; it also opens the
    // Owner/Head session so the rest of the staff UI behaves consistently.
    if (!unlockHead(passcode)) return false;
    try { sessionStorage.setItem(CLAIM_KEY, String(id)); } catch { /* blocked */ }
    emit();
    return true;
  }
  function unclaim() {
    try { sessionStorage.removeItem(CLAIM_KEY); } catch { /* blocked */ }
    emit();
  }
  function claimedId() {
    try { return sessionStorage.getItem(CLAIM_KEY) || ''; } catch { return ''; }
  }
  function isMe(id) {
    if (!id) return false;
    if (!isActingHead()) return false;
    if (isManager()) return true;
    return claimedId() === id;
  }

  function memberFromQuery() {
    const id = new URLSearchParams(window.location.search).get('id');
    return id ? get(id) : head();
  }

  function roleBadge(member, extraClass) {
    const r = roleOf(member && member.role);
    return '<span class="role-badge role-' + esc(r.id) + (extraClass ? ' ' + extraClass : '') + '">' +
      r.icon + ' ' + esc(r.label) + '</span>';
  }

  function roleOptions(selected) {
    return ROLES.map(r =>
      '<option value="' + r.id + '"' + (r.id === selected ? ' selected' : '') + '>' + r.icon + ' ' + r.label + '</option>'
    ).join('');
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }

  window.PPTeam = {
    STORE_KEY, LEGACY_PROFILE_KEY, SESSION_KEY, CLAIM_KEY, OWNER_ID, STORAGE_ERROR,
    PASSCODE_SHA256, passcodeDigest,
    ROLES, ROLE_IDS, MANAGER_ROLE_IDS, LEAD_ROLE_IDS,
    roleOf, roleRank, list, get, head, save, setRole, remove,
    countLeads, countHeads, wouldStrandLeads,
    isActingHead, sessionKind, isManager, unlockHead, unlockSession, lockHead,
    claim, unclaim, claimedId, isMe,
    memberFromQuery, roleBadge, roleOptions, initials, blankMember, cleanMember, text,
    ownerDefaults: ownerMember, esc
  };

  window.addEventListener('storage', (e) => { if (e.key === STORE_KEY) emit(); });
})();
