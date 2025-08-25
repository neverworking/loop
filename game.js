// Escape the Loop — MVP (3 levels)
// No frameworks. Fully client-side. Responsive and accessible.

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const state = {
  guideOn: true,
  level: 1,
  loopTime: 60,
  timer: 60,
  ticking: null,
  inventory: new Set(), // persistent across loops inside a level
  notes: [],
  bestMs: localStorage.getItem("etloop_bestMs") ? Number(localStorage.getItem("etloop_bestMs")) : null,
  levelStartMs: null,
  levelSolved: false,
  // level-specific flags
  flags: {}
};

const elements = {
  timer: $("#timer"),
  best: $("#bestTime"),
  inv: $("#inventory"),
  notes: $("#notes"),
  overlay: $("#overlay"),
  overlayTitle: $("#overlayTitle"),
  overlayMsg: $("#overlayMsg"),
  overlayBtn: $("#overlayBtn"),
  keypadModal: $("#keypadModal"),
  codeInput: $("#codeInput"),
  codeSubmit: $("#codeSubmit"),
  codeCancel: $("#codeCancel"),
  hintBtn: $("#hintBtn"),
  hintModal: $("#hintModal"),
  hintText: $("#hintText"),
  levelIndicator: $("#levelIndicator"),
  guideToggle: $("#guideToggle"),
  tipBanner: $("#tipBanner"),
};


function setGuide(on){
  state.guideOn = on;
  document.body.classList.toggle("guide-off", !on);
  elements.guideToggle.setAttribute("aria-pressed", on ? "true" : "false");
  elements.guideToggle.textContent = `Guide: ${on ? "ON" : "OFF"}`;
  // tip banner visibility follows on for onboarding
  elements.tipBanner.classList.toggle("hidden", !on);
}

function placeLabel(labelId, targetSel, dx=0, dy=-16){
  const target = document.querySelector(targetSel);
  const label = document.getElementById(labelId);
  if (!target || !label) return;
  const r = target.getBoundingClientRect();
  const pr = document.getElementById("game").getBoundingClientRect();
  // compute center of target relative to room
  const cx = ((r.left + r.width/2) - pr.left) / pr.width * 100;
  const cy = ((r.top + r.height/2) - pr.top) / pr.height * 100;
  label.style.left = cx + "%";
  label.style.top  = (cy + (dy/ (pr.height/100))) + "%";
}

function updateLabelsForLevel(lv){
  const visibleLabels = {
    1: ["clock","desk","drawer","mat","door","keypad"],
    2: ["table","vent","screwdriver","safe","cabinet"],
    3: ["bookshelf","painting","box"]
  }[lv];

  // Hide all
  ["clock","desk","drawer","mat","door","keypad","table","vent","screwdriver","safe","cabinet","bookshelf","painting","box"]
    .forEach(id => document.getElementById("label_"+id).style.display = "none");

  // Show relevant
  visibleLabels.forEach(id => {
    const lbl = document.getElementById("label_"+id);
    if (lbl){ lbl.style.display = state.guideOn ? "block" : "none"; }
  });

  // Add pulse highlight to key interactables
  $$(".obj").forEach(el => el.classList.remove("pulse"));
  if (lv===2){
    ["#obj_table","#obj_vent","#obj_safe","#obj_cabinet"].forEach(sel => $(sel).classList.add("pulse"));
  }
  if (lv===3){
    ["#obj_bookshelf","#obj_painting","#obj_box"].forEach(sel => $(sel).classList.add("pulse"));
  }

  // Position labels after layout
  requestAnimationFrame(()=>{
    visibleLabels.forEach(id => placeLabel("label_"+id, "#obj_"+id));
  });
}

function showTipForLevel(lv){
  const msg = {
    1: "Level 1: Check the mat, drawer, and clock. Combine the clues.",
    2: "Level 2: Grab a tool from the table, then check the vent and safe.",
    3: "Level 3: Bookshelf pattern + number behind the painting → open lockbox."
  }[lv];
  elements.tipBanner.textContent = msg;
  elements.tipBanner.classList.toggle("hidden", !state.guideOn);
}

