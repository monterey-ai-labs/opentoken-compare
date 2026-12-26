"use strict";
const $ = (s) => document.querySelector(s);
const el = (tag, content) => {
  const node = document.createElement(tag);
  if (content != null) node.textContent = content;
  return node;
};
function readTasks() {
  try {
    const data = JSON.parse($("#payload").textContent);
    if (Array.isArray(data)) return data;
  } catch {
    // A damaged file should show the same guidance as an incomplete pair.
  }
  return [];
}
const tasks = readTasks();
const pretty = (n) => n.toLocaleString("en-US");
const narrow = matchMedia("(max-width: 740px)");
const copyHint = $("#status").textContent;
let active,
  copyRevision = 0;

// The CLI's three archived examples include receipts. Personal files are
// always one pair, with either two PNGs or two HTML documents, never both.
const reviewed = tasks.length === 3;
const images = !reviewed && tasks[0]?.versions?.[0]?.image != null;
function validPair(pair) {
  return (
    typeof pair?.task === "string" &&
    Array.isArray(pair.versions) &&
    pair.versions.length === 2 &&
    pair.versions.every((v) => {
      if (typeof v?.label !== "string") return false;
      if (images)
        return (
          !("html" in v) &&
          typeof v.image === "string" &&
          /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(v.image)
        );
      return (
        !("image" in v) &&
        typeof v.html === "string" &&
        (!reviewed || Number.isSafeInteger(v.r?.total))
      );
    })
  );
}
const states = [];
function switchTo(i) {
  const examples = $("#examples");
  const old = examples.querySelector(".show");
  const position = old && [old.scrollLeft, old.scrollTop];
  states[active].tab = i;
  for (const [j, frame] of Array.from(examples.children).entries()) {
    frame.classList.toggle("show", i === j);
    const button = $("#tabs").children[j];
    button.disabled = !narrow.matches;
    if (narrow.matches) button.setAttribute("aria-pressed", i === j);
    else button.removeAttribute("aria-pressed");
  }
  // Let reviewers compare the same detail at actual size on a phone.
  if (position && narrow.matches && examples.classList.contains("actual"))
    examples.children[i].scrollTo(...position);
}

function choose(i) {
  active = i;
  $("#task").textContent = tasks[i].task;
  $("#task").hidden = tasks[i].task.trim() === $("h1").textContent;
  for (const [j, button] of Array.from($("nav").children).entries())
    button.setAttribute("aria-current", i === j);
  if (reviewed) return play();
  document.body.classList.add("ready");
  $("#consent").hidden = false;
  if (images) {
    $("#warning").hidden = true;
    $("#play").textContent = "View screenshots";
  }
}

function screenshot(data, title) {
  const screen = el("div");
  screen.className = "screen";
  const image = el("img");
  image.alt = title;
  image.onerror = () =>
    screen.replaceChildren(
      el("p", "Unable to display " + title + ". Ask for a new file."),
    );
  image.src = data;
  screen.append(image);
  return screen;
}
function preview(html, title) {
  const frame = el("iframe");
  frame.setAttribute("sandbox", "allow-scripts");
  frame.referrerPolicy = "no-referrer";
  frame.title = title;
  frame.srcdoc = html;
  return frame;
}

function play() {
  const { versions } = tasks[active];
  const { flip, answer, tab } = states[active];
  const examples = $("#examples");
  $("#tabs").replaceChildren();
  examples.replaceChildren();
  examples.className =
    "split " + (reviewed ? ["golf", "time", "sort"][active] : "personal");
  for (let i = 0; i < 2; i++) {
    const button = el("button", "Version " + "AB"[i]);
    button.onclick = () => switchTo(i);
    $("#tabs").append(button);
    const v = versions[flip ^ i];
    examples.append(
      images
        ? screenshot(v.image, button.textContent)
        : preview(v.html, button.textContent),
    );
  }
  document.body.classList.remove("ready");
  $("#consent").hidden = true;
  $("#zoom").hidden = !images;
  $("#experiment").hidden = false;
  switchTo(tab);
  $("#result").hidden = answer == null;
  $("#choice").hidden = answer != null;
  if (answer != null) reveal(answer, false);
}

