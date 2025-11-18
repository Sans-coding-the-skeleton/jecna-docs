// Client-side WebSocket and UI for Ječná Docs
(function(){
  const ws = new WebSocket(`ws://${location.host}`);
  let clientId = null;
  let color = '#000';
  let name = localStorage.getItem('jecna_name') || ('User-' + Math.floor(Math.random()*9000+1000));
  const statusEl = document.getElementById('status');
  const usersListEl = document.getElementById('usersList');
  const editor = document.getElementById('editor');
  const otherCursors = document.getElementById('other-cursors');
  const remoteSelections = new Map();

  function setStatus(connected){
    if(connected){
      statusEl.textContent = 'Connected';
      statusEl.className = 'connected';
      editor.contentEditable = 'true';
    } else {
      statusEl.textContent = 'Disconnected';
      statusEl.className = 'disconnected';
      editor.contentEditable = 'false';
    }
  }

  function sendJSON(obj){
    if(ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
  }

  ws.onopen = () => {
    setStatus(true);
  };
  ws.onclose = () => setStatus(false);
  ws.onerror = () => setStatus(false);

  ws.onmessage = (ev) => {
    let data = null;
    try { data = JSON.parse(ev.data); } catch(e){ console.warn('Invalid JSON', ev.data); return; }

    switch(data.type){
      case 'init':
        clientId = data.id; color = data.color;
        editor.textContent = data.text;
        // announce name
        sendJSON({ type: 'join', id: clientId, name });
        break;
      case 'users':
        renderUsers(data.users);
        break;
      case 'doc':
        if(data.id !== clientId){
          // naive: replace whole content
          const prev = editor.textContent;
          if(prev !== data.text){
            editor.textContent = data.text;
          }
        }
        break;
      case 'cursor':
        if(data.id === clientId) return;
        renderRemoteCursor(data.id, data.range);
        break;
      case 'pong':
        // ignore
        break;
    }
  };

  // Render connected users list
  function renderUsers(users){
    usersListEl.innerHTML = '';
    users.forEach(u => {
      const span = document.createElement('span');
      span.className = 'user-row';
      const dot = document.createElement('i'); dot.className = 'color-dot'; dot.style.background = u.color;
      span.appendChild(dot);
      const nameNode = document.createElement('span'); nameNode.textContent = u.name + (u.id === clientId ? ' (You)' : '');
      span.appendChild(nameNode);
      usersListEl.appendChild(span);
    });
  }

  // Debounce doc sends
  let docTimer = null;
  function scheduleDocSend(){
    if(docTimer) clearTimeout(docTimer);
    docTimer = setTimeout(()=>{
      sendJSON({ type: 'doc', id: clientId, text: editor.textContent });
    }, 200);
  }

  editor.addEventListener('input', () => {
    scheduleDocSend();
  });

  // Selection / cursor handling
  function getSelectionOffsets() {
    const sel = window.getSelection();
    if(!sel || sel.rangeCount === 0) return null;
    const range = sel.getRangeAt(0);
    // Compute offsets relative to editor's textContent
    const preRange = document.createRange();
    preRange.selectNodeContents(editor);
    preRange.setEnd(range.startContainer, range.startOffset);
    const start = preRange.toString().length;
    const end = start + range.toString().length;
    return { start, end };
  }

  function renderRemoteCursor(id, range){
    // Remove previous markers
    const existing = remoteSelections.get(id);
    if(existing && existing.nodes){
      existing.nodes.forEach(n => n.remove());
    }
    if(range == null) return;
    // Create highlight by walking text nodes and wrapping selected text in span
    const wrap = wrapRangeWithSpan(editor, range.start, range.end, 'selection-highlight', { background: clientsColor(id) });
    remoteSelections.set(id, { nodes: wrap });
  }

  // Map of known clients colors (updated via users list)
  let clientsColors = {};
  function clientsColor(id){ return clientsColors[id] || '#ff0'; }

  function wrapRangeWithSpan(root, startOffset, endOffset, className, styleObj){
    // Walk text nodes
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let curNode = walker.nextNode();
    let idx = 0;
    const created = [];
    while(curNode){
      const nextIdx = idx + curNode.textContent.length;
      if(nextIdx >= startOffset && endOffset > idx){
        // overlap
        const localStart = Math.max(0, startOffset - idx);
        const localEnd = Math.min(curNode.textContent.length, endOffset - idx);
        const text = curNode.textContent;
        const before = text.slice(0, localStart);
        const middle = text.slice(localStart, localEnd);
        const after = text.slice(localEnd);
        const parent = curNode.parentNode;
        if(before) parent.insertBefore(document.createTextNode(before), curNode);
        const span = document.createElement('span');
        span.className = className;
        span.textContent = middle;
        if(styleObj) Object.assign(span.style, styleObj);
        parent.insertBefore(span, curNode);
        created.push(span);
        if(after) parent.insertBefore(document.createTextNode(after), curNode);
        parent.removeChild(curNode);
        // Move walker to the last inserted 'after' text node
        curNode = walker.nextNode();
        idx = nextIdx; // approximate
        continue;
      }
      idx = nextIdx;
      curNode = walker.nextNode();
    }
    return created;
  }

  // Update client colors when users list arrives
  function updateClientColors(users){
    clientsColors = {};
    users.forEach(u => clientsColors[u.id] = u.color);
  }

  // Handle selection changes and send to server
  let selTimer = null;
  document.addEventListener('selectionchange', () => {
    if(selTimer) clearTimeout(selTimer);
    selTimer = setTimeout(()=>{
      const offsets = getSelectionOffsets();
      sendJSON({ type: 'cursor', id: clientId, range: offsets });
    }, 100);
  });

  // When users list arrives, update colors mapping
  const originalOnMessage = ws.onmessage;
  ws.onmessage = (ev) => {
    let data = null;
    try { data = JSON.parse(ev.data); } catch(e){ return originalOnMessage && originalOnMessage(ev); }
    if(data.type === 'users') updateClientColors(data.users);
    // call original handler logic
    originalOnMessage && originalOnMessage(ev);
  };

  // store name preference
  name = prompt('Zadejte své jméno:', name) || name;
  localStorage.setItem('jecna_name', name);

})();