// Utility
function setTimerDisplay(t){ elements.timer.textContent = String(t); }
function addNote(text){ state.notes.push(text); renderNotes(); }
function addItem(id, label){
  if (!state.inventory.has(id)) {
    state.inventory.add(id);
    renderInventory();
  }
}
function renderInventory(){
  elements.inv.innerHTML = "";
  state.inventory.forEach(id => {
    const li = document.createElement("li");
    li.textContent = itemLabel(id);
    elements.inv.appendChild(li);
  });
}
function renderNotes(){
  elements.notes.textContent = state.notes.join("\n");
}
function itemLabel(id){
  return ({
    deskKey: "Desk Key",
    clue315: "Clue: 315",
    note7: "Note: 7",
    labScrewdriver: "Screwdriver",
    ventClue842: "Clue: 842",
    safeKeyCabinet: "Cabinet Key",
    bookshelfSeq: "Bookshelf Code",
    paintClue2: "Clue: 2",
    boxKey: "Box Key",
  })[id] || id;
}
function showOverlay(title, msg, onClose){
  elements.overlayTitle.textContent = title;
  elements.overlayMsg.textContent = msg;
  elements.overlay.classList.remove("hidden");
  const handler = () => {
    elements.overlay.classList.add("hidden");
    elements.overlayBtn.removeEventListener("click", handler);
    if (onClose) onClose();
  }
  elements.overlayBtn.addEventListener("click", handler);
}
function openKeypad(onSubmit){
  elements.codeInput.value = "";
  elements.keypadModal.showModal();
  const submitHandler = () => {
    const code = elements.codeInput.value.trim();
    elements.keypadModal.close();
    elements.codeSubmit.removeEventListener("click", submitHandler);
    elements.codeCancel.removeEventListener("click", cancelHandler);
    onSubmit(code);
  };
  const cancelHandler = () => {
    elements.keypadModal.close();
    elements.codeSubmit.removeEventListener("click", submitHandler);
    elements.codeCancel.removeEventListener("click", cancelHandler);
  }
  elements.codeSubmit.addEventListener("click", submitHandler);
  elements.codeCancel.addEventListener("click", cancelHandler);
  setTimeout(()=>elements.codeInput.focus(), 50);
}

function setLevelIndicator(){
  elements.levelIndicator.textContent = `Level ${state.level}`;
}

function startLevel(level=1){
  state.level = level;
  state.timer = state.loopTime;
  state.inventory.clear();
  state.notes = [];
  state.flags = {};
  state.levelSolved = false;
  renderInventory(); renderNotes(); setTimerDisplay(state.timer);
  setLevelIndicator();
  showOnlyLevelObjects(level);
  bindLevelHandlers(level);
  updateLabelsForLevel(level);
  showTipForLevel(level);
  if (state.ticking) clearInterval(state.ticking);
  state.levelStartMs = performance.now();
  state.ticking = setInterval(tick, 1000);
  $("#year").textContent = new Date().getFullYear();
  updateBest();
}

function updateBest(){
  if (state.bestMs == null){
    elements.best.textContent = "—";
  } else {
    elements.best.textContent = (state.bestMs/1000).toFixed(2) + "s";
  }
}

function completeLevel(){
  if (state.levelSolved) return;
  state.levelSolved = true;
  clearInterval(state.ticking);
  const elapsed = performance.now() - state.levelStartMs;
  if (state.bestMs == null || elapsed < state.bestMs){
    state.bestMs = elapsed;
    localStorage.setItem("etloop_bestMs", String(elapsed));
    updateBest();
  }
  showOverlay("Level Complete!", `You escaped Level ${state.level}.`, ()=>{
    if (state.level < 3){
      startLevel(state.level + 1);
    } else {
      showOverlay("You did it!", "All MVP levels escaped. Thanks for playing!", ()=>{
        startLevel(1);
      });
    }
  });
}

