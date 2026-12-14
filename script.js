const $ = s => document.querySelector(s), app = $('#app');
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* Sound (generated, works offline) */
let audio, sound = true;
function beep(notes, type = 'triangle', gap = .1) {
  if (!sound) return;
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  audio.resume();
  notes.forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * gap;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .25);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .25);
  });
}
const sfx = { good: () => beep([520, 780]), bad: () => beep([180, 110], 'sawtooth'), door: () => beep([90, 70, 60], 'square'),
  unlock: () => beep([392, 523, 659, 784]), win: () => beep([523, 659, 784, 1046, 784, 1046, 1318], 'triangle', .16), tick: () => beep([900], 'sine') };

/* All content comes from Java Module 5 */
const ROOMS = [
  { name: 'Enum Signal Decoder', icon: '📡', help: 'Restore the corrupted signal to activate the security console.' },
  { name: 'The Wrapper Factory', icon: '⚙', help: 'Repair the machine. Drag each part into place (or click it, then click a slot).' },
  { name: 'Memory Maze', icon: '◈', help: 'Flip two cards. Match each term with its meaning.' },
  { name: 'Generic Code Lab', icon: '⎔', help: 'Complete the generic code machine. Drag (or click) an answer into each slot.' },
  { name: 'Final Firewall', icon: '⛨', help: 'Break all five shields, in any order, to expose the core. Take your time.' }
];
let done, scores, room, q, earned, hinted, busy, gen = 0;
const reset = () => { done = [0, 0, 0, 0, 0]; scores = [0, 0, 0, 0, 0]; };
const total = () => scores.reduce((a, b) => a + b, 0);
/* Timeouts are ignored if the player has left the screen */
function later(fn, ms) { const g = gen; setTimeout(() => g === gen && fn(), ms); }

function show(html, inRoom) {
  gen++; busy = false;
  app.className = ''; app.innerHTML = html;
  $('#back').hidden = !inRoom;
  $('#score').textContent = 'Score: ' + (total() + (inRoom ? earned : 0));
}
function transition(fn) {
  gen++; busy = true; sfx.door();
  $('#shutter').className = 'shut';
  later(() => { fn(); $('#shutter').className = ''; }, 550);
}
const door = (i, icon, label) => `<div class="frame"><div class="door"><b>${label}</b><span class="icon">${icon}</span><span>▮▮▮</span></div></div>`;

function home() {
  reset();
  show(`<div class="home r3"><h1>ESCAPE THE CODE ROOM</h1><p>Five Rooms. Five Challenges. One Way Out.</p>${door(0, '⏻', 'ENTRY')}<button class="btn" id="start">START MISSION</button></div>`);
  $('#start').onclick = () => {
    if (busy) return; busy = true; sfx.door();
    $('.home').classList.add('swing'); later(() => transition(corridor), 900);
  };
}
function corridor() {
  show(`<h2>Choose your door</h2><div class="corridor">${ROOMS.map((r, i) => {
    const locked = i && !done[i - 1];
    return `<button class="room r${i} ${locked ? 'locked' : ''} ${done[i] ? 'done' : ''}">${door(i, done[i] ? '✔' : r.icon, 'ROOM 0' + (i + 1))}<p><b>${r.name}</b><br>${done[i] ? '✅ Completed' : locked ? '🔒 Locked' : '🔓 Unlocked'}</p></button>`;
  }).join('')}</div>`);
  app.querySelectorAll('.room').forEach((b, i) => b.onclick = () => {
    if (busy || done[i] || (i && !done[i - 1])) return;
    busy = true; sfx.door(); b.classList.add('swing');
    later(() => transition(() => enter(i)), 900);
  });
}
function enter(i) {
  room = i; q = 0; earned = 0;
  [decode, factory, memory, lab, firewall][i]();
}
function frame(progress, body, hint) {
  hinted = false;
  show(`<section class="panel"><h2>Room 0${room + 1}: ${ROOMS[room].name}</h2><p>${ROOMS[room].help}</p><p><b>${progress}</b></p>${body}<button class="btn" id="hint">💡 Hint (half points)</button><p class="msg" aria-live="polite"></p></section>`, true);
  app.className = 'r' + room;
  $('#hint').onclick = () => { hinted = true; say('Hint: ' + hint); };
}
const say = t => $('.msg').textContent = t;
function flash(ok, text) {
  const p = $('.panel');
  p.classList.remove('good', 'bad'); app.classList.remove('good', 'bad'); void p.offsetWidth;
  p.classList.add(ok ? 'good' : 'bad'); app.classList.add(ok ? 'good' : 'bad');
  say(text); ok ? sfx.good() : sfx.bad();
}
function award(points) {
  earned += hinted ? points / 2 : points;
  $('#score').textContent = 'Score: ' + (total() + earned);
}

