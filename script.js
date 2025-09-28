let postsData = [
  {
    id: 1,
    author: "Иван",
    reputation: 800,
    reliability: "verified",
    region: "city1",
    text: "Ограбление продуктового магазина",
    type: "Инцидент",
    likes: 0,
    comments: [],
  },
  {
    id: 2,
    author: "Ольга",
    reputation: 450,
    reliability: "partial",
    region: "city2",
    text: "Пожар в жилом доме",
    type: "Предупреждение",
    likes: 0,
    comments: [],
  },
];

// Load persisted posts
try {
  const saved = JSON.parse(localStorage.getItem('postsData') || '[]');
  if (Array.isArray(saved) && saved.length) {
    postsData = saved;
  }
} catch (e) { console.warn('Failed to load posts from storage', e); }

function savePosts() {
  try { localStorage.setItem('postsData', JSON.stringify(postsData)); } catch (e) { /* ignore */ }
}

let currentUser = {
  name: "Иван",
  reputation: 800,
  region: "city1"
};

let mediaFile = null;
let mediaTypeSelected = null; // 'image' | 'video' | 'audio'
let mediaUrl = null; // data/object URL for preview and modal
let audioBlob = null;
let mediaRecorder = null;
let audioChunks = [];

const postText = document.getElementById('post-text');
const mediaPreview = document.getElementById('media-preview');
const imageUpload = document.getElementById('image-upload');
const videoUpload = document.getElementById('video-upload');
const recordAudioBtn = document.getElementById('record-audio');
const publishBtn = document.getElementById('publish-post');
const reputationLevel = document.getElementById('reputation-level');
const postVisibility = document.getElementById('post-visibility');
const postRegionSelect = document.getElementById('post-region');

const postsContainer = document.getElementById("posts");

function updateReputationDisplay() {
  const level = getReputationLevel(currentUser.reputation);
  if (reputationLevel) reputationLevel.textContent = level.name;
  if (postVisibility) postVisibility.textContent = level.visibility;

  const repScoreEl = document.getElementById('reputation-score');
  if (repScoreEl) repScoreEl.textContent = currentUser.reputation;

  const fillEl = document.getElementById('rep-gauge-fill');
  const labelEl = document.getElementById('rep-gauge-label');
  const percent = Math.max(0, Math.min(100, (currentUser.reputation / 1000) * 100));
  if (fillEl) fillEl.style.width = percent + '%';
  if (labelEl) labelEl.textContent = `${currentUser.reputation} / 1000`;
}

function getReputationLevel(score) {
  if (score >= 700) {
    return { name: 'Высокий', visibility: 'Уровень 3', className: 'reliability-high' };
  } else if (score >= 300) {
    return { name: 'Средний', visibility: 'Уровень 2', className: 'reliability-medium' };
  } else {
    return { name: 'Низкий', visibility: 'Уровень 1', className: 'reliability-low' };
  }
}

// Загрузка изображения
imageUpload.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    mediaFile = file;
    mediaTypeSelected = 'image';
    audioBlob = null;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      mediaUrl = event.target.result; // data URL
      mediaPreview.innerHTML = `
        <div class="media-item">
          <img src="${mediaUrl}" alt="Превью изображения">
          <button class="remove-media">×</button>
        </div>`;
      mediaPreview.querySelector('.remove-media').addEventListener('click', () => {
        clearSelectedMedia();
        imageUpload.value = '';
      });
    };
    reader.readAsDataURL(file);
  }
});

// Загрузка видео (как data URL для совместимости между вкладками)
if (videoUpload) {
  videoUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      mediaFile = file;
      mediaTypeSelected = 'video';
      audioBlob = null;
      const reader = new FileReader();
      reader.onload = (event) => {
        mediaUrl = event.target.result; // data URL
        mediaPreview.innerHTML = `
          <div class="media-item">
            <video controls>
              <source src="${mediaUrl}" type="${file.type}">
              Ваш браузер не поддерживает видео тег.
            </video>
            <button class="remove-media">×</button>
          </div>`;
        mediaPreview.querySelector('.remove-media').addEventListener('click', () => {
          clearSelectedMedia();
          if (videoUpload) videoUpload.value = '';
        });
      };
      reader.readAsDataURL(file);
    }
  });
}

function clearSelectedMedia() {
  mediaFile = null;
  mediaTypeSelected = null;
  mediaUrl = null;
  audioBlob = null;
  mediaPreview.innerHTML = '';
}