function tick(){
  state.timer--;
  setTimerDisplay(state.timer);
  if (state.timer <= 0){
    clearInterval(state.ticking);
    // Reset loop: keep inventory & notes, but lock room again.
    showOverlay("Loop Reset", "Time ran out. You keep your items & notes.", ()=>{
      state.timer = state.loopTime;
      setTimerDisplay(state.timer);
      state.ticking = setInterval(tick, 1000);
      // Re-bind handlers for level (locks return, but you already have keys/clues).
      bindLevelHandlers(state.level, true);
      updateLabelsForLevel(state.level);
      showTipForLevel(state.level);
    });
  }
}

function showOnlyLevelObjects(level){
  const level1 = ["#obj_clock","#obj_desk","#obj_drawer","#obj_mat","#obj_door","#obj_keypad"];
  const level2 = ["#obj_table","#obj_vent","#obj_screwdriver","#obj_safe","#obj_cabinet"];
  const level3 = ["#obj_bookshelf","#obj_painting","#obj_box"];

  const toShow = (level===1?level1 : level===2?level2 : level3);
  // Hide all first
  ["#obj_clock","#obj_desk","#obj_drawer","#obj_mat","#obj_door","#obj_keypad",
   "#obj_table","#obj_vent","#obj_screwdriver","#obj_safe","#obj_cabinet",
   "#obj_bookshelf","#obj_painting","#obj_box"
  ].forEach(sel => $(sel).classList.add("hidden"));
  // Show relevant
  toShow.forEach(sel => $(sel).classList.remove("hidden"));
}