/* A solved step shows its explanation and waits, so students can read it */
function solved(points, why, next) {
  busy = true; award(points); flash(true, '✔ ' + why); $('#hint').hidden = true;
  button('Continue', next);
}
function button(label, fn) {
  const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; b.onclick = fn;
  $('.msg').after(b);
}
const code = t => `<pre>${t.replace(/</g, '&lt;')}</pre>`;
const buttons = list => `<div class="opts">${list.map(t => `<button class="btn opt">${t}</button>`).join('')}</div>`;

/* Click-to-answer: order of presses must match "answer" */
function press(answer, why, next, onStep) {
  let at = 0, missed = false;
  app.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    if (busy) return;
    if (b.textContent !== answer[at]) { missed = true; return flash(false, '⚡ Signal fault! Try again.'); }
    b.classList.add('lit'); if (onStep) { b.disabled = true; onStep(); }
    if (++at === answer.length) solved(missed ? 0 : 10, why, next); else { sfx.good(); say('Signal locked. Next value?'); }
  });
}

/* Drag or click parts into labelled slots. slots = [[label, correct part]] */
function machine(slots, parts, why, next) {
  let picked = null, filled = 0, missed = false;
  $('#machine').innerHTML = `<div class="belt">${shuffle(parts).map(p => `<button class="btn chip" draggable="true">${p}</button>`).join('')}</div><div class="slots">${slots.map(([label]) => `<button class="slot"><b>${label}</b><span>Drop here</span></button>`).join('')}</div>`;
  const chips = [...app.querySelectorAll('.chip')];
  const pick = c => { picked = c; chips.forEach(x => x.classList.toggle('lit', x === c)); };
  chips.forEach(c => { c.onclick = () => !busy && pick(c); c.ondragstart = e => { pick(c); e.dataTransfer.setData('text/plain', c.textContent); }; });
  app.querySelectorAll('.slot').forEach((el, i) => {
    const place = () => {
      if (busy || !picked || el.classList.contains('full')) return;
      if (picked.textContent !== slots[i][1]) { missed = true; pick(null); return flash(false, '✖ The machine jams. Try another match.'); }
      el.classList.add('full'); el.querySelector('span').textContent = slots[i][1]; picked.remove(); pick(null);
      if (++filled === slots.length) solved(missed ? 0 : 10, why, next); else { sfx.good(); say('Part fitted!'); }
    };
    el.onclick = place;
    el.ondragover = e => e.preventDefault();
    el.ondrop = e => { e.preventDefault(); place(); };
  });
}