// Запись аудио
recordAudioBtn.addEventListener('click', async () => {
  if (!navigator.mediaDevices) {
    alert('Ваш браузер не поддерживает запись аудио');
    return;
  }

  if (!mediaRecorder) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream);
      audioChunks = [];
      
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.push(e.data);
      };
      
      mediaRecorder.onstop = () => {
        audioBlob = new Blob(audioChunks, { type: 'audio/wav' });
        mediaFile = null;
        mediaTypeSelected = 'audio';
        const reader = new FileReader();
        reader.onload = (event) => {
          mediaUrl = event.target.result; // data URL for cross-tab
          mediaPreview.innerHTML = `
            <div class="media-item">
              <audio controls src="${mediaUrl}"></audio>
              <button class="remove-media">×</button>
            </div>`;
          mediaPreview.querySelector('.remove-media').addEventListener('click', () => {
            clearSelectedMedia();
            mediaRecorder = null;
          });
        };
        reader.readAsDataURL(audioBlob);
      };
      
      mediaRecorder.start();
      recordAudioBtn.innerHTML = '⏹️ Остановить запись';
      recordAudioBtn.classList.add('recording');
    } catch (err) {
      console.error('Ошибка доступа к микрофону:', err);
      alert('Не удалось получить доступ к микрофону');
    }
  } else {
    mediaRecorder.stop();
    mediaRecorder.stream.getTracks().forEach(track => track.stop());
    mediaRecorder = null;
    recordAudioBtn.innerHTML = '🎤 Голос';
    recordAudioBtn.classList.remove('recording');
  }
});

// Публикация поста
publishBtn.addEventListener('click', () => {
  const text = postText.value.trim();
  const postRegion = postRegionSelect ? postRegionSelect.value : currentUser.region;

  if (!postRegion || postRegion === '') {
    alert('Пожалуйста, выберите регион для поста');
    return;
  }

  if (!text && !mediaFile && !audioBlob) {
    alert('Добавьте текст или медиафайл для публикации');
    return;
  }
  
  const level = getReputationLevel(currentUser.reputation);
  
  const newPost = {
    id: Date.now(),
    author: currentUser.name,
    reputation: currentUser.reputation,
    reliability: level.className.replace('reliability-', ''), // high/medium/low
    region: postRegion,
    text: text,
    mediaType: mediaTypeSelected, // 'image'|'video'|'audio'|null
    mediaUrl: mediaUrl || null,
    likes: 0,
    comments: [],
  };
  
  postsData.unshift(newPost);
  savePosts();
  
  postText.value = '';
  clearSelectedMedia();
  if (postRegionSelect) postRegionSelect.value = '';
  
  renderPosts();
  document.querySelector('[data-tab="feed"]').click();
  alert('Пост успешно опубликован!');
});

function reportPost(postId) {
  if (confirm('Отправить жалобу на этот пост? Модераторы рассмотрят её в ближайшее время.')) {
    const isReportJustified = Math.random() > 0.5;
    if (isReportJustified) {
      currentUser.reputation += 50;
      alert('Жалоба принята! Вам начислено 50 очков репутации.');
    } else {
      currentUser.reputation = Math.max(0, currentUser.reputation - 20);
      alert('Жалоба отклонена. С вас снято 20 очков репутации за ложную жалобу.');
    }
    updateReputationDisplay();
  }
}

function renderPosts(filterRegion = "all", filterReliability = "all") {
  postsContainer.innerHTML = "";

  const matchReliability = (postRel, filter) => {
    if (filter === "all") return true;
    const groups = { verified: ["verified", "high"], partial: ["partial", "medium"], weak: ["weak", "low"] };
    const allowed = groups[filter] || [];
    return allowed.includes(postRel);
  };

  const filtered = postsData.filter(post => {
    const regionOk = (filterRegion === "all" || post.region === filterRegion);
    const relOk = matchReliability(post.reliability, filterReliability);
    return regionOk && relOk;
  });

  filtered.forEach(post => {
    const level = getReputationLevel(post.reputation);
    const card = document.createElement("div");
    card.className = "post-card";
    card.dataset.id = post.id;
    
    let mediaContent = '';
    if (post.mediaType === 'image' && post.mediaUrl) {
      mediaContent = `<img src="${post.mediaUrl}" alt="Изображение" class="post-media">`;
    } else if (post.mediaType === 'video' && post.mediaUrl) {
      mediaContent = `
        <video controls class="post-media">
          <source src="${post.mediaUrl}" type="video/mp4">
          Ваш браузер не поддерживает видео тег.
        </video>`;
    } else if (post.mediaType === 'audio' && post.mediaUrl) {
      mediaContent = `
        <div class="audio-player">
          <audio controls class="post-media" src="${post.mediaUrl}"></audio>
        </div>`;
    }
    
    card.innerHTML = `
      <div class="post-header">
        <div class="post-meta">
          <span class="post-author">${post.author}</span>
          <span class="post-reliability ${level.className}">${level.visibility}</span>
          <span class="post-rep">Репутация: ${post.reputation}</span>
        </div>
        <button class="report-btn" data-action="report" data-id="${post.id}">
          <span>Пожаловаться</span>
        </button>
      </div>
      <div class="post-content">${post.text}</div>
      ${mediaContent}
      <div class="post-actions">
        <div class="post-stats">
          <button class="like-btn" data-action="like" data-id="${post.id}">👍 <span class="like-count">${post.likes}</span></button>
        </div>
      </div>`;
    
    postsContainer.appendChild(card);
  });
}