// Bind click handlers for each level. If resetting loop, we want to reset lock states but keep items.
function bindLevelHandlers(level, fromLoopReset=false){
  // Remove existing listeners by cloning nodes (simple pattern)
  $$(".obj").forEach(el => {
    const clone = el.cloneNode(true);
    el.parentNode.replaceChild(clone, el);
  });

  if (level === 1){
    // Recompute flags if needed (locks are back after reset)
    if (!fromLoopReset){
      state.flags = { drawerUnlocked:false, doorUnlocked:false, keypadKnown:false, matLifted:false };
    } else {
      state.flags.drawerUnlocked = false;
      state.flags.doorUnlocked = false;
      state.flags.keypadKnown = false;
      state.flags.matLifted = false;
    }

    $("#obj_clock").addEventListener("click", ()=>{
      addNote("Clock hands hint: 3:15 → 315");
      addItem("clue315");
      elements.hintText.textContent = "Combine the note in the drawer with the clock's time.";
    });

    $("#obj_mat").addEventListener("click", ()=>{
      if (!state.flags.matLifted){
        state.flags.matLifted = true;
        addNote("Found a small key under the mat.");
        addItem("deskKey");
      } else {
        addNote("Nothing else under the mat.");
      }
    });

    $("#obj_drawer").addEventListener("click", ()=>{
      if (!state.flags.drawerUnlocked){
        if (state.inventory.has("deskKey")){
          state.flags.drawerUnlocked = true;
          addNote("Drawer opened. Found a sticky note: '7'");
          addItem("note7");
        } else {
          addNote("The drawer is locked. Maybe there's a small key nearby.");
        }
      } else {
        addNote("Drawer is empty now.");
      }
    });

    $("#obj_keypad").addEventListener("click", ()=>{
      openKeypad((code)=>{
        if (code === "7315"){ // 7 + 315 from clock
          state.flags.doorUnlocked = true;
          addNote("Keypad unlocked the door.");
        } else {
          addNote("Incorrect code.");
        }
      });
    });

    $("#obj_door").addEventListener("click", ()=>{
      if (state.flags.doorUnlocked){
        completeLevel();
      } else {
        addNote("Door is locked. Try the keypad.");
      }
    });
  }

  if (level === 2){
    if (!fromLoopReset){
      state.flags = { ventOpen:false, safeOpened:false, cabinetUnlocked:false, screwdriverPicked:false };
    } else {
      state.flags.ventOpen = false;
      state.flags.safeOpened = false;
      state.flags.cabinetUnlocked = false;
      // screwdriver can persist as item
    }
    $("#obj_table").addEventListener("click", ()=>{
      if (!state.flags.screwdriverPicked){
        addNote("Found a screwdriver on the table.");
        state.flags.screwdriverPicked = true;
        addItem("labScrewdriver");
      } else {
        addNote("Just the lab table.");
      }
    });
    $("#obj_vent").addEventListener("click", ()=>{
      if (state.inventory.has("labScrewdriver")){
        if (!state.flags.ventOpen){
          state.flags.ventOpen = true;
          addNote("Unscrewed the vent. Inside is a paper: '842'");
          addItem("ventClue842");
        } else {
          addNote("The vent is already open.");
        }
      } else {
        addNote("The vent is screwed tight. Need a tool.");
      }
    });
    $("#obj_safe").addEventListener("click", ()=>{
      openKeypad((code)=>{
        if (code === "842"){
          if (!state.flags.safeOpened){
            state.flags.safeOpened = true;
            addItem("safeKeyCabinet");
            addNote("Safe opened. You obtained a 'Cabinet Key'.");
          } else {
            addNote("Safe is empty.");
          }
        } else {
          addNote("Wrong code.");
        }
      });
    });
    $("#obj_cabinet").addEventListener("click", ()=>{
      if (state.inventory.has("safeKeyCabinet")){
        if (!state.flags.cabinetUnlocked){
          state.flags.cabinetUnlocked = true;
          addNote("Cabinet unlocked. A door opens with a hiss.");
          // clicking cabinet again or door area to exit
          completeLevel();
        } else {
          addNote("Cabinet is open.");
        }
      } else {
        addNote("Cabinet is locked tight.");
      }
    });
  }

  if (level === 3){
    if (!fromLoopReset){
      state.flags = { sequence:[], seqSolved:false, paintClue:false, boxOpened:false };
    } else {
      state.flags.sequence = [];
      state.flags.boxOpened = false;
      // keep discovered clues
    }

    $("#obj_bookshelf").addEventListener("click", ()=>{
      // simple sequence: Red-Green-Blue on each click cycles color and records
      const colors = ["R","G","B"];
      state.flags.sequence.push(colors[state.flags.sequence.length % colors.length]);
      addNote("You moved a set of books…");
      if (state.flags.sequence.slice(-3).join("") === "RGB" && !state.flags.seqSolved){
        state.flags.seqSolved = true;
        addNote("Bookshelf clicks reveal a code fragment.");
        addItem("bookshelfSeq");
      }
    });

    $("#obj_painting").addEventListener("click", ()=>{
      if (!state.flags.paintClue){
        state.flags.paintClue = true;
        addNote("Behind the painting, a small note: '2'");
        addItem("paintClue2");
      } else {
        addNote("Nothing else behind the painting.");
      }
    });

    $("#obj_box").addEventListener("click", ()=>{
      openKeypad((code)=>{
        // final code requires both clues: 'RGB' fragment + '2' → 5192 (fictional final code)
        const ok = (code === "5192"); // predetermined
        if (ok && !state.flags.boxOpened){
          state.flags.boxOpened = true;
          addNote("Box opened. You found the exit key!");
          addItem("boxKey");
          completeLevel();
        } else if (!ok){
          addNote("The box stays locked.");
        } else {
          addNote("Box is empty now.");
        }
      });
    });
  }

  // Hint button logic varies by level
  elements.hintBtn.onclick = () => {
    elements.hintText.textContent = ({
      1: "Look under the mat, check the drawer, and read the clock. Combine clues for the keypad.",
      2: "You need a tool. Check the table, then the vent. The safe has numbers.",
      3: "There's a pattern on the bookshelf and a number behind the painting. Combine for the box code: 5192."
    })[state.level];
    $("#hintModal").showModal();
  };
}

// Init
window.addEventListener("load", ()=>{
  const now = new Date();
  document.getElementById("year").textContent = now.getFullYear();
  elements.guideToggle.addEventListener('click', ()=>{ setGuide(!state.guideOn); updateLabelsForLevel(state.level); });
  window.addEventListener('resize', ()=>updateLabelsForLevel(state.level));
  setGuide(true);
  startLevel(1);
});

