
const $ = id => document.getElementById(id);

let chats = JSON.parse(localStorage.getItem("brainday_chats") || "[]");
let currentChatId = null;
let imageMode = false;
let busy = false;

function saveChats() {
  localStorage.setItem("brainday_chats", JSON.stringify(chats));
}

function getCurrentChat() {
  return chats.find(chat => chat.id === currentChatId);
}

function createChat() {
  const chat = {
    id: Date.now().toString(),
    title: "Новый чат",
    messages: [],
    created: new Date().toISOString()
  };

  chats.unshift(chat);
  currentChatId = chat.id;
  saveChats();
  renderHistory();
  renderMessages();
}

function renderHistory() {
  const container = $("chatHistory");
  container.innerHTML = "";

  chats.forEach(chat => {
    const item = document.createElement("div");
    item.className = "history-entry";
    item.textContent = "◷ " + chat.title;
    item.title = chat.title;

    item.onclick = () => {
      currentChatId = chat.id;
      imageMode = false;
      $("imageMode").classList.remove("active");
      renderMessages();
      closeSidebar();
    };

    container.appendChild(item);
  });
}

function renderMessages() {
  const chat = getCurrentChat();

  $("messages").innerHTML = "";

  if (!chat || chat.messages.length === 0) {
    $("welcome").style.display = "block";
    $("chatContainer").style.display = "none";
    return;
  }

  $("welcome").style.display = "none";
  $("chatContainer").style.display = "block";

  chat.messages.forEach(message => {
    addMessageToDOM(message.role, message.content);
  });

  $("chatContainer").scrollTop = $("chatContainer").scrollHeight;
}

function addMessageToDOM(role, content) {
  const message = document.createElement("div");
  message.className = "message " + role;

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = role === "assistant" ? "🧠" : "👤";

  const body = document.createElement("div");
  body.className = "message-content";

  if (typeof content === "string") {
    body.textContent = content;
  } else if (content && content.image) {
    body.textContent = content.prompt || "Созданное изображение";
    const img = document.createElement("img");
    img.src = content.image;
    img.alt = "Изображение Brainday";
    body.appendChild(img);
  }

  message.appendChild(avatar);
  message.appendChild(body);
  $("messages").appendChild(message);

  $("chatContainer").scrollTop = $("chatContainer").scrollHeight;

  return body;
}

function showToast(text) {
  $("toast").textContent = text;
  $("toast").classList.add("show");

  setTimeout(() => {
    $("toast").classList.remove("show");
  }, 3000);
}

async function sendMessage(text) {
  if (busy) return;

  text = text.trim();
  if (!text) return;

  if (!currentChatId) createChat();

  const chat = getCurrentChat();

  if (chat.messages.length === 0) {
    chat.title = text.slice(0, 35);
  }

  chat.messages.push({
    role: "user",
    content: text
  });

  saveChats();
  renderHistory();

  $("welcome").style.display = "none";
  $("chatContainer").style.display = "block";

  addMessageToDOM("user", text);

  $("messageInput").value = "";
  $("messageInput").style.height = "30px";

  busy = true;
  $("sendButton").disabled = true;

  const typing = addMessageToDOM("assistant", "Brainday думает...");
  typing.classList.add("typing");

  try {
    let result;

    if (imageMode) {
      const response = await fetch("/api/image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt: text
        })
      });

      result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Ошибка генерации изображения");
      }

      const content = {
        prompt: text,
        image: result.image
      };

      typing.parentElement.remove();

      chat.messages.push({
        role: "assistant",
        content
      });

      addMessageToDOM("assistant", content);
    } else {
      const history = chat.messages
        .slice(0, -1)
        .filter(m => typeof m.content === "string")
        .slice(-20);

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: text,
          history
        })
      });

      result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Ошибка ИИ");
      }

      const answer = result.answer || "Нет ответа";

      typing.parentElement.remove();

      chat.messages.push({
        role: "assistant",
        content: answer
      });

      addMessageToDOM("assistant", answer);
    }

    saveChats();
    renderHistory();

  } catch (error) {
    typing.textContent = error.message;
    showToast(error.message);
  } finally {
    busy = false;
    $("sendButton").disabled = false;
    imageMode = false;
    $("imageMode").classList.remove("active");
  }
}

$("sendButton").onclick = () => {
  sendMessage($("messageInput").value);
};

$("messageInput").addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage($("messageInput").value);
  }
});

$("messageInput").addEventListener("input", () => {
  const input = $("messageInput");
  input.style.height = "30px";
  input.style.height = Math.min(input.scrollHeight, 180) + "px";
});

$("newChat").onclick = () => {
  createChat();
  closeSidebar();
};

$("imageMode").onclick = () => {
  imageMode = !imageMode;

  $("imageMode").classList.toggle("active", imageMode);

  $("messageInput").placeholder = imageMode
    ? "Опиши изображение, которое хочешь создать..."
    : "Напиши свой вопрос Brainday...";

  showToast(imageMode
    ? "Режим генерации изображений включён"
    : "Режим обычного чата включён");
};

document.querySelectorAll(".suggestion").forEach(button => {
  button.onclick = () => {
    const prompt = button.dataset.prompt;

    if (prompt.toLowerCase().includes("сгенерируй изображение")) {
      imageMode = true;
      $("imageMode").classList.add("active");
    }

    sendMessage(prompt);
  };
});

$("clearHistory").onclick = () => {
  if (!confirm("Удалить всю историю чатов?")) return;

  chats = [];
  currentChatId = null;

  saveChats();
  renderHistory();
  renderMessages();

  showToast("История очищена");
};

$("openSidebar").onclick = () => {
  $("sidebar").classList.add("open");
};

$("closeSidebar").onclick = closeSidebar;

function closeSidebar() {
  $("sidebar").classList.remove("open");
}

document.querySelectorAll(".nav-item").forEach(button => {
  button.onclick = () => {
    document.querySelectorAll(".nav-item").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    const page = button.dataset.page;

    if (page === "images") {
      imageMode = true;
      $("imageMode").classList.add("active");
      $("messageInput").placeholder =
        "Опиши изображение, которое хочешь создать...";
      showToast("Напиши описание изображения");
    } else if (page === "chat") {
      imageMode = false;
      $("imageMode").classList.remove("active");
      $("messageInput").placeholder =
        "Напиши свой вопрос Brainday...";
    } else if (page === "history") {
      showToast("Твои чаты находятся в боковой панели");
    } else if (page === "settings") {
      showToast("Настройки появятся в следующем обновлении");
    }

    closeSidebar();
  };
});

renderHistory();
renderMessages();
