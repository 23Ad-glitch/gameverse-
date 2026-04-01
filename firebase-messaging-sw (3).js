importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyC5r6xNTj-kxoZ1UNh9KIuGB2M1l6wDNkQ",
  authDomain: "gamerverse-8b177.firebaseapp.com",
  projectId: "gamerverse-8b177",
  storageBucket: "gamerverse-8b177.firebasestorage.app",
  messagingSenderId: "744302430064",
  appId: "1:744302430064:web:58059e12791058ed4d71b5"
};

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('Received background message ', payload);
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/icon.png' // optional
  };
  self.registration.showNotification(notificationTitle, notificationOptions);
});