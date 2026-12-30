const state = {
  history: [],
  busy: false,
  maxInputLength: 2000
};

const views = [...document.querySelectorAll(".view")];
const navLinks = [...document.querySelectorAll(".nav-link")];
const pageLabel = document.getElementById("page-label");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const chatMessages = document.getElementById("chat-messages");
const sendButton = document.getElementById("send-button");
const charCount = document.getElementById("char-count");
const sidebar = document.getElementById("sidebar");
const mobileMenu = document.getElementById("mobile-menu");
const mobileOverlay = document.getElementById("mobile-overlay");
const pageNames = {
  home: "Home",
  assistant: "AI Assistant",
  notes: "Study Notes",
  programming: "Programming Help",
  about: "About"
};

document.getElementById("today-label").textContent = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  month: "short",
  day: "numeric"
}).format(new Date());

function showView(name) {
  const validName = pageNames[name] ? name : "home";
  views.forEach((view) => view.classList.toggle("active-view", view.id === `${validName}-view`));
  navLinks.forEach((link) => {
    const active = link.dataset.view === validName;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  pageLabel.textContent = pageNames[validName];
  history.replaceState(null, "", `#${validName}`);
  closeMobileMenu();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openMobileMenu() {
  sidebar.classList.add("open");
  mobileOverlay.classList.add("visible");
  mobileMenu.setAttribute("aria-expanded", "true");
}

function closeMobileMenu() {
  sidebar.classList.remove("open");
  mobileOverlay.classList.remove("visible");
  mobileMenu.setAttribute("aria-expanded", "false");
}

function setPrompt(prompt) {
  showView("assistant");
  chatInput.value = prompt;
  updateCharCount();
  chatInput.focus();
}

function updateCharCount() {
  charCount.textContent = `${chatInput.value.length} / ${state.maxInputLength}`;
}

async function loadSampleData() {
  const subjectList = document.getElementById("subject-list");
  const sampleNotes = document.getElementById("sample-notes");
  try {
    const [response, healthResponse] = await Promise.all([
      fetch("/api/sample-data"),
      fetch("/api/health")
    ]);
    if (!response.ok) throw new Error(`Sample data request failed (${response.status}).`);
    if (!healthResponse.ok) throw new Error(`Configuration request failed (${healthResponse.status}).`);
    const data = await response.json();
    const config = await healthResponse.json();
    if (Number.isInteger(config.maxInputLength) && config.maxInputLength > 0) {
      state.maxInputLength = config.maxInputLength;
      chatInput.maxLength = state.maxInputLength;
      updateCharCount();
    }

    const studentName = data.student.name;
    document.querySelector(".profile strong").textContent = `${studentName} Student`;
    document.querySelector(".avatar").textContent = studentName.charAt(0).toUpperCase();
    document.querySelector(".top-avatar").textContent = studentName.charAt(0).toUpperCase();
    document.querySelector(".welcome-message h2").textContent = `Hi ${studentName}, what are you curious about?`;
    document.querySelectorAll(".suggestion").forEach((button, index) => {
      if (data.sampleQuestions[index]) button.dataset.prompt = data.sampleQuestions[index];
    });
    document.getElementById("subject-count").textContent = String(data.subjects.length).padStart(2, "0");
    const subjectIcons = ["⌘", "∑", "◉", "Aa"];
    const subjectClasses = ["subject-purple", "subject-blue", "subject-yellow", "subject-pink"];
    for (const [index, subject] of data.subjects.entries()) {
      const button = document.createElement("button");
      button.className = "subject-row";
      button.type = "button";
      button.addEventListener("click", () => setPrompt(`Help me study ${subject}. Explain this topic: `));
      const icon = document.createElement("span");
      icon.className = `subject-symbol ${subjectClasses[index % subjectClasses.length]}`;
      icon.textContent = subjectIcons[index % subjectIcons.length];
      const label = document.createElement("span");
      label.textContent = subject;
      const arrow = document.createElement("span");
      arrow.className = "subject-arrow";
      arrow.textContent = "↗";
      button.append(icon, label, arrow);
      subjectList.append(button);
    }

    const categories = document.getElementById("study-categories");
    for (const category of data.studyCategories) {
      const button = document.createElement("button");
      button.className = "category-chip";
      button.type = "button";
      button.textContent = category.title;
      button.addEventListener("click", () => setPrompt(category.prompt));
      categories.append(button);
    }

    for (const note of data.exampleNotes) {
      const article = document.createElement("article");
      article.className = "note-preview";
      const subject = document.createElement("span");
      subject.className = "note-label";
      subject.textContent = note.subject.toUpperCase();
      const title = document.createElement("h3");
      title.textContent = note.title;
      const content = document.createElement("p");
      content.textContent = note.content;
      const noteLabel = document.createElement("span");
      noteLabel.className = "note-example";
      noteLabel.textContent = "Example note · Not personalized or AI-generated";
      article.append(subject, title, content, noteLabel);
      sampleNotes.append(article);
    }
  } catch (error) {
    console.error("Could not load sample study data:", error.message);
    subjectList.textContent = "Sample subjects are unavailable right now.";
    sampleNotes.textContent = "Sample notes are unavailable right now.";
  }
}

function makeTextBlock(text, parent) {
  const lines = text.split("\n");
  let list = null;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      list = null;
      continue;
    }
    const heading = line.match(/^#{1,3}\s+(.+)$/);
    const bullet = line.match(/^(?:[-*•])\s+(.+)$/);
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);
    if (bullet || numbered) {
      if (!list || list.tagName !== (numbered ? "OL" : "UL")) {
        list = document.createElement(numbered ? "ol" : "ul");
        parent.append(list);
      }
      const item = document.createElement("li");
      item.textContent = (bullet || numbered)[1];
      list.append(item);
      continue;
    }
    list = null;
    if (heading) {
      const title = document.createElement("h3");
      title.textContent = heading[1];
      parent.append(title);
    } else {
      const paragraph = document.createElement("p");
      paragraph.textContent = line.replace(/\*\*(.+?)\*\*/g, "$1");
      parent.append(paragraph);
    }
  }
}

function renderFormattedText(text, parent) {
  const blocks = text.split(/```([\w-]*)\n?([\s\S]*?)```/g);
  for (let index = 0; index < blocks.length; index += 3) {
    if (blocks[index]) makeTextBlock(blocks[index], parent);
    if (blocks[index + 2] !== undefined) {
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      code.textContent = blocks[index + 2].replace(/\n$/, "");
      pre.append(code);
      parent.append(pre);
    }
  }
}

function addMessage(role, text, { demo = false, error = false } = {}) {
  if (chatMessages.querySelector(".welcome-message")) chatMessages.replaceChildren();
  if (error) {
    const errorNode = document.createElement("div");
    errorNode.className = "error-message";
    errorNode.textContent = text;
    chatMessages.append(errorNode);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return;
  }

  const bubble = document.createElement("article");
  bubble.className = `chat-bubble ${role === "user" ? "user-bubble" : "assistant-bubble"}`;
  const meta = document.createElement("div");
  meta.className = "bubble-meta";
  const label = document.createElement("span");
  label.textContent = role === "user" ? "YOU" : demo ? "DEMO · STUDYWISE ASSISTANT" : "STUDYWISE ASSISTANT";
  meta.append(label);
  if (role === "assistant") {
    const copy = document.createElement("button");
    copy.className = "copy-button";
    copy.type = "button";
    copy.textContent = "Copy";
    copy.setAttribute("aria-label", "Copy assistant response");
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);
        copy.textContent = "Copied";
        window.setTimeout(() => { copy.textContent = "Copy"; }, 1200);
      } catch {
        copy.textContent = "Copy unavailable";
      }
    });
    meta.append(copy);
  }
  const body = document.createElement("div");
  renderFormattedText(text, body);
  bubble.append(meta, body);
  chatMessages.append(bubble);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function showTyping() {
  const typing = document.createElement("div");
  typing.className = "typing-indicator";
  typing.id = "typing-indicator";
  typing.setAttribute("aria-label", "Assistant is thinking");
  for (let index = 0; index < 3; index += 1) typing.append(document.createElement("span"));
  chatMessages.append(typing);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function hideTyping() {
  document.getElementById("typing-indicator")?.remove();
}

async function submitMessage(rawMessage) {
  const message = rawMessage.trim();
  if (!message || state.busy) return;
  if (message.length > state.maxInputLength) {
    addMessage("assistant", `Please keep your message to ${state.maxInputLength} characters or fewer.`, { error: true });
    return;
  }

  state.busy = true;
  sendButton.disabled = true;
  addMessage("user", message);
  chatInput.value = "";
  updateCharCount();
  showTyping();

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history: state.history.slice(-6) })
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.success || typeof result.reply !== "string") {
      throw new Error(result?.error || "The assistant could not respond right now. Please try again.");
    }
    state.history.push(
      { role: "user", content: message.slice(0, state.maxInputLength) },
      { role: "assistant", content: result.reply.slice(0, state.maxInputLength) }
    );
    state.history = state.history.slice(-6);
    addMessage("assistant", result.reply, { demo: result.demo === true });
  } catch (error) {
    const messageText = error instanceof TypeError
      ? "Could not reach the server. Check your connection and try again."
      : error.message;
    addMessage("assistant", messageText, { error: true });
  } finally {
    hideTyping();
    state.busy = false;
    sendButton.disabled = false;
    chatInput.focus();
  }
}