/* Room 1 */
function decode(step = 0) {
  const lamps = n => `<div class="lamps">${[0, 1, 2, 3, 4].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;
  const E = 'enum Apple { Jonathan, RedDel, Winesap }';
  const light = () => app.querySelector('.lamps i:not(.on)').classList.add('on');
  const S = [
    ['Restore the original enum sequence.', E, ['Winesap', 'Jonathan', 'RedDel'], ['Jonathan', 'RedDel', 'Winesap'], 'Read the enum list from left to right.', 'The enum lists Jonathan, RedDel, Winesap in that order.'],
    ['Decode the command: which value is stored in ap?', E + '\n\nApple ap = Apple.valueOf("Winesap");', ['RedDel', 'Winesap', 'Jonathan'], ['Winesap'], 'Look at the text inside the quotes.', 'valueOf("Winesap") turns the text into the enum value Winesap.'],
    ['Activate the switch: which case runs?', E + '\n\nApple ap = Apple.RedDel;\nswitch (ap) {\n  case Jonathan:\n    System.out.println("Jonathan"); break;\n  case RedDel:\n    System.out.println("Red Delicious"); break;\n  case Winesap:\n    System.out.println("Winesap"); break;\n}', ['Jonathan', 'RedDel', 'Winesap'], ['RedDel'], 'The switch checks the value held by ap.', 'ap is Apple.RedDel, so case RedDel prints Red Delicious.']];
  const [text, src, opts, answer, hint, why] = S[step];
  frame(`Challenge ${step + 1} of 3`, `${lamps(step ? step + 2 : 0)}<h3>${text}</h3>${code(src)}${buttons(opts)}`, hint);
  press(answer, why + (step === 2 ? ' Security console activated!' : ''), () => step < 2 ? decode(step + 1) : complete(), step ? null : light);
  if (step) app.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => b.textContent === answer[0] && light(), { once: true }));
}

/* Room 2 */
function factory(step = 0) {
  const next = () => step < 2 ? factory(step + 1) : complete();
  const top = `Challenge ${step + 1} of 3`;
  if (step === 0) {
    frame(top, '<h3>Box the values</h3><div id="machine"></div>', 'Integer is for int, Double for double, Character for char, Boolean for true or false.');
    machine([['Integer', '100'], ['Double', '55.5'], ['Character', "'x'"], ['Boolean', 'true']], ['100', '55.5', "'x'", 'true'], 'Each primitive value has its own wrapper class.', next);
  } else if (step === 1) {
    frame(top, `<h3>Complete the machine</h3>${code('Integer iOb = Integer.valueOf(100);\nint i = iOb.intValue();')}<div id="machine"></div>`, 'Boxing puts the value in. Unboxing takes it out.');
    machine([['Boxing method', 'valueOf()'], ['Unboxing method', 'intValue()']], ['valueOf()', 'intValue()'], 'valueOf() puts 100 in the box and intValue() takes it out.', next);
  } else {
    frame(top, `<h3>What happens automatically?</h3>${code('Integer iOb = 100;\nint i = iOb;')}${buttons(shuffle(['Autoboxing followed by unboxing', 'Only boxing', 'Only unboxing']))}`, 'Look at both lines.');
    press(['Autoboxing followed by unboxing'], 'Line 1 boxes 100 into an Integer; line 2 unboxes it into an int.', next);
  }
}

/* Room 3 */
const PAIRS = [['intValue()', 'Extracts an int value'], ['doubleValue()', 'Extracts a double value'], ['Character', 'Wrapper for char'], ['Boolean', 'Wrapper for true or false'], ['Integer', 'Wrapper for int'], ['Generics', 'Allow one class to work with different types']];
function memory() {
  const cards = shuffle(PAIRS.flatMap((p, id) => p.map(text => ({ id, text }))));
  frame('Pairs matched: <span id="found">0</span> of 6', `<div class="cards">${cards.map(() => '<button class="card" aria-label="Hidden card"><span>◈</span><span></span></button>').join('')}</div>`, 'Method names ending in Value() take a value out of a wrapper.');
  let first = null, found = 0;
  app.querySelectorAll('.card').forEach((el, i) => {
    el.lastChild.textContent = cards[i].text;
    el.onclick = () => {
      if (busy || el.classList.contains('flip')) return;
      el.classList.add('flip'); el.setAttribute('aria-label', cards[i].text); sfx.tick();
      if (!first) { first = { el, id: cards[i].id }; return; }
      const a = first; first = null;
      if (a.id === cards[i].id) {
        a.el.classList.add('match'); el.classList.add('match'); award(10);
        const [term, meaning] = PAIRS[a.id];
        flash(true, `✔ ${term}: ${meaning}.`); $('#found').textContent = ++found;
        if (found === PAIRS.length) { busy = true; $('#hint').hidden = true; button('Continue', complete); }
      } else {
        busy = true; flash(false, '✖ Not a pair.');
        later(() => { [a.el, el].forEach(c => { c.classList.remove('flip'); c.setAttribute('aria-label', 'Hidden card'); }); busy = false; }, 1100);
      }
    };
  });
}

/* Room 4 */
function lab(step = 0) {
  const S = [
    ['What does T represent?', 'class Gen<T> {\n    T ob;\n}', [['T is', 'A type parameter']], ['A type parameter', 'An object', 'A method'], 'T is a blank space filled in later.', 'T is a type parameter: a placeholder for a real type.'],
    ['Which type does T become?', 'Gen<Integer> i = new Gen<Integer>(88);', [['T =', 'Integer']], ['Integer', 'String', 'int'], 'Read inside the angle brackets.', 'In Gen<Integer>, T becomes Integer. A type argument must be a class, not int.'],
    ['Match both type parameters.', 'class TwoGen<T, V> { ... }\n\nTwoGen<Integer, String> g =\n  new TwoGen<Integer, String>(88, "Hi");', [['T', 'Integer'], ['V', 'String']], ['Integer', 'String'], 'The order inside < > matters.', 'Types are assigned in order: T is Integer and V is String.']];
  const [text, src, slots, parts, hint, why] = S[step];
  frame(`Challenge ${step + 1} of 3`, `<h3>${text}</h3>${code(src)}<div id="machine"></div>`, hint);
  machine(slots, parts, why, () => step < 2 ? lab(step + 1) : complete());
}

/* Room 5: [style, question, code, options (first is correct), hint, explanation] */
const FINAL = [
  ['Predict the output', 'What is the second line printed?', 'Integer iOb = 100;\n++iOb;\nint i = iOb + (iOb / 3);\nSystem.out.println(iOb);\nSystem.out.println(i);', ['134', '133', '101', '133.67'], 'iOb becomes 101 first. int division drops the fraction.', 'Java unboxes iOb: 101 + (101 / 3) = 101 + 33 = 134.'],
  ['True or False', 'Calling m(100) boxes 100, and "return v" unboxes it.', 'static int m(Integer v) {\n  return v;\n}', ['True', 'False'], 'Compare the parameter type with the return type.', 'm wants an Integer, so 100 is boxed. It returns int, so v is unboxed.'],
  ['Select the correct method', 'Which method gives all the names in enum Apple?', '', ['values()', 'valueOf()', 'intValue()', 'charValue()'], 'The name is plural.', 'values() gives every enum constant in the list.'],
  ['Identify the wrapper', 'Which wrapper type fills the blank?', '______ b = true;\nif (b) System.out.println("b is true");', ['Boolean', 'Character', 'Integer', 'Double'], 'It holds true or false.', 'A Boolean is unboxed automatically inside an if condition.'],
  ['Identify the generic type', 'What is T for the object d?', 'Box<Double> d = new Box<Double>(3.5);', ['Double', 'Box', 'String', 'double'], 'A type argument must be a class.', 'T is the class Double; the value 3.5 is autoboxed.']];
/* Core Breach: pick any shield, fire the right answer at it. No timer, no restart. */
function firewall(broken = []) {
  const left = 5 - broken.length;
  frame(`Shields destroyed: ${broken.length} of 5`, `<div class="arena">${FINAL.map((f, i) => `<button class="node n${i} ${broken.includes(i) ? 'broken' : ''}" ${broken.includes(i) ? 'disabled' : ''}>${broken.includes(i) ? '💥' : '🛡'}<small>${f[0]}</small></button>`).join('')}<div class="core ${left ? '' : 'blown'}">${left ? '🔒' : '🔓'}</div></div>`, '');
  $('#hint').hidden = true;
  if (!left) { busy = true; say('The core is exposed!'); return button('ESCAPE', complete); }
  app.querySelectorAll('.node').forEach((b, i) => b.onclick = () => !busy && breach(i, broken));
}
function breach(i, broken) {
  const [style, text, src, opts, hint, why] = FINAL[i];
  const choices = opts.length === 2 ? opts : shuffle(opts);
  let missed = false;
  frame(`${style}: fire the correct energy orb`, `<h3>${text}</h3>${src ? code(src) : ''}<div class="orbs">${choices.map(c => `<button class="opt orb">${c}</button>`).join('')}</div>`, hint);
  app.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    if (busy) return;
    if (b.textContent !== opts[0]) {
      missed = true; b.disabled = true; b.classList.add('dud');
      return flash(false, '✖ The shield reflected that shot. Try another orb.');
    }
    b.classList.add('lit', 'fire'); beep([1200, 600, 200], 'sawtooth', .07);
    solved(missed ? 0 : 10, why, () => firewall([...broken, i]));
  });
}

function celebrate(n) {
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i'); s.className = 'spark';
    s.style.cssText = `left:${Math.random() * 100}vw;background:hsl(${Math.random() * 360} 100% 60%);animation-delay:${Math.random() * 1.5}s`;
    document.body.append(s); setTimeout(() => s.remove(), 4600);
  }
}
function complete() {
  done[room] = 1; scores[room] = earned; sfx.unlock();
  if (room < 4) {
    show(`<div class="home r${room}"><h2>🔓 Room 0${room + 1} complete! +${scores[room]} points</h2>${door(room, ROOMS[room].icon, 'EXIT')}</div>`);
    later(() => { $('.home').classList.add('swing'); sfx.door(); }, 200);
    later(() => transition(corridor), 1800);
  } else {
    const wall = document.createElement('div'); wall.className = 'firewall';
    document.body.append(wall); setTimeout(() => wall.remove(), 2000);
    gen++; busy = true; $("#back").hidden = true; later(victory, 1000);
  }
}
function victory() {
  show(`<div class="home r3"><h1>MISSION COMPLETED!</h1><h2>YOU ESCAPED THE CODE ROOM!</h2>${door(0, '★', 'EXIT')}<p>Total score: <b>${total()}</b> of 200<br>Rooms completed: <b>${done.filter(Boolean).length} of 5</b></p><button class="btn" id="again">PLAY AGAIN</button></div>`);
  later(() => { $('.home').classList.add('swing'); sfx.win(); celebrate(90); }, 400);
  $('#again').onclick = () => transition(home);
}

$('#back').onclick = () => transition(corridor);
$('#sound').onclick = e => { sound = !sound; e.target.textContent = 'Sound: ' + (sound ? 'ON' : 'OFF'); sfx.tick(); };
home();