function reveal(pick, focus = true) {
  states[active].answer = pick;
  const { versions } = tasks[active];
  const { flip } = states[active];
  const [a, b] = versions;
  $("#choice").hidden = true;
  $("#result").hidden = false;
  const heading = $("#verdict h2");
  heading.textContent = [
    "You chose A",
    "You chose B",
    "You called a tie",
    "You chose neither",
    "Both versions",
  ][pick];
  $("#numbers").replaceChildren();
  for (let i = 0; i < 2; i++) {
    const { label, total, r, duration } = versions[i ^ flip];
    const card = el("article");
    if (pick === i) card.className = "picked";
    card.append(el("h3", "AB"[i] + " · " + label));
    if (reviewed || Number.isSafeInteger(total))
      card.append(el("strong", pretty(reviewed ? r.total : total) + " tokens"));
    if (reviewed) {
      card.append(
        el(
          "p",
          pretty(r.input) +
            " new input · " +
            pretty(r.read) +
            " cached input · " +
            pretty(r.output) +
            " output",
        ),
        el(
          "small",
          pretty(r.input + r.output) +
            " excluding cached input · " +
            Math.round(duration / 1000) +
            "s",
        ),
      );
    }
    $("#numbers").append(card);
  }
  const detail = $("#detail");
  const more = $("#result details");
  more.hidden = !reviewed;
  more.open = false;
  if (reviewed) {
    const delta = b.r.total - a.r.total,
      cached = b.r.read - a.r.read;
    detail.textContent =
      "Cached input accounts for " +
      ((100 * cached) / delta).toFixed(1) +
      "% of the gap (" +
      pretty(cached) +
      " of " +
      pretty(delta) +
      " extra tokens). Your plan can price different types of tokens differently.";
    more.querySelector("p").textContent = a.brief;
    more.lastElementChild.textContent =
      "Both used " +
      a.model +
      " with a " +
      pretty(a.budget) +
      " token target. One returned a single answer at low effort. The other could edit and check a file. Tools, settings and output instructions differed. Each setup ran once for this task.";
  } else
    detail.textContent = versions.some((v) => Number.isSafeInteger(v.total))
      ? "Token totals were supplied by the person who made this comparison."
      : "";
  $("#note").value = states[active].note;
  clearCopy();
  if (focus) {
    heading.focus({ preventScroll: true });
    $("#result").scrollIntoView({ block: "nearest" });
  }
}

function clearCopy() {
  copyRevision++;
  $("#status").textContent = copyHint;
  $("#fallback").hidden = true;
  $("#manual").value = "";
}
async function copy() {
  const { answer, flip, note } = states[active];
  if (answer == null) return;
  const { task, versions } = tasks[active];
  // Another copy of this file may show the opposite order. Use the
  // original label in feedback, never a local letter or a filename.
  const decision =
    answer < 2
      ? "I’d keep “" + versions[answer ^ flip].label + "”."
      : ["It’s a tie.", "I’d keep neither.", "I didn’t choose a version."][
          answer - 2
        ];
  const text =
    "Task — " +
    task +
    "\n" +
    decision +
    (note.trim() ? "\n\n" + note.trim() : "");
  const revision = ++copyRevision;
  try {
    await navigator.clipboard.writeText(text);
    if (revision !== copyRevision) return;
    $("#fallback").hidden = true;
    $("#status").textContent = "Copied. Paste it into a message.";
  } catch {
    if (revision !== copyRevision) return;
    $("#status").textContent = "Automatic copying is unavailable.";
    $("#fallback").hidden = false;
    const field = $("#manual");
    field.value = text;
    field.focus();
    field.select();
    field.setSelectionRange(0, text.length);
  }
}

function start() {
  if ((!reviewed && tasks.length !== 1) || !tasks.every(validPair)) {
    $("h1").textContent = "This comparison is incomplete";
    $("#task").textContent =
      "Ask for a new file with two screenshots or two HTML pages.";
    return;
  }
  tasks.forEach(({ name }, i) => {
    states.push({
      flip: crypto.getRandomValues(new Uint8Array(1))[0] % 2,
      tab: 0,
      note: "",
    });
    if (!reviewed) return;
    const button = el("button", name);
    button.onclick = () => {
      if (i !== active) choose(i);
    };
    $("nav").append(button);
  });
  $("nav").hidden = !reviewed;
  $("#play").onclick = () => {
    play();
    $("#lead").scrollIntoView({ block: "nearest" });
    if (narrow.matches) $("#tabs button").focus({ preventScroll: true });
  };
  narrow.addEventListener("change", () => {
    if (!$("#experiment").hidden) switchTo(states[active].tab);
  });
  $("#zoom").onclick = () => {
    const actual = $("#examples").classList.toggle("actual");
    $("#zoom").textContent = actual ? "Fit" : "Actual size";
    for (const screen of $("#examples").children) {
      screen.tabIndex = actual ? 0 : -1;
      if (!actual) screen.scrollTo(0, 0);
    }
  };
  Array.from($("#vote").children).forEach(
    (b, i) => (b.onclick = () => reveal(i)),
  );
  $("#skip").onclick = () => reveal(4);
  $("#reset").onclick = () => {
    delete states[active].answer;
    states[active].note = "";
    clearCopy();
    $("#result").hidden = true;
    $("#choice").hidden = false;
    $("#vote button").focus();
  };
  $("#note").oninput = () => {
    states[active].note = $("#note").value;
    clearCopy();
  };
  $("#copy").onclick = copy;
  choose(0);
}
start();
