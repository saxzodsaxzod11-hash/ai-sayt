(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const store = {
    get(key, fallback) { try { const value = localStorage.getItem("nexus_" + key); return value ? JSON.parse(value) : fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem("nexus_" + key, JSON.stringify(value)); } catch { toast("Brauzer xotirasiga saqlab bo‘lmadi."); } }
  };
  let tasks = store.get("tasks", []);
  let notes = store.get("notes", []);
  let activeNoteId = null;
  let taskFilter = "all";
  let toastTimer;
  function toast(message) {
    const el = $("#toast"); if (!el) return;
    el.textContent = message; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }
  function addActivity(title, detail) {
    const list = $("#activityList"); if (!list) return;
    const row = document.createElement("div"); row.className = "activity";
    const icon = document.createElement("span"); icon.className = "activity-icon"; icon.textContent = "✦";
    const copy = document.createElement("div"); const b = document.createElement("b"); b.textContent = title;
    const small = document.createElement("small"); small.textContent = detail; copy.append(b, small);
    const time = document.createElement("time"); time.textContent = "Now";
    row.append(icon, copy, time); list.prepend(row);
    while (list.children.length > 4) list.lastElementChild.remove();
  }
  function navigate(view) {
    const target = $("#view-" + view); if (!target) return;
    $$(".view").forEach(el => el.classList.toggle("active", el === target));
    $$(".nav-link").forEach(el => el.classList.toggle("active", el.dataset.view === view));
    const active = $(`.nav-link[data-view="${view}"]`);
    $("#crumbName").textContent = active ? active.textContent.trim() : view;
    $("#sidebar").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (view === "analytics") renderAnalytics();
    if (view === "tasks") renderTasks();
    if (view === "notes") renderNotes();
  }
  document.addEventListener("click", event => {
    const nav = event.target.closest("[data-view]"); if (nav) navigate(nav.dataset.view);
    const go = event.target.closest("[data-go]"); if (go) navigate(go.dataset.go);
  });
  $("#mobileMenu").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
  $("#themeToggle").addEventListener("click", toggleTheme);
  $("#settingsTheme").addEventListener("click", toggleTheme);
  function toggleTheme() {
    document.body.classList.toggle("light");
    store.set("theme", document.body.classList.contains("light") ? "light" : "dark");
  }
  if (store.get("theme", "dark") === "light") document.body.classList.add("light");
  $("#dateChip").textContent = "📅 " + new Intl.DateTimeFormat("uz-UZ", { day:"numeric", month:"long", year:"numeric" }).format(new Date());
  $("#noticeBtn").addEventListener("click", () => toast("Hozircha yangi bildirishnomalar yo‘q."));
  $("#upgradeBtn").addEventListener("click", () => toast("Premium tariflar tez orada qo‘shiladi."));

  // Chat: offline demo responses. Connect a secure backend/API for real AI.
  const responses = [
    "Ajoyib savol! Buni kichik bosqichlarga ajratishni tavsiya qilaman. Avval maqsadni aniqlang, keyin eng muhim 3 ta vazifani belgilang va bittasidan boshlang. ✦",
    "Bu g‘oyani amalga oshirish uchun HTML sahifa tuzilmasi, CSS dizayn va JavaScript interaktivligini alohida ishlab chiqing. Keyin mobil ko‘rinishni tekshiring.",
    "Albatta! Reja: 1) Maqsadni yozib oling. 2) 25 daqiqa diqqat bilan ishlang. 3) 5 daqiqa tanaffus qiling. 4) Natijani tekshirib, keyingi qadamni belgilang.",
    "Yaxshi fikr. Men sizga zamonaviy, foydalanuvchiga qulay va tez ishlaydigan yechim tanlashni maslahat beraman. Kerak bo‘lsa, vazifani qismlarga bo‘lib bajaramiz."
  ];
  function appendMessage(text, who) {
    const wrap = document.createElement("div"); wrap.className = "message " + who;
    if (who === "assistant") { const icon = document.createElement("div"); icon.className = "message-avatar"; icon.textContent = "✧"; wrap.append(icon); }
    const body = document.createElement("div");
    if (who === "assistant") { const name = document.createElement("b"); name.textContent = "Nexus Assistant"; body.append(name); }
    const p = document.createElement("p"); p.textContent = text; body.append(p); wrap.append(body);
    $("#messages").append(wrap); $("#messages").scrollTop = $("#messages").scrollHeight;
  }
  function sendChat(text) {
    const clean = text.trim(); if (!clean) return;
    appendMessage(clean, "user"); $("#chatInput").value = "";
    const reply = /salom|hello/i.test(clean) ? "Salom! 😊 Qanday yordam bera olaman? Sayt yaratish, o‘qish rejasi yoki yangi g‘oyalar haqida bemalol so‘rang." : responses[Math.floor(Math.random() * responses.length)];
    setTimeout(() => appendMessage(reply, "assistant"), 450);
    addActivity("AI Assistant bilan suhbat", clean.slice(0, 45));
  }
  $("#chatForm").addEventListener("submit", e => { e.preventDefault(); sendChat($("#chatInput").value); });
  $("#chatInput").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#chatForm").requestSubmit(); } });
  $("#clearChat").addEventListener("click", () => {
    $("#messages").replaceChildren(); appendMessage("Chat tozalandi. Yangi suhbatni boshlashingiz mumkin!", "assistant");
  });
  $$(".suggestions button").forEach(btn => btn.addEventListener("click", () => sendChat(btn.dataset.prompt)));

  // Tasks
  function renderTasks() {
    const list = $("#taskList"); list.replaceChildren();
    const visible = tasks.filter(t => taskFilter === "all" || (taskFilter === "done" ? t.done : !t.done));
    if (!visible.length) { const empty = document.createElement("div"); empty.className = "empty"; empty.textContent = tasks.length ? "Bu filtrda vazifa yo‘q." : "Hozircha vazifalar yo‘q. Birinchi vazifangizni qo‘shing."; list.append(empty); }
    visible.forEach(task => {
      const row = document.createElement("div"); row.className = "task-row" + (task.done ? " done" : "");
      const check = document.createElement("input"); check.type = "checkbox"; check.className = "task-check"; check.checked = task.done; check.setAttribute("aria-label", "Vazifani bajarildi deb belgilash");
      check.addEventListener("change", () => { task.done = check.checked; persistTasks(); renderTasks(); addActivity(task.done ? "Vazifa bajarildi" : "Vazifa qayta ochildi", task.title); });
      const name = document.createElement("span"); name.className = "task-name"; name.textContent = task.title;
      const priority = document.createElement("span"); priority.className = "priority " + task.priority; priority.textContent = task.priority;
      const del = document.createElement("button"); del.className = "delete-task"; del.textContent = "×"; del.setAttribute("aria-label", "Vazifani o‘chirish");
      del.addEventListener("click", () => { tasks = tasks.filter(t => t.id !== task.id); persistTasks(); renderTasks(); });
      row.append(check, name, priority, del); list.append(row);
    });
    const done = tasks.filter(t => t.done).length, total = tasks.length;
    $("#totalTasks").textContent = total; $("#completedTasks").textContent = done; $("#pendingTasks").textContent = total - done;
    $("#focusPercent").textContent = (total ? Math.round(done / total * 100) : 0) + "%";
    $("#focusBar").style.width = (total ? done / total * 100 : 0) + "%";
    $("#focusCount").textContent = `${done} / ${total} tasks completed`;
  }
  function persistTasks() { store.set("tasks", tasks); }
  $("#taskForm").addEventListener("submit", e => {
    e.preventDefault(); const input = $("#taskInput"), title = input.value.trim(); if (!title) return;
    tasks.unshift({ id: Date.now(), title, priority: $("#taskPriority").value, done: false });
    persistTasks(); renderTasks(); input.value = ""; addActivity("Yangi vazifa qo‘shildi", title); toast("Vazifa muvaffaqiyatli qo‘shildi.");
  });
  $("#focusTaskInput").addEventListener("click", () => $("#taskInput").focus());
  $$(".filters button").forEach(btn => btn.addEventListener("click", () => {
    taskFilter = btn.dataset.filter; $$(".filters button").forEach(b => b.classList.toggle("selected", b === btn)); renderTasks();
  }));

  // Notes
  function renderNotes() {
    const list = $("#notesList"); list.replaceChildren();
    $("#noteCount").textContent = `${notes.length} saved notes`;
    if (!notes.length) { const empty = document.createElement("div"); empty.className = "empty"; empty.textContent = "Hozircha qaydlar yo‘q."; list.append(empty); }
    notes.forEach(note => {
      const btn = document.createElement("button"); btn.className = "note-item" + (note.id === activeNoteId ? " active" : "");
      const title = document.createElement("b"); title.textContent = note.title || "Untitled note";
      const preview = document.createElement("small"); preview.textContent = note.content || "Bo‘sh qayd";
      btn.append(title, preview); btn.addEventListener("click", () => selectNote(note.id)); list.append(btn);
    });
  }
  function selectNote(id) {
    const note = notes.find(n => n.id === id); if (!note) return;
    activeNoteId = id; $("#noteTitle").value = note.title; $("#noteContent").value = note.content; $("#editorStatus").textContent = "EDITING NOTE"; renderNotes();
  }
  function resetNoteEditor() { activeNoteId = null; $("#noteTitle").value = ""; $("#noteContent").value = ""; $("#editorStatus").textContent = "NEW NOTE"; renderNotes(); }
  $("#newNote").addEventListener("click", resetNoteEditor);
  $("#saveNote").addEventListener("click", () => {
    const title = $("#noteTitle").value.trim() || "Untitled note", content = $("#noteContent").value.trim();
    if (activeNoteId) { const note = notes.find(n => n.id === activeNoteId); if (note) { note.title = title; note.content = content; note.updated = Date.now(); } }
    else { const note = { id: Date.now(), title, content, updated: Date.now() }; notes.unshift(note); activeNoteId = note.id; }
    store.set("notes", notes); renderNotes(); $("#editorStatus").textContent = "SAVED"; toast("Qayd saqlandi."); addActivity("Smart Notes yangilandi", title);
  });
  $("#deleteNote").addEventListener("click", () => {
    if (!activeNoteId) { toast("O‘chirish uchun avval qaydni tanlang."); return; }
    notes = notes.filter(n => n.id !== activeNoteId); store.set("notes", notes); resetNoteEditor(); toast("Qayd o‘chirildi.");
  });

  // Translator demo dictionary only; not a full translation engine.
  $("#sourceText").addEventListener("input", () => $("#sourceCount").textContent = $("#sourceText").value.length + " characters");
  $("#swapLang").addEventListener("click", () => {
    const from = $("#fromLang"), to = $("#toLang"), temp = from.value; from.value = to.value; to.value = temp;
    const source = $("#sourceText"), result = $("#translatedText"); const old = source.value; source.value = result.value; result.value = old;
    $("#sourceCount").textContent = source.value.length + " characters";
  });
  $("#translateBtn").addEventListener("click", () => {
    const text = $("#sourceText").value.trim(); if (!text) { toast("Avval tarjima qilinadigan matnni kiriting."); return; }
    $("#translatedText").value = "Demo versiyada haqiqiy tarjima xizmati ulanmagan. To‘liq tarjima uchun Google Translate yoki boshqa tarjima API’sini backend orqali ulang.\n\nKiritilgan matn: " + text;
  });
  $("#copyTranslation").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("#translatedText").value); toast("Natija nusxalandi."); } catch { toast("Nusxalash uchun matnni belgilang."); }
  });

  // Creative prompt builder
  $("#generatePrompt").addEventListener("click", () => {
    const prompt = $("#imagePrompt").value.trim(); if (!prompt) { toast("Avval g‘oyangizni yozing."); return; }
    $("#promptOutput").textContent = `${prompt}, ${$("#artStyle").value}, premium composition, highly detailed, cinematic lighting, professional quality, 4K`;
    toast("Prompt tayyor!");
  });
  $("#copyPrompt").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("#promptOutput").textContent); toast("Prompt nusxalandi."); } catch { toast("Nusxalash amalga oshmadi."); }
  });

  // Local file list; files are not uploaded to a server.
  $("#fileUpload").addEventListener("change", e => {
    const list = $("#fileList");
    const empty = $(".empty-state", list); if (empty) empty.remove();
    [...e.target.files].forEach(file => {
      const row = document.createElement("div"); row.className = "file-row";
      const icon = document.createElement("span"); icon.className = "file-icon"; icon.textContent = "▣";
      const info = document.createElement("div"); const name = document.createElement("b"); name.textContent = file.name;
      const size = document.createElement("small"); size.textContent = formatBytes(file.size); info.append(name, size);
      const date = document.createElement("small"); date.textContent = "Selected locally";
      row.append(icon, info, date); list.append(row);
    });
    $("#fileCount").textContent = `${list.children.length} FILES`; e.target.value = "";
  });
  function formatBytes(bytes) { if (!bytes) return "0 B"; const units = ["B","KB","MB","GB"]; const i = Math.min(Math.floor(Math.log(bytes)/Math.log(1024)),3); return (bytes/1024**i).toFixed(i ? 1 : 0) + " " + units[i]; }

  function renderAnalytics() {
    const total = tasks.length, done = tasks.filter(t => t.done).length;
    $("#analyticsTotal").textContent = total; $("#analyticsRate").textContent = (total ? Math.round(done/total*100) : 0) + "%"; $("#analyticsNotes").textContent = notes.length;
  }
  $("#clearData").addEventListener("click", () => {
    if (!confirm("Barcha AI Nexus demo ma’lumotlarini o‘chirishni xohlaysizmi?")) return;
    tasks = []; notes = []; persistTasks(); store.set("notes", notes); renderTasks(); resetNoteEditor(); renderAnalytics(); toast("Mahalliy ma’lumotlar tozalandi.");
  });
  $("#workspaceName").addEventListener("change", e => {
    const name = e.target.value.trim() || "Personal workspace";
    $(".workspace b").textContent = name; e.target.value = name; toast("Workspace nomi yangilandi.");
  });
  renderTasks(); renderNotes(); renderAnalytics();
})();