const STORAGE_KEY = 'sakura.events';

export function getRemaining(target, now) {
  const diff = target.getTime() - now.getTime();
  if (diff <= 0) {
    const isPast = diff < 0;
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast };
  }
  let s = Math.floor(diff / 1000);
  const days = Math.floor(s / 86400);
  s -= days * 86400;
  const hours = Math.floor(s / 3600);
  s -= hours * 3600;
  const minutes = Math.floor(s / 60);
  const seconds = s - minutes * 60;
  return { days, hours, minutes, seconds, isPast: false };
}

export function loadEvents() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEvents(events) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

export function addEvent(events, ev) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return [...events, { ...ev, id }];
}

export function deleteEvent(events, id) {
  return events.filter((e) => e.id !== id);
}

// ---- 浏览器端 UI 启动（Node 测试无 document，跳过）----
if (typeof document !== 'undefined') {
  const $ = (s) => document.querySelector(s);
  const state = { events: [], current: 0, petalTimer: null };

  function currentEv() {
    return state.events[state.current];
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function renderTitle() {
    const ev = currentEv();
    if (!ev) {
      $('#sc-title').textContent = '—';
      return;
    }
    const name = `${ev.title} ${ev.emoji || ''}`.trim();
    $('#sc-title').textContent = name;
    const r = getRemaining(new Date(ev.target), new Date());
    if (r.isPast) startPetals();
    else stopPetals();
  }

  function renderNumbers() {
    const ev = currentEv();
    if (!ev) {
      $('#sc-days').textContent = '—';
      $('#sc-hours').textContent = '—';
      $('#sc-mins').textContent = '—';
      $('#sc-secs').textContent = '—';
      return;
    }
    const r = getRemaining(new Date(ev.target), new Date());
    $('#sc-days').textContent = r.days;
    $('#sc-hours').textContent = pad(r.hours);
    $('#sc-mins').textContent = pad(r.minutes);
    $('#sc-secs').textContent = pad(r.seconds);
  }

  function renderDots() {
    const host = $('#sc-dots');
    host.innerHTML = '';
    state.events.forEach((ev, i) => {
      const dot = document.createElement('button');
      dot.className = 'dot' + (i === state.current ? ' dot-on' : '');
      dot.setAttribute('aria-label', `切换到 ${ev.title}`);
      dot.addEventListener('click', () => {
        setCurrent(i, i > state.current ? 1 : -1);
      });
      // 长按删除
      let pressTimer = null;
      const startPress = (e) => {
        e.preventDefault();
        pressTimer = setTimeout(() => {
          if (confirm(`删除「${ev.title}」？`)) {
            state.events = deleteEvent(state.events, ev.id);
            saveEvents(state.events);
            if (state.current >= state.events.length) {
              state.current = Math.max(0, state.events.length - 1);
            }
            renderAll();
          }
        }, 600);
      };
      const cancelPress = () => {
        if (pressTimer) {
          clearTimeout(pressTimer);
          pressTimer = null;
        }
      };
      dot.addEventListener('mousedown', startPress);
      dot.addEventListener('touchstart', startPress, { passive: false });
      dot.addEventListener('mouseup', cancelPress);
      dot.addEventListener('mouseleave', cancelPress);
      dot.addEventListener('touchend', cancelPress);
      dot.addEventListener('touchcancel', cancelPress);
      host.appendChild(dot);
    });
  }

  function setCurrent(next, direction) {
    // direction: 1=前进(滑入从右), -1=后退(滑入从左), 0=无动画
    if (next === state.current) return;
    const card = document.querySelector('.card');
    if (direction !== 0 && card) {
      card.classList.remove('anim-next', 'anim-prev');
      void card.offsetWidth; // 强制 reflow 以重放动画
      card.classList.add(direction > 0 ? 'anim-next' : 'anim-prev');
      setTimeout(() => card.classList.remove('anim-next', 'anim-prev'), 260);
    }
    state.current = next;
    renderAll();
  }

  function renderAll() {
    renderTitle();
    renderNumbers();
    renderDots();
  }

  function tick() {
    renderNumbers();
    renderTitle();
  }

  // 樱花瓣飘落（≤3 个动画元素）
  function startPetals() {
    if (state.petalTimer) return;
    const host = $('#sc-petals');
    host.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const p = document.createElement('span');
      p.className = 'petal';
      p.style.left = (10 + i * 30) + '%';
      p.style.animationDelay = (i * 1.6) + 's';
      host.appendChild(p);
    }
    state.petalTimer = setInterval(() => {
      // 5s 一次重新触发
      host.querySelectorAll('.petal').forEach((p, i) => {
        p.style.animation = 'none';
        // reflow
        void p.offsetWidth;
        p.style.animation = '';
      });
    }, 5000);
  }

  function stopPetals() {
    if (state.petalTimer) {
      clearInterval(state.petalTimer);
      state.petalTimer = null;
    }
    $('#sc-petals').innerHTML = '';
  }

  // 新建事件浮层
  function openModal() {
    $('#sc-modal').hidden = false;
    $('#sc-in-title').value = '';
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    $('#sc-in-date').value = `${yyyy}-${mm}-${dd}`;
    $('#sc-in-time').value = '00:00';
    $('#sc-in-emoji').value = '🌸';
    setTimeout(() => $('#sc-in-title').focus(), 50);
  }

  function closeModal() {
    $('#sc-modal').hidden = true;
  }

  function saveNew() {
    const title = $('#sc-in-title').value.trim();
    const date = $('#sc-in-date').value;
    const time = $('#sc-in-time').value || '00:00';
    const emoji = $('#sc-in-emoji').value.trim();
    if (!title || !date) {
      alert('标题和日期必填');
      return;
    }
    const ev = { title, target: new Date(`${date}T${time}:00`).toISOString(), emoji };
    state.events = addEvent(state.events, ev);
    saveEvents(state.events);
    state.current = state.events.length - 1;
    closeModal();
    renderAll();
  }

  // 首次启动：若无事件，种一个示例（旅行 ✈ 30 天后），让用户看到效果
  function bootstrap() {
    let evs = loadEvents();
    if (evs.length === 0) {
      const t = new Date();
      t.setDate(t.getDate() + 30);
      t.setHours(12, 0, 0, 0);
      evs = addEvent([], { title: '我们的旅行', target: t.toISOString(), emoji: '✈' });
      saveEvents(evs);
    }
    state.events = evs;
    state.current = 0;
    renderAll();
    setInterval(tick, 1000);

    $('#sc-add').addEventListener('click', openModal);
    $('#sc-cancel').addEventListener('click', closeModal);
    $('#sc-save').addEventListener('click', saveNew);
    $('#sc-modal').addEventListener('click', (e) => {
      if (e.target.id === 'sc-modal') closeModal();
    });

    // 左右滑动切换事件
    let touchStart = null;
    const SWIPE_THRESHOLD = 40;
    const card = document.querySelector('.card');
    card.addEventListener('touchstart', (e) => {
      if (e.target.closest('.add-btn, .dot, .del-btn, #sc-modal, .modal-card, input, button')) return;
      const t = e.touches[0];
      touchStart = { x: t.clientX, y: t.clientY, time: Date.now() };
    }, { passive: true });
    card.addEventListener('touchend', (e) => {
      if (!touchStart) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      const dt = Date.now() - touchStart.time;
      touchStart = null;
      if (dt > 600) return;
      if (Math.abs(dx) < SWIPE_THRESHOLD) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (dx < 0) {
        if (state.current < state.events.length - 1) {
          setCurrent(state.current + 1, 1);
        }
      } else {
        if (state.current > 0) {
          setCurrent(state.current - 1, -1);
        }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
}
