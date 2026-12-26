"use strict";
const $ = (s) => document.querySelector(s);
const el = (tag, content) => {
  const node = document.createElement(tag);
  if (content != null) node.textContent = content;
  return node;
};
const tasks = JSON.parse($("#payload").textContent);
const pretty = (n) => n.toLocaleString("en-US");
let active;
const reviewed = tasks.length === 3;
const states = tasks.map(() => ({
  flip: crypto.getRandomValues(new Uint8Array(1))[0] % 2,
}));
function switchTo(i) {
  for (const [j, frame] of Array.from($("#examples").children).entries()) {
    frame.classList.toggle("show", i === j);
    $("#tabs").children[j].setAttribute("aria-pressed", i === j);
  }
}
function choose(i) {
  active = i;
  const pair = tasks[i];
  $("#task").textContent = pair.task;
  for (const [j, button] of Array.from($("nav").children).entries())
    button.setAttribute("aria-current", i === j);
  $("#consent").hidden = reviewed;
  $("#experiment").hidden = !reviewed;
  if (reviewed) play();
}

function play() {
  const { versions } = tasks[active];
  const { flip, answer } = states[active];
  $("#tabs").replaceChildren();
  $("#examples").replaceChildren();
  $("#examples").className = "split " + ["golf", "time", "sort"][active];
  for (let i = 0; i < 2; i++) {
    const tab = el("button", "Version " + "AB"[i]);
    tab.onclick = () => switchTo(i);
    $("#tabs").append(tab);
    const frame = el("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.referrerPolicy = "no-referrer";
    frame.title = tab.textContent;
    frame.srcdoc = versions[flip ^ i].html;
    $("#examples").append(frame);
  }
  $("#consent").hidden = true;
  $("#experiment").hidden = false;
  switchTo(0);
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
    if (r || total)
      card.append(el("strong", pretty(r?.total ?? total) + " tokens"));
    if (r) {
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
      );
      card.append(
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
    detail.textContent = a.total
      ? "Token totals were supplied by the person who made this comparison."
      : "";
  if (focus) {
    heading.focus({ preventScroll: true });
    $("#result").scrollIntoView({ block: "nearest" });
  }
}
if (reviewed)
  tasks.forEach(({ name }, i) => {
    const button = el("button", name);
    button.onclick = () => {
      if (i !== active) choose(i);
    };
    $("nav").append(button);
  });
$("#play").onclick = play;
Array.from($("#vote").children).forEach(
  (b, i) => (b.onclick = () => reveal(i)),
);
$("#skip").onclick = () => reveal(4);
$("#reset").onclick = () => {
  delete states[active].answer;
  $("#result").hidden = true;
  $("#choice").hidden = false;
  $("#vote button").focus();
};
choose(0);