navLinks.forEach((link) => link.addEventListener("click", (event) => {
  event.preventDefault();
  showView(link.dataset.view);
}));

document.querySelectorAll("[data-go]").forEach((button) => {
  button.addEventListener("click", () => {
    const target = button.dataset.go;
    showView(target);
  });
});

document.querySelectorAll("[data-prompt]").forEach((button) => {
  button.addEventListener("click", () => setPrompt(button.dataset.prompt));
});

mobileMenu.addEventListener("click", () => {
  if (sidebar.classList.contains("open")) closeMobileMenu();
  else openMobileMenu();
});
mobileOverlay.addEventListener("click", closeMobileMenu);

document.getElementById("clear-chat").addEventListener("click", () => {
  state.history = [];
  chatMessages.innerHTML = "";
  const welcome = document.createElement("div");
  welcome.className = "welcome-message";
  const icon = document.createElement("div");
  icon.className = "welcome-message-icon";
  icon.textContent = "✦";
  const heading = document.createElement("h2");
  heading.textContent = "All clear. What would you like to learn?";
  const copy = document.createElement("p");
  copy.textContent = "Ask a question, explore a new idea, or get unstuck on a problem.";
  welcome.append(icon, heading, copy);
  chatMessages.append(welcome);
  chatInput.focus();
});

chatInput.addEventListener("input", updateCharCount);
chatInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});
chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  submitMessage(chatInput.value);
});

if (pageNames[window.location.hash.slice(1)]) showView(window.location.hash.slice(1));
updateCharCount();
loadSampleData();