// Делегирование событий для карточек (клик для открытия и кнопки)
postsContainer.addEventListener('click', (e) => {
  const target = e.target;
  const card = target.closest('.post-card');
  if (!card) return;

  const postId = Number(card.dataset.id);

  if (target.closest('[data-action="report"]')) {
    reportPost(postId);
    return;
  }
  if (target.closest('[data-action="like"]')) {
    likePost(postId, card);
    return;
  }

  // Открытие поста в новой вкладке
  if (!target.closest('button')) {
    openPostNewTab(postId);
  }
});

function likePost(postId, cardEl) {
  const post = postsData.find(p => p.id === postId);
  if (!post) return;
  post.likes += 1;
  savePosts();
  const btn = cardEl.querySelector('.like-btn .like-count');
  if (btn) btn.textContent = post.likes;
}

// Open post in new tab
function openPostNewTab(postId) {
  window.open(`post.html?id=${postId}`, '_blank');
}

// Модалка
const modal = document.getElementById('post-modal');
const modalContent = document.getElementById('modal-content');
const modalClose = document.getElementById('modal-close');

function openPostModal(postId) {
  const post = postsData.find(p => p.id === postId);
  if (!post) return;
  const level = getReputationLevel(post.reputation);

  let mediaBlock = '';
  if (post.mediaType === 'image' && post.mediaUrl) {
    mediaBlock = `<img src="${post.mediaUrl}" alt="Изображение" class="post-media">`;
  } else if (post.mediaType === 'video' && post.mediaUrl) {
    mediaBlock = `<video controls class="post-media"><source src="${post.mediaUrl}" type="video/mp4"></video>`;
  } else if (post.mediaType === 'audio' && post.mediaUrl) {
    mediaBlock = `<audio controls class="post-media" src="${post.mediaUrl}"></audio>`;
  }

  const commentsHtml = (post.comments || []).map(c => `<div class="comment"><strong>${c.author}:</strong> ${c.text}</div>`).join('');

  modalContent.innerHTML = `
    <div class="modal-post">
      <div class="post-header">
        <div class="post-meta">
          <span class="post-author">${post.author}</span>
          <span class="post-reliability ${level.className}">${level.visibility}</span>
          <span class="post-rep">Репутация: ${post.reputation}</span>
        </div>
      </div>
      <div class="post-content">${post.text}</div>
      ${mediaBlock}
      <div class="post-actions">
        <button class="like-btn" id="modal-like">👍 <span>${post.likes}</span></button>
        <button class="report-btn" id="modal-report">Пожаловаться</button>
      </div>
      <div class="comments">
        <h4>Комментарии</h4>
        <div id="comments-list">${commentsHtml || '<em>Нет комментариев</em>'}</div>
        <div class="comment-form">
          <input type="text" id="comment-input" placeholder="Напишите комментарий...">
          <button id="comment-send">Отправить</button>
        </div>
      </div>
    </div>`;

  modal.setAttribute('aria-hidden', 'false');
  modal.classList.add('open');

  document.getElementById('modal-like').onclick = () => {
    post.likes += 1;
    document.getElementById('modal-like').querySelector('span').textContent = post.likes;
    // Обновим карточку в ленте
    const cardEl = document.querySelector(`.post-card[data-id="${post.id}"] .like-count`);
    if (cardEl) cardEl.textContent = post.likes;
    savePosts();
  };
  document.getElementById('modal-report').onclick = () => reportPost(post.id);
  document.getElementById('comment-send').onclick = () => {
    const inp = document.getElementById('comment-input');
    const val = (inp.value || '').trim();
    if (!val) return;
    post.comments.push({ author: currentUser.name, text: val });
    savePosts();
    const list = document.getElementById('comments-list');
    const item = document.createElement('div');
    item.className = 'comment';
    item.innerHTML = `<strong>${currentUser.name}:</strong> ${val}`;
    if (list.querySelector('em')) list.innerHTML = '';
    list.appendChild(item);
    inp.value = '';
  };
}

if (modalClose) modalClose.addEventListener('click', closeModal);
if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
function closeModal() {
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

updateReputationDisplay();
renderPosts();

// Фильтры
document.getElementById("filter-region").addEventListener("change", (e) => {
  renderPosts(e.target.value, document.getElementById("filter-reliability").value);
});
document.getElementById("filter-reliability").addEventListener("change", (e) => {
  renderPosts(document.getElementById("filter-region").value, e.target.value);
});

// Переключение вкладок
const buttons = document.querySelectorAll('nav button');
const tabs = document.querySelectorAll('.tab');

buttons.forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.getAttribute('data-tab');
    tabs.forEach(tab => tab.classList.remove('active'));
    document.getElementById(target).classList.add('active');
  });
});

// Форма профиля
document.getElementById('profile-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value;
  const age = document.getElementById('age').value;
  const region = document.getElementById('region').value;
  currentUser.name = username;
  currentUser.region = region;
  updateReputationDisplay();
  alert(`Профиль обновлён:\nИмя: ${username}\nВозраст: ${age}\nРегион: ${region}`);
});

// Синхронизация браслета
document.getElementById('sync-btn').addEventListener('click', () => {
  const status = document.getElementById('sync-status');
  status.textContent = "Браслет синхронизирован ✅";
});
