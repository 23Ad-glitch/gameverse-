// Wait for everything to load
window.addEventListener('load', function() {

  // 🔥 YOUR FIREBASE CONFIG (same as before)
  const firebaseConfig = {
    apiKey: "AIzaSyC5r6xNTj-kxoZ1UNh9KIuGB2M1l6wDNkQ",
    authDomain: "gamerverse-8b177.firebaseapp.com",
    projectId: "gamerverse-8b177",
    storageBucket: "gamerverse-8b177.firebasestorage.app",
    messagingSenderId: "744302430064",
    appId: "1:744302430064:web:58059e12791058ed4d71b5"
  };

  firebase.initializeApp(firebaseConfig);
  const auth = firebase.auth();
  const db = firebase.firestore();
  const storage = firebase.storage();
  const messaging = firebase.messaging();
  const app = document.getElementById('app');

  // Enable offline persistence
  db.enablePersistence().catch(err => {
    if (err.code === 'failed-precondition') {
      console.log('Multiple tabs open, persistence disabled');
    } else if (err.code === 'unimplemented') {
      console.log('Browser doesn\'t support persistence');
    }
  });

  // Global variables for infinite scroll
  let lastVisible = null;
  let loadingPosts = false;
  let hasMorePosts = true;

  // ---------- Helper: Format time ----------
  function formatTime(timestamp) {
    if (!timestamp) return 'now';
    const date = timestamp.toDate();
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    return `${days}d`;
  }

  // ---------- Optimistic like with sound ----------
  async function toggleLike(postId) {
    const user = auth.currentUser;
    if (!user) return;

    const sound = document.getElementById('likeSound');
    if (sound) sound.play().catch(() => {});

    const likeBtn = document.querySelector(`.likeBtn[data-post-id="${postId}"]`);
    const detailLikeBtn = document.querySelector(`#detailLikeBtn[data-post-id="${postId}"]`);

    let isLiked = false;
    let count = 0;
    if (likeBtn) {
      isLiked = likeBtn.classList.contains('liked');
      const span = likeBtn.querySelector('.likesCount');
      count = span ? parseInt(span.textContent) : 0;
    } else if (detailLikeBtn) {
      isLiked = detailLikeBtn.classList.contains('liked');
      const span = detailLikeBtn.querySelector('.detailLikesCount');
      count = span ? parseInt(span.textContent) : 0;
    } else {
      const postDoc = await db.collection('posts').doc(postId).get();
      if (!postDoc.exists) return;
      const p = postDoc.data();
      isLiked = p.likedBy?.includes(user.uid) || false;
      count = p.likesCount || 0;
    }

    const newLiked = !isLiked;
    const newCount = newLiked ? count + 1 : count - 1;

    if (likeBtn) {
      likeBtn.classList.toggle('liked', newLiked);
      likeBtn.querySelector('i').className = newLiked ? 'fas fa-heart' : 'far fa-heart';
      likeBtn.querySelector('.likesCount').textContent = newCount;
    }
    if (detailLikeBtn) {
      detailLikeBtn.classList.toggle('liked', newLiked);
      detailLikeBtn.querySelector('i').className = newLiked ? 'fas fa-heart' : 'far fa-heart';
      detailLikeBtn.querySelector('.detailLikesCount').textContent = newCount;
    }

    try {
      const ref = db.collection('posts').doc(postId);
      if (newLiked) {
        await ref.update({
          likedBy: firebase.firestore.FieldValue.arrayUnion(user.uid),
          likesCount: firebase.firestore.FieldValue.increment(1)
        });
      } else {
        await ref.update({
          likedBy: firebase.firestore.FieldValue.arrayRemove(user.uid),
          likesCount: firebase.firestore.FieldValue.increment(-1)
        });
      }
    } catch (error) {
      console.error(error);
      if (likeBtn) {
        likeBtn.classList.toggle('liked', isLiked);
        likeBtn.querySelector('i').className = isLiked ? 'fas fa-heart' : 'far fa-heart';
        likeBtn.querySelector('.likesCount').textContent = count;
      }
      if (detailLikeBtn) {
        detailLikeBtn.classList.toggle('liked', isLiked);
        detailLikeBtn.querySelector('i').className = isLiked ? 'fas fa-heart' : 'far fa-heart';
        detailLikeBtn.querySelector('.detailLikesCount').textContent = count;
      }
      alert('Like failed. Try again.');
    }
  }

  // ---------- Notification permission ----------
  async function requestNotificationPermission() {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      const token = await messaging.getToken();
      const user = auth.currentUser;
      if (user) await db.collection('profiles').doc(user.uid).update({ fcmToken: token });
    }
  }
  messaging.onMessage((payload) => {
    console.log('Message received. ', payload);
    const sound = document.getElementById('notificationSound');
    if (sound) sound.play().catch(e => console.log('Sound play failed:', e));
    alert(`${payload.notification.title}: ${payload.notification.body}`);
  });

  // ---------- Login ----------
  function showLogin() {
    app.innerHTML = `
      <div class="flex flex-col items-center justify-center min-h-screen p-4">
        <i class="fas fa-dragon text-6xl text-[#1d9bf0] mb-4"></i>
        <h1 class="text-3xl font-bold mb-2">Gamerverse</h1>
        <p class="text-[#71767b] mb-8">Connect with gamers worldwide</p>
        <div class="w-full max-w-sm space-y-3">
          <input type="email" id="email" placeholder="Email" class="x-input">
          <input type="password" id="password" placeholder="Password" class="x-input">
          <button id="loginBtn" class="btn-primary w-full">Log in</button>
          <button id="signupBtn" class="btn-secondary w-full">Create account</button>
        </div>
      </div>
    `;
    document.getElementById('loginBtn').onclick = () => {
      const email = document.getElementById('email').value;
      const pass = document.getElementById('password').value;
      auth.signInWithEmailAndPassword(email, pass).catch(e => alert(e.message));
    };
    document.getElementById('signupBtn').onclick = () => {
      const email = document.getElementById('email').value;
      const pass = document.getElementById('password').value;
      auth.createUserWithEmailAndPassword(email, pass).catch(e => alert(e.message));
    };
  }

  // ---------- Profile Setup ----------
  function showProfileSetup() {
    const user = auth.currentUser;
    if (!user) return showLogin();

    app.innerHTML = `
      <div class="p-4">
        <h2 class="text-xl font-bold mb-4">Complete your profile</h2>
        <div class="space-y-4">
          <input type="text" id="displayName" placeholder="Display Name" class="x-input">
          <div>
            <label class="block text-[#71767b] mb-2">Profile picture</label>
            <div class="flex items-center gap-3">
              <img id="profilePreview" src="https://via.placeholder.com/50" class="w-12 h-12 rounded-full object-cover border-2 border-[#1d9bf0] hidden">
              <div class="flex-1">
                <input type="file" id="profilePicInput" accept="image/*" class="hidden">
                <button type="button" id="profilePicButton" class="btn-secondary w-full py-2 text-sm">Choose File</button>
                <span id="profilePicName" class="text-xs text-[#71767b] mt-1 block"></span>
              </div>
            </div>
          </div>
          <input type="text" id="game" placeholder="Main game (e.g., Valorant)" class="x-input">
          <select id="rank" class="x-input">
            <option>Iron</option><option>Bronze</option><option>Silver</option><option>Gold</option>
            <option>Platinum</option><option>Diamond</option><option>Ascendant</option><option>Immortal</option><option>Radiant</option>
          </select>
          <input type="text" id="agents" placeholder="Agents/Champions (comma separated)" class="x-input">
          <select id="region" class="x-input">
            <option>NA</option><option>EU</option><option>Asia</option><option>SA</option><option>OCE</option>
          </select>
          <input type="text" id="liveStreamUrl" placeholder="Live stream URL (YouTube, Twitch...)" class="x-input">
          <button id="saveProfileBtn" class="btn-primary w-full">Save Profile</button>
        </div>
      </div>
    `;

    document.getElementById('profilePicButton').onclick = () => {
      document.getElementById('profilePicInput').click();
    };

    let selectedBase64 = null;
    document.getElementById('profilePicInput').onchange = function(e) {
      const file = e.target.files[0];
      const nameSpan = document.getElementById('profilePicName');
      const preview = document.getElementById('profilePreview');
      if (file) {
        nameSpan.textContent = file.name;
        const reader = new FileReader();
        reader.onload = (event) => {
          selectedBase64 = event.target.result;
          preview.src = selectedBase64;
          preview.classList.remove('hidden');
        };
        reader.readAsDataURL(file);
      } else {
        nameSpan.textContent = '';
        preview.classList.add('hidden');
        selectedBase64 = null;
      }
    };

    document.getElementById('saveProfileBtn').onclick = async () => {
      const displayName = document.getElementById('displayName').value;
      const game = document.getElementById('game').value;
      const rank = document.getElementById('rank').value;
      const agents = document.getElementById('agents').value.split(',').map(s => s.trim());
      const region = document.getElementById('region').value;
      const liveStreamUrl = document.getElementById('liveStreamUrl').value.trim() || null;

      const nameKeywords = displayName.toLowerCase().split(/\W+/).filter(w => w.length > 2);
      await db.collection('profiles').doc(user.uid).set({
        displayName, game, rank, agents, region, email: user.email,
        photoBase64: selectedBase64 || null,
        averageRating: 0, totalRatings: 0,
        theme: 'dark',
        liveStreamUrl,
        nameKeywords
      });
      showHomeFeed();
    };
  }
  
  // ---------- Profile (own) ----------
  function showProfile() {
    const user = auth.currentUser;
    if (!user) return showLogin();
    db.collection('profiles').doc(user.uid).get().then(doc => {
      if (!doc.exists) return showProfileSetup();
      const p = doc.data();
      const currentTheme = p.theme || 'dark';
      const avatar = p.photoBase64
        ? `<img src="${p.photoBase64}" class="w-20 h-20 rounded-full mx-auto">`
        : `<div class="w-20 h-20 rounded-full bg-[#1d9bf0] mx-auto flex items-center justify-center text-white text-3xl font-bold">${p.displayName.charAt(0).toUpperCase()}</div>`;

      const embedHtml = p.liveStreamUrl ? getStreamEmbedHtml(p.liveStreamUrl) : null;
      const embedSection = embedHtml ? `
        <div class="mt-4">
          <h3 class="font-bold mb-2">Live Stream</h3>
          <div class="relative pt-[56.25%] bg-gray-800 rounded-lg overflow-hidden">
            ${embedHtml}
          </div>
        </div>
      ` : '';

      app.innerHTML = `
        <div class="min-h-screen">
          <div class="x-header">
            <h1>Profile</h1>
            <button id="logoutBtn" class="profile-btn"><i class="fas fa-sign-out-alt"></i></button>
          </div>
          <div class="p-4 text-center">
            ${avatar}
            <h2 class="text-2xl font-bold mt-2">${p.displayName}</h2>
            <div class="mt-2">
              <span class="text-yellow-400">★</span> 
              ${p.averageRating ? p.averageRating.toFixed(1) : 'No ratings'} 
              (${p.totalRatings || 0} ratings)
            </div>
            <div class="flex justify-center gap-2 mt-2 text-sm">
              <span class="bg-[#1d9bf0]/20 text-[#1d9bf0] px-3 py-1 rounded-full">${p.game || 'Any'}</span>
              <span class="bg-[#2f3336] px-3 py-1 rounded-full">${p.rank || 'N/A'}</span>
              <span class="bg-[#2f3336] px-3 py-1 rounded-full">${p.region || 'N/A'}</span>
            </div>
            <div class="mt-6 text-left max-w-sm mx-auto">
              <p><span class="font-bold">Agents:</span> ${p.agents?.join(', ') || 'N/A'}</p>
              <p class="mt-2"><span class="font-bold">Email:</span> ${p.email}</p>
            </div>
            <button id="editProfileBtn" class="btn-secondary mt-6">Edit Profile</button>
            <button id="themeToggleBtn" class="btn-secondary mt-2">${currentTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</button>
            ${embedSection}
          </div>
          <div class="bottom-nav">
            <button class="nav-item" id="navHome"><i class="fas fa-home"></i></button>
            <button class="nav-item" id="navFind"><i class="fas fa-search"></i></button>
            <button class="nav-item" id="navCommunities"><i class="fas fa-users"></i></button>
            <button class="nav-item" id="navFriends"><i class="fas fa-user-friends"></i></button>
            <button class="nav-item" id="navLive"><i class="fas fa-video"></i></button>
            <button class="nav-item" id="navNews"><i class="fas fa-newspaper"></i></button>
            <button class="nav-item" id="navTournaments"><i class="fas fa-trophy"></i></button>
            <button class="nav-item active" id="navProfile"><i class="fas fa-user"></i></button>
          </div>
        </div>
      `;
      document.getElementById('logoutBtn').onclick = () => auth.signOut();
      document.getElementById('navHome').onclick = showHomeFeed;
      document.getElementById('navFind').onclick = showFindTeammates;
      document.getElementById('navCommunities').onclick = showCommunitiesScreen;
      document.getElementById('navFriends').onclick = showFriendsScreen;
      document.getElementById('navLive').onclick = showLiveScreen;
      document.getElementById('navNews').onclick = showNewsScreen;
      document.getElementById('navTournaments').onclick = showTournamentsScreen;
      document.getElementById('navProfile').onclick = showProfile;
      document.getElementById('editProfileBtn').onclick = showProfileSetup;

      const themeBtn = document.getElementById('themeToggleBtn');
      themeBtn.onclick = async () => {
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        await db.collection('profiles').doc(user.uid).update({ theme: newTheme });
        applyTheme(newTheme);
        themeBtn.textContent = newTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
      };
    });
  }

  // ---------- Create a new post (with keywords and video embed) ----------
  async function createPost(content, displayName, photoBase64, imageFile, videoLink) {
    const user = auth.currentUser;
    if (!user) return;
    let imageBase64 = null;
    if (imageFile) {
      imageBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(imageFile);
      });
    }
    const keywords = content.toLowerCase().split(/\W+/).filter(w => w.length > 2);
    let embedHtml = null;
    if (videoLink) embedHtml = getStreamEmbedHtml(videoLink);
    await db.collection('posts').add({
      userId: user.uid, displayName, photoBase64: photoBase64 || null,
      content, imageBase64, embedHtml, videoLink: videoLink || null,
      timestamp: firebase.firestore.FieldValue.serverTimestamp(),
      likesCount: 0, likedBy: [], keywords
    });
  }

  // Helper for video embeds (supports multiple platforms)
  function getStreamEmbedHtml(url) {
    if (!url) return null;
    // Twitch channel
    let match = url.match(/twitch\.tv\/([^\/\?]+)/);
    if (match && !url.includes('/clip/')) {
      const channel = match[1];
      return `<iframe src="https://player.twitch.tv/?channel=${channel}&parent=${window.location.hostname}" class="w-full h-full" frameborder="0" allowfullscreen></iframe>`;
    }
    // Twitch clip
    match = url.match(/twitch\.tv\/(?:clips\/)([a-zA-Z0-9_-]+)/);
    if (match) {
      const clipId = match[1];
      return `<iframe src="https://clips.twitch.tv/embed?clip=${clipId}&parent=${window.location.hostname}" class="w-full h-full" frameborder="0" allowfullscreen></iframe>`;
    }
    // YouTube video
    match = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/);
    if (match) {
      const videoId = match[1];
      return `<iframe src="https://www.youtube.com/embed/${videoId}" class="w-full h-full" frameborder="0" allowfullscreen></iframe>`;
    }
    // YouTube channel link
    if (url.includes('youtube.com/channel/') || url.includes('youtube.com/@')) {
      return `<a href="${url}" target="_blank" class="text-[#1d9bf0]">Watch on YouTube</a>`;
    }
    // Trovo
    match = url.match(/trovo\.live\/([^\/\?]+)/);
    if (match) {
      const channel = match[1];
      return `<iframe src="https://player.trovo.live/${channel}" class="w-full h-full" frameborder="0" allowfullscreen></iframe>`;
    }
    // Facebook Gaming (link)
    if (url.includes('facebook.com') && (url.includes('/watch/') || url.includes('/video/'))) {
      return `<a href="${url}" target="_blank" class="text-[#1d9bf0]">Watch on Facebook</a>`;
    }
    // Kick
    if (url.includes('kick.com')) {
      return `<a href="${url}" target="_blank" class="text-[#1d9bf0]">Watch on Kick</a>`;
    }
    return `<a href="${url}" target="_blank" class="text-[#1d9bf0]">Watch stream</a>`;
  }

  // ---------- Load posts (real-time, infinite scroll) ----------
  function loadPosts(isInitial = true) {
    if (loadingPosts) return;
    loadingPosts = true;
    const feed = document.getElementById('postsFeed');
    if (!feed) { loadingPosts = false; return; }
    const user = auth.currentUser;
    if (!user) { loadingPosts = false; return; }
    let query = db.collection('posts').orderBy('timestamp', 'desc');
    if (!isInitial && lastVisible) query = query.startAfter(lastVisible);
    const unsubscribe = query.limit(5).onSnapshot(snapshot => {
      if (snapshot.empty) {
        if (isInitial) feed.innerHTML = '<div class="text-center py-10 text-[#71767b]">No posts yet. Be the first!</div>';
        removeLoadingSpinner();
        loadingPosts = false;
        return;
      }
      lastVisible = snapshot.docs[snapshot.docs.length - 1];
      let html = '';
      snapshot.forEach(doc => {
        const p = doc.data();
        const id = doc.id;
        const time = p.timestamp ? formatTime(p.timestamp) : 'now';
        const liked = p.likedBy?.includes(user.uid);
        const likeClass = liked ? 'liked' : '';
        const likeIcon = liked ? 'fas fa-heart' : 'far fa-heart';
        const avatar = p.photoBase64
          ? `<img src="${p.photoBase64}" class="post-avatar">`
          : `<div class="post-avatar flex items-center justify-center text-white font-bold">${p.displayName?.charAt(0).toUpperCase() || '?'}</div>`;
        html += `
          <div class="post-card">
            ${avatar}
            <div class="post-content">
              <div class="post-header">
                <span class="post-name">${p.displayName || 'Unknown'}</span>
                <span class="post-time">· ${time}</span>
              </div>
              <div class="post-body">${p.content}</div>
              ${p.imageBase64 ? `<div class="post-media"><img src="${p.imageBase64}" loading="lazy"></div>` : ''}
              ${p.embedHtml ? `<div class="post-media mt-2">${p.embedHtml}</div>` : ''}
              <div class="post-actions">
                <button class="action-btn likeBtn ${likeClass}" data-post-id="${id}">
                  <i class="${likeIcon}"></i><span class="likesCount">${p.likesCount || 0}</span>
                </button>
                <button class="action-btn viewCommentsBtn" data-post-id="${id}"><i class="far fa-comment"></i></button>
                ${user.uid === p.userId ? `
                  <button class="action-btn editPostBtn" data-post-id="${id}"><i class="fas fa-edit"></i></button>
                  <button class="action-btn deletePostBtn" data-post-id="${id}"><i class="fas fa-trash-alt"></i></button>
                ` : ''}
              </div>
            </div>
          </div>
        `;
      });
      if (isInitial) feed.innerHTML = html;
      else feed.innerHTML += html;
      removeLoadingSpinner();

      document.querySelectorAll('.likeBtn').forEach(btn => { btn.onclick = (e) => { e.stopPropagation(); toggleLike(btn.dataset.postId); }; });
      document.querySelectorAll('.viewCommentsBtn').forEach(btn => { btn.onclick = (e) => { e.stopPropagation(); showPostDetail(btn.dataset.postId); }; });
      document.querySelectorAll('.editPostBtn').forEach(btn => { btn.onclick = (e) => { e.stopPropagation(); editPost(btn.dataset.postId); }; });
      document.querySelectorAll('.deletePostBtn').forEach(btn => { btn.onclick = async (e) => { e.stopPropagation(); if (confirm('Delete this post?')) await db.collection('posts').doc(btn.dataset.postId).delete(); }; });

      if (snapshot.docs.length === 5) addLoadingSpinner();
      else { removeLoadingSpinner(); hasMorePosts = false; }
      loadingPosts = false;
    }, error => { console.error('Snapshot error:', error); feed.innerHTML = '<p class="text-red-500">Error loading posts.</p>'; loadingPosts = false; });
    window.postsUnsubscribe = unsubscribe;
  }

  function addLoadingSpinner() {
    if (!document.getElementById('infinite-scroll-spinner')) {
      const spinner = document.createElement('div');
      spinner.id = 'infinite-scroll-spinner';
      spinner.className = 'flex justify-center py-4';
      spinner.innerHTML = '<div class="spinner w-6 h-6"></div>';
      document.getElementById('postsFeed').parentNode.appendChild(spinner);
    }
  }
  function removeLoadingSpinner() {
    const spinner = document.getElementById('infinite-scroll-spinner');
    if (spinner) spinner.remove();
  }

  async function editPost(postId) {
    const postDoc = await db.collection('posts').doc(postId).get();
    if (!postDoc.exists) return;
    const post = postDoc.data();
    const newContent = prompt('Edit your post:', post.content);
    if (newContent !== null && newContent.trim() !== '') {
      await db.collection('posts').doc(postId).update({ content: newContent.trim() });
    }
  }

  // ---------- Post detail with comments ----------
  function showPostDetail(postId) {
    const user = auth.currentUser;
    if (!user) return showLogin();
    db.collection('posts').doc(postId).get().then(doc => {
      if (!doc.exists) { alert('Post not found'); showHomeFeed(); return; }
      const p = doc.data();
      app.innerHTML = `
        <div class="min-h-screen">
          <div class="detail-header"><button class="back-btn" id="backBtn"><i class="fas fa-arrow-left"></i></button><h2>Post</h2></div>
          <div class="post-card">
            ${p.photoBase64 ? `<img src="${p.photoBase64}" class="post-avatar">` : `<div class="post-avatar flex items-center justify-center text-white font-bold">${p.displayName?.charAt(0).toUpperCase() || '?'}</div>`}
            <div class="post-content">
              <div class="post-header"><span class="post-name">${p.displayName}</span><span class="post-time">· ${p.timestamp ? formatTime(p.timestamp) : ''}</span></div>
              <div class="post-body">${p.content}</div>
              ${p.imageBase64 ? `<div class="post-media"><img src="${p.imageBase64}"></div>` : ''}
              ${p.embedHtml ? `<div class="post-media mt-2">${p.embedHtml}</div>` : ''}
              <div class="post-actions"><button id="detailLikeBtn" class="action-btn ${p.likedBy?.includes(user.uid) ? 'liked' : ''}" data-post-id="${postId}"><i class="${p.likedBy?.includes(user.uid) ? 'fas' : 'far'} fa-heart"></i><span class="detailLikesCount">${p.likesCount || 0}</span></button></div>
            </div>
          </div>
          <div class="p-4"><div id="detailCommentsContainer" class="space-y-4"></div></div>
          <div class="sticky bottom-0 bg-black border-t p-3 flex gap-2"><input type="text" id="detailCommentInput" class="x-input flex-1" placeholder="Post your reply"><button id="detailPostCommentBtn" class="btn-primary">Reply</button></div>
        </div>
      `;
      document.getElementById('backBtn').onclick = showHomeFeed;
      document.getElementById('detailLikeBtn').onclick = () => toggleLike(postId);
      document.getElementById('detailPostCommentBtn').onclick = async () => {
        const input = document.getElementById('detailCommentInput');
        const content = input.value.trim();
        if (!content) return;
        const userDoc = await db.collection('profiles').doc(user.uid).get();
        const displayName = userDoc.exists ? userDoc.data().displayName : 'Unknown';
        const photoBase64 = userDoc.exists ? userDoc.data().photoBase64 : null;
        await db.collection('posts').doc(postId).collection('comments').add({ userId: user.uid, displayName, photoBase64, content, parentId: null, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
        input.value = '';
      };
      db.collection('posts').doc(postId).onSnapshot(doc => {
        if (doc.exists) {
          const up = doc.data();
          const btn = document.getElementById('detailLikeBtn');
          if (btn) {
            const liked = up.likedBy?.includes(user.uid);
            btn.className = `action-btn ${liked ? 'liked' : ''}`;
            btn.innerHTML = `<i class="${liked ? 'fas' : 'far'} fa-heart"></i> <span class="detailLikesCount">${up.likesCount || 0}</span>`;
          }
        }
      });
      loadDetailComments(postId);
    });
  }
  
  // ---------- Load comments with replies (simplified) ----------
  function loadDetailComments(postId) {
    const container = document.getElementById('detailCommentsContainer');
    if (!container) return;
    db.collection('posts').doc(postId).collection('comments').orderBy('timestamp', 'asc').onSnapshot(snapshot => {
      const all = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const top = all.filter(c => !c.parentId);
      const replies = all.filter(c => c.parentId);
      function renderComment(comment, depth = 0) {
        const indent = depth * 20;
        const time = comment.timestamp ? formatTime(comment.timestamp) : 'now';
        const avatar = comment.photoBase64 ? `<img src="${comment.photoBase64}" class="w-6 h-6 rounded-full">` : `<div class="w-6 h-6 rounded-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${comment.displayName?.charAt(0).toUpperCase() || '?'}</div>`;
        return `
          <div class="flex gap-2" style="margin-left: ${indent}px;">
            ${avatar}
            <div class="flex-1">
              <div class="flex items-center gap-1"><span class="font-bold text-sm">${comment.displayName}</span><span class="text-xs text-[#71767b]">· ${time}</span></div>
              <p class="text-sm">${comment.content}</p>
              <button class="text-xs text-[#1d9bf0] mt-1 reply-toggle" data-post="${postId}" data-comment="${comment.id}">Reply</button>
              <div id="replyForm-${postId}-${comment.id}" class="hidden mt-2"><input type="text" id="replyInput-${postId}-${comment.id}" class="x-input text-sm" placeholder="Write a reply..."><button class="btn-primary text-sm mt-1" onclick="addReply('${postId}', '${comment.id}')">Reply</button></div>
              <div id="replies-${postId}-${comment.id}" class="mt-2 space-y-2"></div>
            </div>
          </div>
        `;
      }
      let html = '';
      top.forEach(c => html += renderComment(c, 0));
      container.innerHTML = html || '<p class="text-[#71767b] text-center">No replies yet.</p>';
      function insertReplies(comment, depth) {
        const replyContainer = document.getElementById(`replies-${postId}-${comment.id}`);
        if (replyContainer) {
          const child = replies.filter(r => r.parentId === comment.id);
          child.forEach(r => { replyContainer.innerHTML += renderComment(r, depth+1); insertReplies(r, depth+1); });
        }
      }
      top.forEach(c => insertReplies(c, 0));
      document.querySelectorAll('.reply-toggle').forEach(btn => {
        btn.onclick = () => { const pid = btn.dataset.post, cid = btn.dataset.comment; const form = document.getElementById(`replyForm-${pid}-${cid}`); if (form) form.classList.toggle('hidden'); };
      });
    });
  }

  window.addReply = async function(postId, parentId) {
    const user = auth.currentUser;
    if (!user) return;
    const input = document.getElementById(`replyInput-${postId}-${parentId}`);
    const content = input.value.trim();
    if (!content) return;
    const userDoc = await db.collection('profiles').doc(user.uid).get();
    const displayName = userDoc.exists ? userDoc.data().displayName : 'Unknown';
    const photoBase64 = userDoc.exists ? userDoc.data().photoBase64 : null;
    await db.collection('posts').doc(postId).collection('comments').add({ userId: user.uid, displayName, photoBase64, content, parentId, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
    input.value = '';
  };

  // ---------- Home Feed ----------
  function showHomeFeed() {
    const user = auth.currentUser;
    if (!user) return showLogin();
    db.collection('profiles').doc(user.uid).get().then(doc => {
      if (!doc.exists) return showProfileSetup();
      const profile = doc.data();
      app.innerHTML = `
        <div class="min-h-screen">
          <div class="x-header"><h1>Gamerverse</h1><div class="flex gap-3"><button id="searchBtn" class="text-white text-xl"><i class="fas fa-search"></i></button><button id="headerProfileBtn" class="profile-btn">${profile.photoBase64 ? `<img src="${profile.photoBase64}" class="w-full h-full object-cover">` : `<div class="w-full h-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${profile.displayName.charAt(0).toUpperCase()}</div>`}</button></div></div>
          <div id="storiesRow" class="stories-row"><div class="story-item" id="createStoryBtn"><div class="story-avatar"><i class="fas fa-plus"></i></div><span class="story-name">Create</span></div></div>
          <div id="postComposerPlaceholder" class="composer-placeholder"><div class="composer-avatar">${profile.photoBase64 ? `<img src="${profile.photoBase64}" class="w-full h-full object-cover rounded-full">` : `<div class="w-full h-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${profile.displayName.charAt(0).toUpperCase()}</div>`}</div><div class="composer-input">What's happening?</div></div>
          <div id="postComposer" class="glass-card p-3 mt-2 hidden">
            <div class="flex items-start gap-3"><div class="composer-avatar">${profile.photoBase64 ? `<img src="${profile.photoBase64}" class="w-full h-full object-cover rounded-full">` : `<div class="w-full h-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${profile.displayName.charAt(0).toUpperCase()}</div>`}</div>
            <div class="flex-1"><textarea id="postTextarea" rows="3" placeholder="What's on your mind?" class="x-input w-full resize-none mb-2"></textarea>
            <div class="flex items-center gap-2 mb-2"><input type="file" id="postImageInput" accept="image/*" class="hidden"><button id="chooseImageBtn" class="btn-secondary text-sm py-1 px-3"><i class="fas fa-image mr-1"></i>Add Photo</button><span id="imageFileName" class="text-xs text-[#71767b]"></span></div>
            <div><input type="text" id="postVideoLink" class="x-input text-sm py-1 px-3" placeholder="Video link (YouTube, Twitch...)"></div>
            <div id="imagePreviewContainer" class="hidden mb-2"><img id="postImagePreview" class="max-h-40 rounded object-contain"></div>
            <div class="flex justify-end gap-2"><button id="cancelPostBtn" class="btn-secondary py-1 px-3 text-sm">Cancel</button><button id="postSubmitBtn" class="btn-primary py-1 px-3 text-sm">Post</button></div></div></div>
          </div>
          <div id="postsFeed" class="posts-feed"></div>
          <div class="bottom-nav">
            <button class="nav-item active" id="navHome"><i class="fas fa-home"></i></button>
            <button class="nav-item" id="navFind"><i class="fas fa-search"></i></button>
            <button class="nav-item" id="navCommunities"><i class="fas fa-users"></i></button>
            <button class="nav-item" id="navFriends"><i class="fas fa-user-friends"></i></button>
            <button class="nav-item" id="navLive"><i class="fas fa-video"></i></button>
            <button class="nav-item" id="navNews"><i class="fas fa-newspaper"></i></button>
            <button class="nav-item" id="navTournaments"><i class="fas fa-trophy"></i></button>
            <button class="nav-item" id="navProfile"><i class="fas fa-user"></i></button>
          </div>
        </div>
      `;
      document.getElementById('searchBtn').onclick = showSearchScreen;
      document.getElementById('headerProfileBtn').onclick = showProfile;
      document.getElementById('navHome').onclick = showHomeFeed;
      document.getElementById('navFind').onclick = showFindTeammates;
      document.getElementById('navCommunities').onclick = showCommunitiesScreen;
      document.getElementById('navFriends').onclick = showFriendsScreen;
      document.getElementById('navLive').onclick = showLiveScreen;
      document.getElementById('navNews').onclick = showNewsScreen;
      document.getElementById('navTournaments').onclick = showTournamentsScreen;
      document.getElementById('navProfile').onclick = showProfile;

      const placeholder = document.getElementById('postComposerPlaceholder'), composer = document.getElementById('postComposer');
      placeholder.onclick = () => { placeholder.classList.add('hidden'); composer.classList.remove('hidden'); };
      document.getElementById('cancelPostBtn').onclick = () => { composer.classList.add('hidden'); placeholder.classList.remove('hidden'); document.getElementById('postTextarea').value = ''; document.getElementById('postImageInput').value = ''; document.getElementById('postVideoLink').value = ''; document.getElementById('imagePreviewContainer').classList.add('hidden'); document.getElementById('imageFileName').textContent = ''; };
      document.getElementById('chooseImageBtn').onclick = () => { document.getElementById('postImageInput').click(); };
      document.getElementById('postImageInput').onchange = function(e) {
        const file = e.target.files[0], fileNameSpan = document.getElementById('imageFileName'), previewContainer = document.getElementById('imagePreviewContainer'), previewImg = document.getElementById('postImagePreview');
        if (file) { fileNameSpan.textContent = file.name; const reader = new FileReader(); reader.onload = e => { previewImg.src = e.target.result; previewContainer.classList.remove('hidden'); }; reader.readAsDataURL(file); }
        else { fileNameSpan.textContent = ''; previewContainer.classList.add('hidden'); }
      };
      document.getElementById('postSubmitBtn').onclick = async () => {
        const textarea = document.getElementById('postTextarea'), content = textarea.value.trim(), fileInput = document.getElementById('postImageInput'), file = fileInput.files[0], videoLink = document.getElementById('postVideoLink').value.trim();
        if (!content && !file && !videoLink) { alert("Please write something or add media."); return; }
        try { await createPost(content, profile.displayName, profile.photoBase64, file, videoLink); } catch (err) { console.error(err); alert('Failed to create post.'); }
        finally { textarea.value = ''; fileInput.value = ''; document.getElementById('postVideoLink').value = ''; document.getElementById('imagePreviewContainer').classList.add('hidden'); document.getElementById('imageFileName').textContent = ''; composer.classList.add('hidden'); placeholder.classList.remove('hidden'); }
      };
      loadStories();
      loadPosts(true);
    });
  }

  // ---------- Load Stories (real-time) ----------
  function loadStories() {
    const storiesRow = document.getElementById('storiesRow');
    if (!storiesRow) return;
    const now = firebase.firestore.Timestamp.now();
    db.collection('stories').where('expiresAt', '>', now).orderBy('expiresAt', 'asc').limit(10).onSnapshot(snapshot => {
      let html = `<div class="story-item" id="createStoryBtn"><div class="story-avatar"><i class="fas fa-plus"></i></div><span class="story-name">Create</span></div>`;
      snapshot.forEach(doc => {
        const story = doc.data();
        html += `<div class="story-item" data-story-id="${doc.id}"><div class="story-avatar">${story.photoBase64 ? `<img src="${story.photoBase64}" class="w-full h-full object-cover rounded-full">` : `<div class="w-full h-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold">${story.displayName.charAt(0).toUpperCase()}</div>`}</div><span class="story-name">${story.displayName}</span></div>`;
      });
      storiesRow.innerHTML = html;
      storiesRow.onclick = (e) => { const target = e.target.closest('.story-item'); if (!target) return; if (target.id === 'createStoryBtn') showStoryComposer(); else if (target.dataset.storyId) showStoryViewer(target.dataset.storyId); };
    });
  }

  // ---------- Story Composer ----------
  function showStoryComposer() {
    const user = auth.currentUser;
    if (!user) return showLogin();
    db.collection('profiles').doc(user.uid).get().then(doc => {
      if (!doc.exists) return showProfileSetup();
      const profile = doc.data();
      app.innerHTML = `<div class="min-h-screen"><div class="detail-header"><button id="backBtn" class="back-btn"><i class="fas fa-arrow-left"></i></button><h2>Create Story</h2></div><div class="p-4"><div class="flex items-start gap-3"><div class="composer-avatar">${profile.photoBase64 ? `<img src="${profile.photoBase64}" class="w-10 h-10 rounded-full object-cover">` : `<div class="w-10 h-10 rounded-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${profile.displayName.charAt(0).toUpperCase()}</div>`}</div><div class="flex-1"><textarea id="storyTextarea" rows="3" placeholder="Add a caption..." class="x-input w-full resize-none mb-2"></textarea><div class="flex items-center gap-2 mb-2"><input type="file" id="storyImageInput" accept="image/*" class="hidden"><button id="chooseStoryImageBtn" class="btn-secondary text-sm py-1 px-3"><i class="fas fa-image mr-1"></i>Choose Image</button><span id="storyFileName" class="text-xs text-[#71767b]"></span></div><div id="storyImagePreviewContainer" class="hidden mb-2"><img id="storyImagePreview" class="max-h-60 rounded object-contain"></div><div class="flex justify-end gap-2"><button id="cancelStoryBtn" class="btn-secondary py-1 px-3 text-sm">Cancel</button><button id="postStoryBtn" class="btn-primary py-1 px-3 text-sm">Post Story</button></div></div></div></div></div>`;
      document.getElementById('backBtn').onclick = showHomeFeed;
      document.getElementById('chooseStoryImageBtn').onclick = () => { document.getElementById('storyImageInput').click(); };
      let selectedImageBase64 = null;
      document.getElementById('storyImageInput').onchange = function(e) {
        const file = e.target.files[0];
        const nameSpan = document.getElementById('storyFileName');
        const previewContainer = document.getElementById('storyImagePreviewContainer');
        const previewImg = document.getElementById('storyImagePreview');
        if (file) {
          nameSpan.textContent = file.name;
          const reader = new FileReader();
          reader.onload = (event) => { selectedImageBase64 = event.target.result; previewImg.src = selectedImageBase64; previewContainer.classList.remove('hidden'); };
          reader.readAsDataURL(file);
        } else { nameSpan.textContent = ''; previewContainer.classList.add('hidden'); selectedImageBase64 = null; }
      };
      document.getElementById('cancelStoryBtn').onclick = showHomeFeed;
      document.getElementById('postStoryBtn').onclick = async () => {
        const caption = document.getElementById('storyTextarea').value.trim();
        if (!selectedImageBase64) { alert('Please select an image.'); return; }
        const expiresAt = new Date(); expiresAt.setHours(expiresAt.getHours() + 24);
        await db.collection('stories').add({ userId: user.uid, displayName: profile.displayName, photoBase64: profile.photoBase64 || null, imageBase64: selectedImageBase64, caption, timestamp: firebase.firestore.FieldValue.serverTimestamp(), expiresAt: firebase.firestore.Timestamp.fromDate(expiresAt) });
        showHomeFeed();
      };
    });
  }

  function showStoryViewer(storyId) {
    const user = auth.currentUser;
    if (!user) return;
    db.collection('stories').doc(storyId).get().then(doc => {
      if (!doc.exists) { alert('Story not found'); return; }
      const story = doc.data();
      const viewer = document.createElement('div');
      viewer.className = 'fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center p-4';
      viewer.innerHTML = `<div class="relative max-w-lg w-full"><button class="absolute top-2 right-2 text-white text-2xl z-10" id="closeStoryBtn">&times;</button><img src="${story.imageBase64}" class="w-full rounded-lg max-h-[80vh] object-contain"><div class="mt-4 text-white text-center"><p class="font-bold">${story.displayName}</p><p class="text-sm text-gray-300">${story.caption || ''}</p></div></div>`;
      document.body.appendChild(viewer);
      document.getElementById('closeStoryBtn').onclick = () => viewer.remove();
    }).catch(err => { console.error(err); alert('Could not load story'); });
  }
  
   // ---------- Find Teammates ----------
  function showFindTeammates() {
    const user = auth.currentUser;
    if (!user) return showLogin();
    db.collection('profiles').doc(user.uid).get().then(doc => {
      if (!doc.exists) return showProfileSetup();
      app.innerHTML = `<div class="min-h-screen"><div class="x-header"><h1>Find</h1><button id="logoutBtn" class="profile-btn"><i class="fas fa-sign-out-alt"></i></button></div><div class="p-4"><input type="text" id="searchGame" placeholder="Search by game..." class="x-input mb-2"><select id="filterRank" class="x-input mb-2"><option value="">Any rank</option><option>Iron</option><option>Bronze</option><option>Silver</option><option>Gold</option><option>Platinum</option><option>Diamond</option><option>Ascendant</option><option>Immortal</option><option>Radiant</option></select><select id="filterRegion" class="x-input mb-2"><option value="">Any region</option><option>NA</option><option>EU</option><option>Asia</option><option>SA</option><option>OCE</option></select><button id="applyFiltersBtn" class="btn-primary w-full">Apply</button><div id="playersContainer" class="mt-4 space-y-4"></div></div><div class="bottom-nav"><button class="nav-item" id="navHome"><i class="fas fa-home"></i></button><button class="nav-item active" id="navFind"><i class="fas fa-search"></i></button><button class="nav-item" id="navCommunities"><i class="fas fa-users"></i></button><button class="nav-item" id="navFriends"><i class="fas fa-user-friends"></i></button><button class="nav-item" id="navLive"><i class="fas fa-video"></i></button><button class="nav-item" id="navNews"><i class="fas fa-newspaper"></i></button><button class="nav-item" id="navTournaments"><i class="fas fa-trophy"></i></button><button class="nav-item" id="navProfile"><i class="fas fa-user"></i></button></div></div>`;
      document.getElementById('logoutBtn').onclick = () => auth.signOut();
      document.getElementById('navHome').onclick = showHomeFeed;
      document.getElementById('navFind').onclick = showFindTeammates;
      document.getElementById('navCommunities').onclick = showCommunitiesScreen;
      document.getElementById('navFriends').onclick = showFriendsScreen;
      document.getElementById('navLive').onclick = showLiveScreen;
      document.getElementById('navNews').onclick = showNewsScreen;
      document.getElementById('navTournaments').onclick = showTournamentsScreen;
      document.getElementById('navProfile').onclick = showProfile;
      document.getElementById('applyFiltersBtn').onclick = applyFilters;

      async function applyFilters() {
        const game = document.getElementById('searchGame').value.trim(), rank = document.getElementById('filterRank').value, region = document.getElementById('filterRegion').value;
        let query = db.collection('profiles');
        if (game) query = query.where('game', '==', game);
        if (rank) query = query.where('rank', '==', rank);
        if (region) query = query.where('region', '==', region);
        try {
          const snap = await query.get();
          const container = document.getElementById('playersContainer');
          let html = '';
          if (snap.empty) html = '<p class="text-[#71767b] text-center">No players found.</p>';
          else {
            snap.forEach(d => {
              if (d.id === user.uid) return;
              const p = d.data();
              const avatar = p.photoBase64 ? `<img src="${p.photoBase64}" class="w-10 h-10 rounded-full">` : `<div class="w-10 h-10 rounded-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${p.displayName.charAt(0).toUpperCase()}</div>`;
              html += `<div class="post-card">${avatar}<div class="flex-1"><h3 class="font-bold">${p.displayName}</h3><div class="flex gap-2 text-sm text-[#71767b]"><span>${p.game || 'Any'}</span>·<span>${p.rank || 'N/A'}</span>·<span>${p.region || 'N/A'}</span></div><p class="text-sm mt-1">Agents: ${p.agents?.join(', ') || 'N/A'}</p><div class="flex gap-2 mt-2"><button class="btn-secondary text-sm py-1 px-3 viewProfileBtn" data-user-id="${d.id}">Profile</button><button class="btn-primary text-sm py-1 px-3 connectBtn" data-id="${d.id}">Connect</button><button class="btn-secondary text-sm py-1 px-3 addFriendBtn" data-id="${d.id}">Add Friend</button></div></div></div>`;
            });
          }
          container.innerHTML = html;
          document.querySelectorAll('.viewProfileBtn').forEach(btn => { btn.onclick = () => showUserProfile(btn.dataset.userId); });
          document.querySelectorAll('.addFriendBtn').forEach(btn => { btn.onclick = () => sendFriendRequest(btn.dataset.id); });
          document.querySelectorAll('.connectBtn').forEach(btn => { btn.onclick = () => alert('Connect coming soon!'); });
        } catch (e) { console.error(e); container.innerHTML = '<p class="text-red-500">Error loading players.</p>'; }
      }
    });
  }

  // ---------- Friend Request Helpers ----------
  async function sendFriendRequest(toUserId) {
    const fromUser = auth.currentUser;
    if (!fromUser) return;
    const existing = await db.collection('friendRequests').where('from', '==', fromUser.uid).where('to', '==', toUserId).where('status', '==', 'pending').get();
    if (!existing.empty) { alert('Request already sent.'); return; }
    await db.collection('friendRequests').add({ from: fromUser.uid, to: toUserId, status: 'pending', timestamp: firebase.firestore.FieldValue.serverTimestamp() });
    alert('Friend request sent!');
  }
  async function acceptFriendRequest(requestId) { await db.collection('friendRequests').doc(requestId).update({ status: 'accepted' }); alert('Request accepted!'); }
  async function declineFriendRequest(requestId) { await db.collection('friendRequests').doc(requestId).update({ status: 'declined' }); alert('Request declined.'); }
  async function getFriends(userId) {
    const sent = await db.collection('friendRequests').where('from', '==', userId).where('status', '==', 'accepted').get();
    const received = await db.collection('friendRequests').where('to', '==', userId).where('status', '==', 'accepted').get();
    let ids = []; sent.forEach(d => ids.push(d.data().to)); received.forEach(d => ids.push(d.data().from)); ids = [...new Set(ids)];
    const friends = [];
    for (let id of ids) { const prof = await db.collection('profiles').doc(id).get(); if (prof.exists) friends.push({ id, ...prof.data() }); }
    return friends;
  }

  // ---------- Friends Screen ----------
  async function showFriendsScreen() {
    const user = auth.currentUser;
    if (!user) return showLogin();
    const incoming = await db.collection('friendRequests').where('to', '==', user.uid).where('status', '==', 'pending').get();
    const outgoing = await db.collection('friendRequests').where('from', '==', user.uid).where('status', '==', 'pending').get();
    const friends = await getFriends(user.uid);
    let incomingHtml = '', outgoingHtml = '', friendsHtml = '';
    if (incoming.empty) incomingHtml = '<p class="text-[#71767b]">No pending requests.</p>';
    else for (let doc of incoming.docs) { const req = doc.data(); const fromDoc = await db.collection('profiles').doc(req.from).get(); const fromName = fromDoc.exists ? fromDoc.data().displayName : 'Unknown'; incomingHtml += `<div class="flex items-center justify-between bg-[#16181c] p-3 rounded-lg mb-2"><span>${fromName}</span><div><button class="btn-primary text-sm py-1 px-2 mr-2 acceptRequestBtn" data-request-id="${doc.id}">Accept</button><button class="btn-secondary text-sm py-1 px-2 declineRequestBtn" data-request-id="${doc.id}">Decline</button></div></div>`; }
    if (outgoing.empty) outgoingHtml = '<p class="text-[#71767b]">No outgoing requests.</p>';
    else for (let doc of outgoing.docs) { const req = doc.data(); const toDoc = await db.collection('profiles').doc(req.to).get(); const toName = toDoc.exists ? toDoc.data().displayName : 'Unknown'; outgoingHtml += `<div class="flex items-center justify-between bg-[#16181c] p-3 rounded-lg mb-2"><span>${toName}</span><button class="btn-secondary text-sm py-1 px-2 cancelRequestBtn" data-request-id="${doc.id}">Cancel</button></div>`; }
    if (friends.length === 0) friendsHtml = '<p class="text-[#71767b]">No friends yet.</p>';
    else friends.forEach(f => { const avatar = f.photoBase64 ? `<img src="${f.photoBase64}" class="w-8 h-8 rounded-full">` : `<div class="w-8 h-8 rounded-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${f.displayName.charAt(0).toUpperCase()}</div>`; friendsHtml += `<div class="flex items-center justify-between bg-[#16181c] p-3 rounded-lg mb-2"><div class="flex items-center gap-3">${avatar}<span>${f.displayName}</span></div><div class="flex gap-2"><button class="btn-secondary text-sm py-1 px-3 viewProfileBtn" data-user-id="${f.id}">Profile</button><button class="btn-primary text-sm py-1 px-3 messageFriendBtn" data-friend-id="${f.id}">Message</button><button class="btn-secondary text-sm py-1 px-3 rateFriendBtn" data-friend-id="${f.id}" data-friend-name="${f.displayName}">Rate</button></div></div>`; });
    app.innerHTML = `<div class="min-h-screen"><div class="x-header"><h1>Friends</h1><button id="logoutBtn" class="profile-btn"><i class="fas fa-sign-out-alt"></i></button></div><div class="p-4 space-y-6"><div><h2 class="font-bold mb-2">Incoming</h2>${incomingHtml}</div><div><h2 class="font-bold mb-2">Outgoing</h2>${outgoingHtml}</div><div><h2 class="font-bold mb-2">My Friends</h2>${friendsHtml}</div></div><div class="bottom-nav"><button class="nav-item" id="navHome"><i class="fas fa-home"></i></button><button class="nav-item" id="navFind"><i class="fas fa-search"></i></button><button class="nav-item" id="navCommunities"><i class="fas fa-users"></i></button><button class="nav-item active" id="navFriends"><i class="fas fa-user-friends"></i></button><button class="nav-item" id="navLive"><i class="fas fa-video"></i></button><button class="nav-item" id="navNews"><i class="fas fa-newspaper"></i></button><button class="nav-item" id="navTournaments"><i class="fas fa-trophy"></i></button><button class="nav-item" id="navProfile"><i class="fas fa-user"></i></button></div></div>`;
    document.getElementById('logoutBtn').onclick = () => auth.signOut();
    document.getElementById('navHome').onclick = showHomeFeed;
    document.getElementById('navFind').onclick = showFindTeammates;
    document.getElementById('navCommunities').onclick = showCommunitiesScreen;
    document.getElementById('navFriends').onclick = showFriendsScreen;
    document.getElementById('navLive').onclick = showLiveScreen;
    document.getElementById('navNews').onclick = showNewsScreen;
    document.getElementById('navTournaments').onclick = showTournamentsScreen;
    document.getElementById('navProfile').onclick = showProfile;
    document.querySelectorAll('.acceptRequestBtn').forEach(btn => { btn.onclick = async () => { await acceptFriendRequest(btn.dataset.requestId); showFriendsScreen(); }; });
    document.querySelectorAll('.declineRequestBtn').forEach(btn => { btn.onclick = async () => { await declineFriendRequest(btn.dataset.requestId); showFriendsScreen(); }; });
    document.querySelectorAll('.cancelRequestBtn').forEach(btn => { btn.onclick = async () => { await db.collection('friendRequests').doc(btn.dataset.requestId).delete(); showFriendsScreen(); }; });
    document.querySelectorAll('.messageFriendBtn').forEach(btn => { btn.onclick = () => openChatWithUser(btn.dataset.friendId); });
    document.querySelectorAll('.viewProfileBtn').forEach(btn => { btn.onclick = () => showUserProfile(btn.dataset.userId); });
    document.querySelectorAll('.rateFriendBtn').forEach(btn => { btn.onclick = () => { const friendId = btn.dataset.friendId, friendName = btn.dataset.friendName; showRatingModal(friendId, friendName); }; });
  }
  
  
  // ---------- Rating Modal ----------
  function showRatingModal(friendId, friendName) {
    const user = auth.currentUser;
    if (!user) return;
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black bg-opacity-80 z-50 flex items-center justify-center p-4';
    modal.innerHTML = `<div class="bg-gray-800 rounded-2xl p-6 max-w-sm w-full"><h3 class="text-xl font-bold mb-2">Rate ${friendName}</h3><div class="flex justify-center gap-2 my-4" id="starRating"><i class="far fa-star text-3xl text-yellow-400 cursor-pointer" data-rating="1"></i><i class="far fa-star text-3xl text-yellow-400 cursor-pointer" data-rating="2"></i><i class="far fa-star text-3xl text-yellow-400 cursor-pointer" data-rating="3"></i><i class="far fa-star text-3xl text-yellow-400 cursor-pointer" data-rating="4"></i><i class="far fa-star text-3xl text-yellow-400 cursor-pointer" data-rating="5"></i></div><textarea id="ratingComment" placeholder="Optional comment..." class="x-input mb-3" rows="2"></textarea><div class="flex gap-2"><button id="submitRatingBtn" class="btn-primary flex-1">Submit</button><button id="cancelRatingBtn" class="btn-secondary flex-1">Cancel</button></div></div>`;
    document.body.appendChild(modal);
    let selectedRating = 0;
    const stars = modal.querySelectorAll('#starRating i');
    stars.forEach(star => { star.addEventListener('click', () => { selectedRating = parseInt(star.dataset.rating); stars.forEach(s => { const val = parseInt(s.dataset.rating); s.className = val <= selectedRating ? 'fas fa-star text-3xl text-yellow-400' : 'far fa-star text-3xl text-yellow-400'; }); }); });
    modal.querySelector('#submitRatingBtn').onclick = async () => {
      if (selectedRating === 0) { alert('Please select a rating.'); return; }
      const comment = modal.querySelector('#ratingComment').value.trim();
      await db.collection('ratings').add({ raterId: user.uid, ratedId: friendId, score: selectedRating, comment, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
      const ratedUserRef = db.collection('profiles').doc(friendId);
      const ratedDoc = await ratedUserRef.get();
      const currentAvg = ratedDoc.data().averageRating || 0, totalRatings = ratedDoc.data().totalRatings || 0;
      const newTotal = totalRatings + 1, newAvg = (currentAvg * totalRatings + selectedRating) / newTotal;
      await ratedUserRef.update({ averageRating: newAvg, totalRatings: newTotal });
      modal.remove(); alert('Rating submitted!');
    };
    modal.querySelector('#cancelRatingBtn').onclick = () => modal.remove();
  }

  // ---------- Show other user's profile ----------
  async function showUserProfile(userId) {
    const currentUser = auth.currentUser;
    if (!currentUser) return showLogin();
    const doc = await db.collection('profiles').doc(userId).get();
    if (!doc.exists) { alert('User not found'); return; }
    const p = doc.data();
    const isOwnProfile = (userId === currentUser.uid);
    const avatar = p.photoBase64 ? `<img src="${p.photoBase64}" class="w-20 h-20 rounded-full mx-auto">` : `<div class="w-20 h-20 rounded-full bg-[#1d9bf0] mx-auto flex items-center justify-center text-white text-3xl font-bold">${p.displayName.charAt(0).toUpperCase()}</div>`;
    const embedHtml = p.liveStreamUrl ? getStreamEmbedHtml(p.liveStreamUrl) : null;
    const embedSection = embedHtml ? `<div class="mt-4"><h3 class="font-bold mb-2">Live Stream</h3><div class="relative pt-[56.25%] bg-gray-800 rounded-lg overflow-hidden">${embedHtml}</div></div>` : '';
    app.innerHTML = `<div class="min-h-screen"><div class="x-header"><h1>${p.displayName}</h1><button id="backBtn" class="profile-btn"><i class="fas fa-arrow-left"></i></button></div><div class="p-4 text-center">${avatar}<h2 class="text-2xl font-bold mt-2">${p.displayName}</h2><div class="mt-2"><span class="text-yellow-400">★</span> ${p.averageRating ? p.averageRating.toFixed(1) : 'No ratings'} (${p.totalRatings || 0} ratings)</div><div class="flex justify-center gap-2 mt-2 text-sm"><span class="bg-[#1d9bf0]/20 text-[#1d9bf0] px-3 py-1 rounded-full">${p.game || 'Any'}</span><span class="bg-[#2f3336] px-3 py-1 rounded-full">${p.rank || 'N/A'}</span><span class="bg-[#2f3336] px-3 py-1 rounded-full">${p.region || 'N/A'}</span></div><div class="mt-6 text-left max-w-sm mx-auto"><p><span class="font-bold">Agents:</span> ${p.agents?.join(', ') || 'N/A'}</p><p class="mt-2"><span class="font-bold">Email:</span> ${p.email}</p></div>${embedSection}${isOwnProfile ? '<button id="editProfileBtn" class="btn-secondary mt-6">Edit Profile</button>' : ''}</div><div class="bottom-nav"><button class="nav-item" id="navHome"><i class="fas fa-home"></i></button><button class="nav-item" id="navFind"><i class="fas fa-search"></i></button><button class="nav-item" id="navCommunities"><i class="fas fa-users"></i></button><button class="nav-item" id="navFriends"><i class="fas fa-user-friends"></i></button><button class="nav-item" id="navLive"><i class="fas fa-video"></i></button><button class="nav-item" id="navNews"><i class="fas fa-newspaper"></i></button><button class="nav-item" id="navTournaments"><i class="fas fa-trophy"></i></button><button class="nav-item" id="navProfile"><i class="fas fa-user"></i></button></div></div>`;
    document.getElementById('backBtn').onclick = () => showHomeFeed();
    if (isOwnProfile) document.getElementById('editProfileBtn').onclick = showProfileSetup;
    document.getElementById('navHome').onclick = showHomeFeed;
    document.getElementById('navFind').onclick = showFindTeammates;
    document.getElementById('navCommunities').onclick = showCommunitiesScreen;
    document.getElementById('navFriends').onclick = showFriendsScreen;
    document.getElementById('navLive').onclick = showLiveScreen;
    document.getElementById('navNews').onclick = showNewsScreen;
    document.getElementById('navTournaments').onclick = showTournamentsScreen;
    document.getElementById('navProfile').onclick = showProfile;
  }

  // ---------- Chat Functions ----------
  async function openChatWithUser(otherUserId) {
    const current = auth.currentUser;
    if (!current) return;
    const convRef = db.collection('conversations');
    const q = await convRef.where('participants', 'array-contains', current.uid).get();
    let convId = null;
    q.forEach(d => { if (d.data().participants.includes(otherUserId)) convId = d.id; });
    if (convId) showChatDetail(convId, otherUserId);
    else { const newConv = await convRef.add({ participants: [current.uid, otherUserId], lastMessage: '', lastTimestamp: firebase.firestore.FieldValue.serverTimestamp(), lastSender: '' }); showChatDetail(newConv.id, otherUserId); }
  }
  async function showChatDetail(conversationId, otherUserId) {
    const current = auth.currentUser;
    if (!current) return;
    const otherDoc = await db.collection('profiles').doc(otherUserId).get();
    const otherName = otherDoc.exists ? otherDoc.data().displayName : 'Unknown';
    const otherAvatar = otherDoc.exists && otherDoc.data().photoBase64 ? `<img src="${otherDoc.data().photoBase64}" class="w-8 h-8 rounded-full">` : `<div class="w-8 h-8 rounded-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${otherName.charAt(0).toUpperCase()}</div>`;
    app.innerHTML = `<div class="min-h-screen"><div class="detail-header"><button id="backBtn" class="back-btn"><i class="fas fa-arrow-left"></i></button>${otherAvatar}<h2>${otherName}</h2></div><div id="messagesContainer" class="p-4 space-y-2"></div><div class="sticky bottom-0 bg-black border-t p-3 flex gap-2"><input type="text" id="messageInput" class="x-input flex-1" placeholder="Message..."><button id="sendBtn" class="btn-primary"><i class="fas fa-paper-plane"></i></button></div></div>`;
    document.getElementById('backBtn').onclick = showFriendsScreen;
    document.getElementById('sendBtn').onclick = async () => {
      const input = document.getElementById('messageInput');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      await db.collection('conversations').doc(conversationId).collection('messages').add({ senderId: current.uid, text, timestamp: firebase.firestore.FieldValue.serverTimestamp(), read: [] });
      await db.collection('conversations').doc(conversationId).update({ lastMessage: text, lastTimestamp: firebase.firestore.FieldValue.serverTimestamp(), lastSender: current.uid });
    };
    db.collection('conversations').doc(conversationId).collection('messages').orderBy('timestamp', 'asc').onSnapshot(snap => {
      const container = document.getElementById('messagesContainer');
      let html = '';
      snap.forEach(d => { const msg = d.data(); const isMe = msg.senderId === current.uid; const align = isMe ? 'text-right' : 'text-left'; const bg = isMe ? 'bg-[#1d9bf0]' : 'bg-[#2f3336]'; html += `<div class="${align}"><span class="inline-block ${bg} text-white px-4 py-2 rounded-2xl max-w-xs break-words">${msg.text}</span></div>`; });
      container.innerHTML = html; container.scrollTop = container.scrollHeight;
      const lastMsg = snap.docs[snap.docs.length-1];
      if (lastMsg && lastMsg.data().senderId !== current.uid && document.hasFocus()) { const sound = document.getElementById('notificationSound'); if (sound) sound.play().catch(e => console.log('Sound play failed:', e)); }
    });
  }

  // ---------- Communities ----------
  async function showCommunitiesScreen() {
    const user = auth.currentUser;
    if (!user) return showLogin();
    const communities = await db.collection('communities').orderBy('name').get();
    let html = '';
    communities.forEach(doc => {
      const c = doc.data();
      const isMember = c.members?.includes(user.uid);
      html += `<div class="post-card"><div class="flex-1"><h3 class="font-bold">${c.name}</h3><p class="text-sm text-[#71767b]">Game: ${c.game}</p><p class="text-sm mt-1">${c.description}</p><div class="flex justify-end gap-2 mt-2">${isMember ? `<button class="btn-secondary text-sm py-1 px-3" data-id="${doc.id}" data-action="leave">Leave</button><button class="btn-primary text-sm py-1 px-3" data-id="${doc.id}" data-action="view">View</button>` : `<button class="btn-primary text-sm py-1 px-3" data-id="${doc.id}" data-action="join">Join</button>`}</div></div></div>`;
    });
    app.innerHTML = `<div class="min-h-screen"><div class="x-header"><h1>Communities</h1><button id="logoutBtn" class="profile-btn"><i class="fas fa-sign-out-alt"></i></button></div><div class="p-4"><button id="createCommunityBtn" class="btn-primary w-full mb-4">+ New Community</button><div class="space-y-4">${html || '<p class="text-[#71767b]">No communities yet.</p>'}</div></div><div class="bottom-nav"><button class="nav-item" id="navHome"><i class="fas fa-home"></i></button><button class="nav-item" id="navFind"><i class="fas fa-search"></i></button><button class="nav-item active" id="navCommunities"><i class="fas fa-users"></i></button><button class="nav-item" id="navFriends"><i class="fas fa-user-friends"></i></button><button class="nav-item" id="navLive"><i class="fas fa-video"></i></button><button class="nav-item" id="navNews"><i class="fas fa-newspaper"></i></button><button class="nav-item" id="navTournaments"><i class="fas fa-trophy"></i></button><button class="nav-item" id="navProfile"><i class="fas fa-user"></i></button></div></div>`;
    document.getElementById('logoutBtn').onclick = () => auth.signOut();
    document.getElementById('navHome').onclick = showHomeFeed;
    document.getElementById('navFind').onclick = showFindTeammates;
    document.getElementById('navCommunities').onclick = showCommunitiesScreen;
    document.getElementById('navFriends').onclick = showFriendsScreen;
    document.getElementById('navLive').onclick = showLiveScreen;
    document.getElementById('navNews').onclick = showNewsScreen;
    document.getElementById('navTournaments').onclick = showTournamentsScreen;
    document.getElementById('navProfile').onclick = showProfile;
    document.getElementById('createCommunityBtn').onclick = showCreateCommunityForm;
    document.querySelectorAll('[data-action="join"]').forEach(btn => { btn.onclick = async () => { await db.collection('communities').doc(btn.dataset.id).update({ members: firebase.firestore.FieldValue.arrayUnion(user.uid) }); showCommunitiesScreen(); }; });
    document.querySelectorAll('[data-action="leave"]').forEach(btn => { btn.onclick = async () => { await db.collection('communities').doc(btn.dataset.id).update({ members: firebase.firestore.FieldValue.arrayRemove(user.uid) }); showCommunitiesScreen(); }; });
    document.querySelectorAll('[data-action="view"]').forEach(btn => { btn.onclick = () => showCommunityFeed(btn.dataset.id); });
  }

  function showCreateCommunityForm() {
    app.innerHTML = `<div class="min-h-screen"><div class="detail-header"><button id="backBtn" class="back-btn"><i class="fas fa-arrow-left"></i></button><h2>Create Community</h2></div><div class="p-4"><input type="text" id="communityName" placeholder="Community name" class="x-input mb-3"><input type="text" id="communityGame" placeholder="Game" class="x-input mb-3"><textarea id="communityDesc" rows="3" placeholder="Description" class="x-input mb-3"></textarea><button id="createBtn" class="btn-primary w-full">Create</button></div></div>`;
    document.getElementById('backBtn').onclick = showCommunitiesScreen;
    document.getElementById('createBtn').onclick = async () => {
      const name = document.getElementById('communityName').value.trim(), game = document.getElementById('communityGame').value.trim(), desc = document.getElementById('communityDesc').value.trim();
      if (!name || !game) return alert('Name and game required.');
      const user = auth.currentUser;
      const nameKeywords = name.toLowerCase().split(/\W+/).filter(w => w.length > 2);
      const gameKeywords = game.toLowerCase().split(/\W+/).filter(w => w.length > 2);
      await db.collection('communities').add({ name, game, description: desc, createdBy: user.uid, createdAt: firebase.firestore.FieldValue.serverTimestamp(), members: [user.uid], nameKeywords, gameKeywords });
      showCommunitiesScreen();
    };
  }

  async function showCommunityFeed(communityId) {
    const user = auth.currentUser;
    if (!user) return;
    const commDoc = await db.collection('communities').doc(communityId).get();
    const comm = commDoc.data();
    app.innerHTML = `<div class="min-h-screen"><div class="detail-header"><button id="backBtn" class="back-btn"><i class="fas fa-arrow-left"></i></button><h2>${comm.name}</h2></div><div class="p-4"><p class="mb-4">${comm.description}</p><div class="flex gap-2 border-b border-[#2f3336] mb-4"><button id="tabPosts" class="flex-1 py-2 text-center font-bold text-[#1d9bf0] border-b-2 border-[#1d9bf0]">Posts</button><button id="tabEvents" class="flex-1 py-2 text-center text-[#71767b]">Events</button><button id="tabLeaderboard" class="flex-1 py-2 text-center text-[#71767b]">Leaderboard</button></div><div id="communityContent"></div></div></div>`;
    document.getElementById('backBtn').onclick = showCommunitiesScreen;
    function loadPosts() {
      document.getElementById('tabPosts').className = 'flex-1 py-2 text-center font-bold text-[#1d9bf0] border-b-2 border-[#1d9bf0]';
      document.getElementById('tabEvents').className = 'flex-1 py-2 text-center text-[#71767b]';
      document.getElementById('tabLeaderboard').className = 'flex-1 py-2 text-center text-[#71767b]';
      document.getElementById('communityContent').innerHTML = `<textarea id="postContent" rows="2" placeholder="Write something..." class="x-input mb-2"></textarea><button id="postBtn" class="btn-primary w-full mb-4">Post</button><div id="communityPostsFeed" class="space-y-4"></div>`;
      document.getElementById('postBtn').onclick = async () => {
        const content = document.getElementById('postContent').value.trim();
        if (!content) return;
        const userDoc = await db.collection('profiles').doc(user.uid).get();
        const displayName = userDoc.exists ? userDoc.data().displayName : 'Unknown';
        const photo = userDoc.exists ? userDoc.data().photoBase64 : null;
        await db.collection('communityPosts').add({ communityId, userId: user.uid, displayName, photoBase64: photo, content, timestamp: firebase.firestore.FieldValue.serverTimestamp() });
        document.getElementById('postContent').value = '';
      };
      db.collection('communityPosts').where('communityId', '==', communityId).orderBy('timestamp', 'desc').onSnapshot(snap => {
        let html = '';
        snap.forEach(d => { const p = d.data(); const time = p.timestamp ? formatTime(p.timestamp) : 'now'; const avatar = p.photoBase64 ? `<img src="${p.photoBase64}" class="w-8 h-8 rounded-full">` : `<div class="w-8 h-8 rounded-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${p.displayName.charAt(0).toUpperCase()}</div>`; html += `<div class="post-card">${avatar}<div class="flex-1"><div class="flex gap-2 items-baseline"><span class="font-bold">${p.displayName}</span><span class="text-xs text-[#71767b]">· ${time}</span></div><p>${p.content}</p></div></div>`; });
        document.getElementById('communityPostsFeed').innerHTML = html || '<p class="text-[#71767b]">No posts yet.</p>';
      });
    }
    function loadEvents() {
      document.getElementById('tabPosts').className = 'flex-1 py-2 text-center text-[#71767b]';
      document.getElementById('tabEvents').className = 'flex-1 py-2 text-center font-bold text-[#1d9bf0] border-b-2 border-[#1d9bf0]';
      document.getElementById('tabLeaderboard').className = 'flex-1 py-2 text-center text-[#71767b]';
      document.getElementById('communityContent').innerHTML = `<button id="createEventBtn" class="btn-primary w-full mb-4">+ Create Event</button><div id="eventsList" class="space-y-4"></div>`;
      document.getElementById('createEventBtn').onclick = () => showCreateEventForm(communityId, comm.game);
      db.collection('communities').doc(communityId).collection('events').orderBy('dateTime', 'asc').onSnapshot(snap => {
        let html = '';
        snap.forEach(d => { const e = d.data(); const date = e.dateTime.toDate(); const formatted = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); const attending = e.attendees?.includes(user.uid); html += `<div class="post-card"><div class="flex-1"><h3 class="font-bold">${e.title}</h3><p class="text-sm text-[#71767b]">Game: ${e.game}</p><p class="text-sm">📅 ${formatted}</p><p>${e.description}</p><div class="flex justify-between items-center mt-2"><span class="text-sm text-[#71767b]">${e.attendees?.length || 0} attending</span>${attending ? `<button class="btn-secondary text-sm py-1 px-3" data-event-id="${d.id}" data-action="unattend">Unattend</button>` : `<button class="btn-primary text-sm py-1 px-3" data-event-id="${d.id}" data-action="attend">Attend</button>`}</div></div></div>`; });
        document.getElementById('eventsList').innerHTML = html || '<p class="text-[#71767b]">No events.</p>';
        document.querySelectorAll('[data-action="attend"]').forEach(btn => { btn.onclick = async () => { await db.collection('communities').doc(communityId).collection('events').doc(btn.dataset.eventId).update({ attendees: firebase.firestore.FieldValue.arrayUnion(user.uid) }); }; });
        document.querySelectorAll('[data-action="unattend"]').forEach(btn => { btn.onclick = async () => { await db.collection('communities').doc(communityId).collection('events').doc(btn.dataset.eventId).update({ attendees: firebase.firestore.FieldValue.arrayRemove(user.uid) }); }; });
      });
    }
    function loadLeaderboard() {
      document.getElementById('tabPosts').className = 'flex-1 py-2 text-center text-[#71767b]';
      document.getElementById('tabEvents').className = 'flex-1 py-2 text-center text-[#71767b]';
      document.getElementById('tabLeaderboard').className = 'flex-1 py-2 text-center font-bold text-[#1d9bf0] border-b-2 border-[#1d9bf0]';
      document.getElementById('communityContent').innerHTML = '<div class="spinner"></div>';
      db.collection('profiles').where('game', '==', comm.game).orderBy('averageRating', 'desc').limit(20).get().then(snap => {
        let html = '<div class="space-y-3">';
        let rank = 1;
        if (snap.empty) html = '<p class="text-[#71767b] text-center">No players found for this game.</p>';
        else {
          snap.forEach(doc => { const p = doc.data(); const rating = p.averageRating ? p.averageRating.toFixed(1) : 'No ratings'; const avatar = p.photoBase64 ? `<img src="${p.photoBase64}" class="w-10 h-10 rounded-full object-cover">` : `<div class="w-10 h-10 rounded-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${p.displayName.charAt(0).toUpperCase()}</div>`; html += `<div class="flex items-center justify-between bg-[#16181c] p-3 rounded-lg"><div class="flex items-center gap-3"><span class="text-lg font-bold text-[#71767b] w-8">${rank}</span>${avatar}<div><span class="font-semibold">${p.displayName}</span><div class="text-xs text-[#71767b]">${p.rank || 'N/A'}</div></div></div><div class="text-right"><div class="text-yellow-400">★ ${rating}</div><div class="text-xs text-[#71767b]">${p.totalRatings || 0} ratings</div></div></div>`; rank++; });
        }
        html += '</div>';
        document.getElementById('communityContent').innerHTML = html;
      }).catch(err => { console.error(err); document.getElementById('communityContent').innerHTML = '<p class="text-red-500">Error loading leaderboard.</p>'; });
    }
    document.getElementById('tabPosts').onclick = loadPosts;
    document.getElementById('tabEvents').onclick = loadEvents;
    document.getElementById('tabLeaderboard').onclick = loadLeaderboard;
    loadPosts();
  }

  function showCreateEventForm(communityId, game) {
    app.innerHTML = `<div class="min-h-screen"><div class="detail-header"><button id="backBtn" class="back-btn"><i class="fas fa-arrow-left"></i></button><h2>Create Event</h2></div><div class="p-4"><input type="text" id="eventTitle" placeholder="Title" class="x-input mb-3"><textarea id="eventDesc" rows="3" placeholder="Description" class="x-input mb-3"></textarea><input type="datetime-local" id="eventDateTime" class="x-input mb-3"><input type="number" id="eventMax" placeholder="Max attendees (optional)" class="x-input mb-3"><button id="saveEventBtn" class="btn-primary w-full">Create</button></div></div>`;
    document.getElementById('backBtn').onclick = () => showCommunityFeed(communityId);
    document.getElementById('saveEventBtn').onclick = async () => {
      const title = document.getElementById('eventTitle').value.trim(), desc = document.getElementById('eventDesc').value.trim(), dt = document.getElementById('eventDateTime').value, max = document.getElementById('eventMax').value;
      if (!title || !desc || !dt) return alert('Fill required fields');
      const date = firebase.firestore.Timestamp.fromDate(new Date(dt));
      const user = auth.currentUser;
      await db.collection('communities').doc(communityId).collection('events').add({ title, description: desc, game, dateTime: date, createdBy: user.uid, createdAt: firebase.firestore.FieldValue.serverTimestamp(), attendees: [user.uid], maxAttendees: max ? parseInt(max) : null });
      showCommunityFeed(communityId);
    };
  }

  // ---------- Search Screen ----------
  async function showSearchScreen() {
    const user = auth.currentUser;
    if (!user) return showLogin();
    app.innerHTML = `<div class="min-h-screen"><div class="x-header"><button id="backBtn" class="back-btn"><i class="fas fa-arrow-left"></i></button><h1>Search</h1><div style="width:32px;"></div></div><div class="p-4"><div class="relative"><i class="fas fa-search absolute left-3 top-3 text-gray-400"></i><input type="text" id="searchInput" class="x-input pl-10" placeholder="Search..."></div><div class="flex gap-2 border-b border-[#2f3336] mt-4 mb-4"><button id="tabPosts" class="flex-1 py-2 text-center font-bold text-[#1d9bf0] border-b-2 border-[#1d9bf0]">Posts</button><button id="tabUsers" class="flex-1 py-2 text-center text-[#71767b]">Users</button><button id="tabCommunities" class="flex-1 py-2 text-center text-[#71767b]">Communities</button></div><div id="searchResults" class="space-y-4"></div></div><div class="bottom-nav"><button class="nav-item" id="navHome"><i class="fas fa-home"></i></button><button class="nav-item" id="navFind"><i class="fas fa-search"></i></button><button class="nav-item" id="navCommunities"><i class="fas fa-users"></i></button><button class="nav-item" id="navFriends"><i class="fas fa-user-friends"></i></button><button class="nav-item" id="navLive"><i class="fas fa-video"></i></button><button class="nav-item" id="navNews"><i class="fas fa-newspaper"></i></button><button class="nav-item" id="navTournaments"><i class="fas fa-trophy"></i></button><button class="nav-item" id="navProfile"><i class="fas fa-user"></i></button></div></div>`;
    document.getElementById('backBtn').onclick = showHomeFeed;
    document.getElementById('navHome').onclick = showHomeFeed;
    document.getElementById('navFind').onclick = showFindTeammates;
    document.getElementById('navCommunities').onclick = showCommunitiesScreen;
    document.getElementById('navFriends').onclick = showFriendsScreen;
    document.getElementById('navLive').onclick = showLiveScreen;
    document.getElementById('navNews').onclick = showNewsScreen;
    document.getElementById('navTournaments').onclick = showTournamentsScreen;
    document.getElementById('navProfile').onclick = showProfile;
    const searchInput = document.getElementById('searchInput');
    let currentTab = 'posts';
    function performSearch() {
      const term = searchInput.value.trim().toLowerCase();
      if (!term) { document.getElementById('searchResults').innerHTML = '<p class="text-[#71767b] text-center">Enter a search term.</p>'; return; }
      if (currentTab === 'posts') searchPosts(term);
      else if (currentTab === 'users') searchUsers(term);
      else if (currentTab === 'communities') searchCommunities(term);
    }
    searchInput.addEventListener('input', performSearch);
    document.getElementById('tabPosts').onclick = () => { currentTab = 'posts'; document.getElementById('tabPosts').className = 'flex-1 py-2 text-center font-bold text-[#1d9bf0] border-b-2 border-[#1d9bf0]'; document.getElementById('tabUsers').className = 'flex-1 py-2 text-center text-[#71767b]'; document.getElementById('tabCommunities').className = 'flex-1 py-2 text-center text-[#71767b]'; performSearch(); };
    document.getElementById('tabUsers').onclick = () => { currentTab = 'users'; document.getElementById('tabPosts').className = 'flex-1 py-2 text-center text-[#71767b]'; document.getElementById('tabUsers').className = 'flex-1 py-2 text-center font-bold text-[#1d9bf0] border-b-2 border-[#1d9bf0]'; document.getElementById('tabCommunities').className = 'flex-1 py-2 text-center text-[#71767b]'; performSearch(); };
    document.getElementById('tabCommunities').onclick = () => { currentTab = 'communities'; document.getElementById('tabPosts').className = 'flex-1 py-2 text-center text-[#71767b]'; document.getElementById('tabUsers').className = 'flex-1 py-2 text-center text-[#71767b]'; document.getElementById('tabCommunities').className = 'flex-1 py-2 text-center font-bold text-[#1d9bf0] border-b-2 border-[#1d9bf0]'; performSearch(); };
  }

  async function searchPosts(term) {
    const resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '<div class="spinner"></div>';
    try {
      const snapshot = await db.collection('posts').where('keywords', 'array-contains', term).orderBy('timestamp', 'desc').limit(20).get();
      let html = '';
      if (snapshot.empty) html = '<p class="text-[#71767b] text-center">No posts found.</p>';
      else {
        snapshot.forEach(doc => {
          const p = doc.data();
          const time = p.timestamp ? formatTime(p.timestamp) : 'now';
          const avatar = p.photoBase64 ? `<img src="${p.photoBase64}" class="w-8 h-8 rounded-full">` : `<div class="w-8 h-8 rounded-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${p.displayName?.charAt(0).toUpperCase() || '?'}</div>`;
          html += `<div class="post-card cursor-pointer" data-post-id="${doc.id}"><div class="flex items-start gap-3">${avatar}<div class="flex-1"><div class="flex justify-between"><span class="font-semibold">${p.displayName || 'Unknown'}</span><span class="text-xs text-gray-400">${time}</span></div><p class="text-gray-200">${p.content}</p></div></div></div>`;
        });
      }
      resultsDiv.innerHTML = html;
      document.querySelectorAll('.post-card').forEach(card => { card.onclick = () => showPostDetail(card.dataset.postId); });
    } catch (err) { console.error(err); resultsDiv.innerHTML = '<p class="text-red-500">Error searching posts. Create index if needed.</p>'; }
  }
  
  async function searchUsers(term) {
    const resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '<div class="spinner"></div>';
    try {
      const snapshot = await db.collection('profiles').where('nameKeywords', 'array-contains', term).limit(20).get();
      let html = '';
      if (snapshot.empty) html = '<p class="text-[#71767b] text-center">No users found.</p>';
      else {
        snapshot.forEach(doc => {
          const p = doc.data();
          const avatar = p.photoBase64 ? `<img src="${p.photoBase64}" class="w-8 h-8 rounded-full">` : `<div class="w-8 h-8 rounded-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${p.displayName.charAt(0).toUpperCase()}</div>`;
          html += `<div class="flex items-center justify-between bg-[#16181c] p-3 rounded-lg cursor-pointer" data-user-id="${doc.id}"><div class="flex items-center gap-3">${avatar}<span class="font-semibold">${p.displayName}</span></div><i class="fas fa-chevron-right text-gray-400"></i></div>`;
        });
      }
      resultsDiv.innerHTML = html;
      document.querySelectorAll('[data-user-id]').forEach(el => { el.onclick = () => showUserProfile(el.dataset.userId); });
    } catch (err) { console.error(err); resultsDiv.innerHTML = '<p class="text-red-500">Error searching users.</p>'; }
  }

  async function searchCommunities(term) {
    const resultsDiv = document.getElementById('searchResults');
    resultsDiv.innerHTML = '<div class="spinner"></div>';
    try {
      const nameSnapshot = await db.collection('communities').where('nameKeywords', 'array-contains', term).limit(20).get();
      const gameSnapshot = await db.collection('communities').where('gameKeywords', 'array-contains', term).limit(20).get();
      const map = new Map();
      nameSnapshot.forEach(doc => map.set(doc.id, doc));
      gameSnapshot.forEach(doc => map.set(doc.id, doc));
      if (map.size === 0) { resultsDiv.innerHTML = '<p class="text-[#71767b] text-center">No communities found.</p>'; return; }
      let html = '';
      map.forEach((doc, id) => { const c = doc.data(); html += `<div class="bg-[#16181c] p-3 rounded-lg cursor-pointer" data-community-id="${id}"><h3 class="font-bold">${c.name}</h3><p class="text-sm text-[#71767b]">Game: ${c.game}</p><p class="text-sm mt-1">${c.description}</p></div>`; });
      resultsDiv.innerHTML = html;
      document.querySelectorAll('[data-community-id]').forEach(el => { el.onclick = () => showCommunityFeed(el.dataset.communityId); });
    } catch (err) { console.error(err); resultsDiv.innerHTML = '<p class="text-red-500">Error searching communities.</p>'; }
  }

  // ---------- Live Stream Screen ----------
  async function showLiveScreen() {
    const user = auth.currentUser;
    if (!user) return showLogin();
    const snapshot = await db.collection('profiles').where('liveStreamUrl', '!=', null).limit(20).get();
    let html = '<div class="p-4 space-y-4">';
    if (snapshot.empty) html = '<div class="p-4 text-center text-gray-400">No streams yet. Add your live stream URL in your profile!</div>';
    else {
      snapshot.forEach(doc => {
        const p = doc.data();
        const avatar = p.photoBase64 ? `<img src="${p.photoBase64}" class="w-10 h-10 rounded-full">` : `<div class="w-10 h-10 rounded-full bg-[#1d9bf0] flex items-center justify-center text-white font-bold">${p.displayName.charAt(0).toUpperCase()}</div>`;
        const embedHtml = getStreamEmbedHtml(p.liveStreamUrl);
        html += `<div class="bg-[#16181c] p-3 rounded-lg"><div class="flex items-center gap-3 mb-2">${avatar}<div><span class="font-bold">${p.displayName}</span><div class="text-sm text-gray-400">${p.liveStreamUrl}</div></div></div><div class="relative pt-[56.25%] bg-gray-800 rounded-lg overflow-hidden">${embedHtml}</div></div>`;
      });
    }
    html += '</div>';
    app.innerHTML = `<div class="min-h-screen"><div class="x-header"><h1>Live Streams</h1><button id="logoutBtn" class="profile-btn"><i class="fas fa-sign-out-alt"></i></button></div>${html}<div class="bottom-nav"><button class="nav-item" id="navHome"><i class="fas fa-home"></i></button><button class="nav-item" id="navFind"><i class="fas fa-search"></i></button><button class="nav-item" id="navCommunities"><i class="fas fa-users"></i></button><button class="nav-item" id="navFriends"><i class="fas fa-user-friends"></i></button><button class="nav-item active" id="navLive"><i class="fas fa-video"></i></button><button class="nav-item" id="navNews"><i class="fas fa-newspaper"></i></button><button class="nav-item" id="navTournaments"><i class="fas fa-trophy"></i></button><button class="nav-item" id="navProfile"><i class="fas fa-user"></i></button></div></div>`;
    document.getElementById('logoutBtn').onclick = () => auth.signOut();
    document.getElementById('navHome').onclick = showHomeFeed;
    document.getElementById('navFind').onclick = showFindTeammates;
    document.getElementById('navCommunities').onclick = showCommunitiesScreen;
    document.getElementById('navFriends').onclick = showFriendsScreen;
    document.getElementById('navLive').onclick = showLiveScreen;
    document.getElementById('navNews').onclick = showNewsScreen;
    document.getElementById('navTournaments').onclick = showTournamentsScreen;
    document.getElementById('navProfile').onclick = showProfile;
  }

  // ---------- News Feed ----------
  async function showNewsScreen() {
    const user = auth.currentUser;
    if (!user) return showLogin();
    const feeds = [
      { name: 'Valorant', url: 'https://playvalorant.com/en-us/news/rss.xml' },
      { name: 'League of Legends', url: 'https://www.leagueoflegends.com/en-us/news/rss.xml' },
      { name: 'Apex Legends', url: 'https://www.ea.com/games/apex-legends/news/rss' },
      { name: 'Overwatch', url: 'https://overwatch.blizzard.com/en-us/news/rss' },
      { name: 'Fortnite', url: 'https://www.fortnite.com/news/rss' }
    ];
    app.innerHTML = `<div class="min-h-screen"><div class="x-header"><h1>Game News</h1><button id="logoutBtn" class="profile-btn"><i class="fas fa-sign-out-alt"></i></button></div><div id="newsContainer" class="p-4 space-y-4"><div class="spinner"></div></div><div class="bottom-nav"><button class="nav-item" id="navHome"><i class="fas fa-home"></i></button><button class="nav-item" id="navFind"><i class="fas fa-search"></i></button><button class="nav-item" id="navCommunities"><i class="fas fa-users"></i></button><button class="nav-item" id="navFriends"><i class="fas fa-user-friends"></i></button><button class="nav-item" id="navLive"><i class="fas fa-video"></i></button><button class="nav-item active" id="navNews"><i class="fas fa-newspaper"></i></button><button class="nav-item" id="navTournaments"><i class="fas fa-trophy"></i></button><button class="nav-item" id="navProfile"><i class="fas fa-user"></i></button></div></div>`;
    document.getElementById('logoutBtn').onclick = () => auth.signOut();
    document.getElementById('navHome').onclick = showHomeFeed;
    document.getElementById('navFind').onclick = showFindTeammates;
    document.getElementById('navCommunities').onclick = showCommunitiesScreen;
    document.getElementById('navFriends').onclick = showFriendsScreen;
    document.getElementById('navLive').onclick = showLiveScreen;
    document.getElementById('navNews').onclick = showNewsScreen;
    document.getElementById('navTournaments').onclick = showTournamentsScreen;
    document.getElementById('navProfile').onclick = showProfile;
    try {
      const allArticles = await fetchAllNews(feeds);
      renderNews(allArticles);
    } catch (error) { console.error(error); document.getElementById('newsContainer').innerHTML = '<p class="text-red-500 text-center">Failed to load news.</p>'; }
  }

  async function fetchRSS(feedUrl) {
    const proxy = 'https://api.rss2json.com/v1/api.json?rss_url=';
    const response = await fetch(proxy + encodeURIComponent(feedUrl));
    const data = await response.json();
    if (data.status !== 'ok') throw new Error('Failed to fetch feed');
    return data.items.map(item => ({ title: item.title, description: item.description, link: item.link, pubDate: new Date(item.pubDate), thumbnail: item.thumbnail || null }));
  }
  async function fetchAllNews(feeds) {
    const promises = feeds.map(feed => fetchRSS(feed.url).catch(err => { console.warn(`Failed to fetch ${feed.name}:`, err); return []; }));
    const results = await Promise.all(promises);
    let allArticles = results.flat();
    allArticles.sort((a, b) => b.pubDate - a.pubDate);
    return allArticles.slice(0, 50);
  }
  function renderNews(articles) {
    const container = document.getElementById('newsContainer');
    if (!container) return;
    if (articles.length === 0) { container.innerHTML = '<p class="text-[#71767b] text-center">No news articles found.</p>'; return; }
    let html = '';
    articles.forEach(article => {
      const date = article.pubDate.toLocaleDateString() + ' ' + article.pubDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      html += `<div class="post-card cursor-pointer" onclick="window.open('${article.link}', '_blank')">${article.thumbnail ? `<img src="${article.thumbnail}" class="w-full h-40 object-cover rounded-t-lg mb-2">` : ''}<div class="post-content"><div class="post-header"><span class="post-name">${article.title}</span><span class="post-time">${date}</span></div><p class="post-body">${article.description.substring(0, 150)}...</p><div class="text-[#1d9bf0] text-sm mt-2">Read more →</div></div></div>`;
    });
    container.innerHTML = html;
  }
  
    // ---------- Tournaments ----------
  async function showTournamentsScreen() {
    const user = auth.currentUser;
    if (!user) return showLogin();
    const tournamentsSnap = await db.collection('tournaments').orderBy('startDate', 'desc').limit(20).get();
    let html = '<div class="p-4 space-y-4">';
    if (tournamentsSnap.empty) html += '<p class="text-[#71767b] text-center">No tournaments yet. Be the first to create one!</p>';
    else {
      tournamentsSnap.forEach(doc => {
        const t = doc.data();
        const date = t.startDate ? t.startDate.toDate().toLocaleDateString() : 'TBD';
        html += `<div class="bg-[#16181c] p-3 rounded-lg cursor-pointer" data-tournament-id="${doc.id}"><h3 class="font-bold text-lg">${t.name}</h3><p class="text-sm text-[#71767b]">Game: ${t.game}</p><p class="text-sm text-[#71767b]">${t.teams?.length || 0}/${t.maxTeams} teams</p><p class="text-sm text-[#71767b]">Starts: ${date}</p></div>`;
      });
    }
    html += `<button id="createTournamentBtn" class="btn-primary w-full mt-4">+ Create Tournament</button></div>`;
    app.innerHTML = `<div class="min-h-screen"><div class="x-header"><h1>Tournaments</h1><button id="logoutBtn" class="profile-btn"><i class="fas fa-sign-out-alt"></i></button></div>${html}<div class="bottom-nav"><button class="nav-item" id="navHome"><i class="fas fa-home"></i></button><button class="nav-item" id="navFind"><i class="fas fa-search"></i></button><button class="nav-item" id="navCommunities"><i class="fas fa-users"></i></button><button class="nav-item" id="navFriends"><i class="fas fa-user-friends"></i></button><button class="nav-item" id="navLive"><i class="fas fa-video"></i></button><button class="nav-item" id="navNews"><i class="fas fa-newspaper"></i></button><button class="nav-item active" id="navTournaments"><i class="fas fa-trophy"></i></button><button class="nav-item" id="navProfile"><i class="fas fa-user"></i></button></div></div>`;
    document.getElementById('logoutBtn').onclick = () => auth.signOut();
    document.getElementById('navHome').onclick = showHomeFeed;
    document.getElementById('navFind').onclick = showFindTeammates;
    document.getElementById('navCommunities').onclick = showCommunitiesScreen;
    document.getElementById('navFriends').onclick = showFriendsScreen;
    document.getElementById('navLive').onclick = showLiveScreen;
    document.getElementById('navNews').onclick = showNewsScreen;
    document.getElementById('navTournaments').onclick = showTournamentsScreen;
    document.getElementById('navProfile').onclick = showProfile;
    document.getElementById('createTournamentBtn').onclick = showCreateTournamentForm;
    document.querySelectorAll('[data-tournament-id]').forEach(el => { el.onclick = () => showTournamentDetail(el.dataset.tournamentId); });
  }

  function showCreateTournamentForm() {
    app.innerHTML = `<div class="min-h-screen"><div class="detail-header"><button id="backBtn" class="back-btn"><i class="fas fa-arrow-left"></i></button><h2>Create Tournament</h2></div><div class="p-4"><input type="text" id="tournamentName" placeholder="Tournament name" class="x-input mb-3"><input type="text" id="tournamentGame" placeholder="Game (e.g., Valorant)" class="x-input mb-3"><input type="number" id="tournamentMaxTeams" placeholder="Max teams (2,4,8,16...)" class="x-input mb-3"><input type="datetime-local" id="tournamentStartDate" class="x-input mb-3"><button id="createBtn" class="btn-primary w-full">Create</button></div></div>`;
    document.getElementById('backBtn').onclick = showTournamentsScreen;
    document.getElementById('createBtn').onclick = async () => {
      const name = document.getElementById('tournamentName').value.trim(), game = document.getElementById('tournamentGame').value.trim(), maxTeams = parseInt(document.getElementById('tournamentMaxTeams').value), startDate = document.getElementById('tournamentStartDate').value;
      if (!name || !game || !maxTeams || !startDate) return alert('Please fill all fields');
      const user = auth.currentUser;
      await db.collection('tournaments').add({ name, game, maxTeams, startDate: firebase.firestore.Timestamp.fromDate(new Date(startDate)), status: 'upcoming', teams: [], matches: [], createdBy: user.uid, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
      showTournamentsScreen();
    };
  }

  async function showTournamentDetail(tournamentId) {
    const user = auth.currentUser;
    if (!user) return showLogin();
    const doc = await db.collection('tournaments').doc(tournamentId).get();
    if (!doc.exists) { alert('Tournament not found'); showTournamentsScreen(); return; }
    const t = doc.data();
    const isCreator = t.createdBy === user.uid;
    let teamsHtml = '';
    t.teams.forEach(team => { teamsHtml += `<div class="bg-[#16181c] p-2 rounded mb-1">${team.teamName} (Captain: ${team.captainName})</div>`; });
    app.innerHTML = `<div class="min-h-screen"><div class="detail-header"><button id="backBtn" class="back-btn"><i class="fas fa-arrow-left"></i></button><h2>${t.name}</h2></div><div class="p-4"><div class="mb-4"><p class="text-sm text-[#71767b]">Game: ${t.game}</p><p class="text-sm text-[#71767b]">Teams: ${t.teams.length}/${t.maxTeams}</p><p class="text-sm text-[#71767b]">Starts: ${t.startDate?.toDate().toLocaleString() || 'TBD'}</p></div><h3 class="font-bold mb-2">Registered Teams</h3><div id="teamsList">${teamsHtml || '<p class="text-[#71767b]">No teams yet.</p>'}</div>${!t.teams.some(team => team.members.includes(user.uid)) && t.teams.length < t.maxTeams ? `<button id="registerTeamBtn" class="btn-primary w-full mt-4">Register a Team</button>` : ''}${isCreator ? `<button id="manageMatchesBtn" class="btn-secondary w-full mt-4">Manage Matches</button>` : ''}</div><div class="bottom-nav"><button class="nav-item" id="navHome"><i class="fas fa-home"></i></button><button class="nav-item" id="navFind"><i class="fas fa-search"></i></button><button class="nav-item" id="navCommunities"><i class="fas fa-users"></i></button><button class="nav-item" id="navFriends"><i class="fas fa-user-friends"></i></button><button class="nav-item" id="navLive"><i class="fas fa-video"></i></button><button class="nav-item" id="navNews"><i class="fas fa-newspaper"></i></button><button class="nav-item" id="navTournaments"><i class="fas fa-trophy"></i></button><button class="nav-item" id="navProfile"><i class="fas fa-user"></i></button></div></div>`;
    document.getElementById('backBtn').onclick = () => showTournamentsScreen();
    if (document.getElementById('registerTeamBtn')) document.getElementById('registerTeamBtn').onclick = () => showRegisterTeamForm(tournamentId, t.game);
    if (document.getElementById('manageMatchesBtn')) document.getElementById('manageMatchesBtn').onclick = () => manageTournamentMatches(tournamentId);
    // reattach bottom nav (already done via outer listeners, but ensure the nav buttons are linked)
    document.getElementById('navHome').onclick = showHomeFeed;
    document.getElementById('navFind').onclick = showFindTeammates;
    document.getElementById('navCommunities').onclick = showCommunitiesScreen;
    document.getElementById('navFriends').onclick = showFriendsScreen;
    document.getElementById('navLive').onclick = showLiveScreen;
    document.getElementById('navNews').onclick = showNewsScreen;
    document.getElementById('navTournaments').onclick = showTournamentsScreen;
    document.getElementById('navProfile').onclick = showProfile;
  }

  function showRegisterTeamForm(tournamentId, game) {
    app.innerHTML = `<div class="min-h-screen"><div class="detail-header"><button id="backBtn" class="back-btn"><i class="fas fa-arrow-left"></i></button><h2>Register Team</h2></div><div class="p-4"><input type="text" id="teamName" placeholder="Team Name" class="x-input mb-3"><input type="text" id="memberIds" placeholder="Member IDs (comma separated, optional)" class="x-input mb-3"><button id="registerBtn" class="btn-primary w-full">Register</button></div></div>`;
    document.getElementById('backBtn').onclick = () => showTournamentDetail(tournamentId);
    document.getElementById('registerBtn').onclick = async () => {
      const teamName = document.getElementById('teamName').value.trim();
      if (!teamName) return alert('Team name required');
      const user = auth.currentUser;
      const userDoc = await db.collection('profiles').doc(user.uid).get();
      const captainName = userDoc.exists ? userDoc.data().displayName : 'Unknown';
      const memberIds = document.getElementById('memberIds').value.split(',').map(s => s.trim()).filter(id => id);
      const members = [user.uid, ...memberIds];
      await db.collection('tournaments').doc(tournamentId).update({ teams: firebase.firestore.FieldValue.arrayUnion({ teamName, captainId: user.uid, captainName, members }) });
      showTournamentDetail(tournamentId);
    };
  }

  async function manageTournamentMatches(tournamentId) {
    const tournamentRef = db.collection('tournaments').doc(tournamentId);
    const doc = await tournamentRef.get();
    const t = doc.data();
    let matches = t.matches || [];
    if (matches.length === 0 && t.teams.length >= 2) {
      // generate simple bracket (single elimination, random order)
      const shuffled = [...t.teams];
      for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
      for (let i = 0; i < shuffled.length; i += 2) {
        if (i + 1 < shuffled.length) matches.push({ round: 1, team1: shuffled[i].teamName, team2: shuffled[i+1].teamName, winner: null, scores: null });
        else matches.push({ round: 1, team1: shuffled[i].teamName, team2: null, winner: shuffled[i].teamName, scores: null });
      }
      await tournamentRef.update({ matches });
    }
    let html = '<div class="p-4"><h2 class="font-bold mb-2">Matches</h2>';
    matches.forEach((match, idx) => {
      html += `<div class="bg-[#16181c] p-3 rounded mb-2"><div class="flex justify-between items-center"><span>${match.team1 || 'TBD'} vs ${match.team2 || 'TBD'}</span>${match.winner ? `<span class="text-green-500">Winner: ${match.winner}</span>` : `<button class="btn-primary text-sm py-1 px-3" data-match-index="${idx}">Set Winner</button>`}</div></div>`;
    });
    html += '<button id="backBtn" class="btn-secondary w-full mt-4">Back</button></div>';
    app.innerHTML = html;
    document.querySelectorAll('[data-match-index]').forEach(btn => {
      btn.onclick = async () => {
        const idx = parseInt(btn.dataset.matchIndex);
        const winner = prompt('Enter winner team name (exactly as registered):');
        if (!winner) return;
        const match = matches[idx];
        if (match.team1 === winner || match.team2 === winner) {
          matches[idx].winner = winner;
          await tournamentRef.update({ matches });
          manageTournamentMatches(tournamentId);
        } else alert('Winner name does not match either team.');
      };
    });
    document.getElementById('backBtn').onclick = () => showTournamentDetail(tournamentId);
  }
  
   // ---------- Theme ----------
  function applyTheme(theme) {
    if (theme === 'light') { document.body.classList.add('light-theme'); document.body.classList.remove('dark-theme'); }
    else { document.body.classList.add('dark-theme'); document.body.classList.remove('light-theme'); }
  }

  // ---------- Auth observer ----------
  auth.onAuthStateChanged(user => {
    if (user) {
      db.collection('profiles').doc(user.uid).get().then(doc => {
        if (doc.exists) {
          const theme = doc.data().theme || 'dark';
          applyTheme(theme);
          showHomeFeed();
          requestNotificationPermission();
        } else showProfileSetup();
      });
    } else showLogin();
  });

  // ---------- Infinite Scroll Listener ----------
  window.addEventListener('scroll', () => {
    if (!hasMorePosts || loadingPosts) return;
    const scrollY = window.scrollY, windowHeight = window.innerHeight, documentHeight = document.documentElement.scrollHeight;
    if (scrollY + windowHeight >= documentHeight - 200) loadPosts(false);
  });

}); // end of window.addEventListener
  
  