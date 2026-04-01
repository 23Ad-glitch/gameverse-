const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();

async function sendNotificationToUser(userId, title, body, data = {}) {
  const userDoc = await admin.firestore().collection('profiles').doc(userId).get();
  const token = userDoc.data()?.fcmToken;
  if (!token) return;
  const message = {
    notification: { title, body },
    data,
    token: token
  };
  try {
    await admin.messaging().send(message);
  } catch (error) {
    console.error('Error sending notification:', error);
  }
}

exports.onNewMessage = functions.firestore
  .document('conversations/{conversationId}/messages/{messageId}')
  .onCreate(async (snap, context) => {
    const message = snap.data();
    const conversationId = context.params.conversationId;
    const convDoc = await admin.firestore().collection('conversations').doc(conversationId).get();
    const participants = convDoc.data().participants;
    const senderId = message.senderId;
    for (const userId of participants) {
      if (userId !== senderId) {
        const senderDoc = await admin.firestore().collection('profiles').doc(senderId).get();
        const senderName = senderDoc.data()?.displayName || 'Someone';
        await sendNotificationToUser(userId, 'New message', `${senderName}: ${message.text}`);
      }
    }
  });

exports.onNewFriendRequest = functions.firestore
  .document('friendRequests/{requestId}')
  .onCreate(async (snap, context) => {
    const request = snap.data();
    const fromId = request.from;
    const toId = request.to;
    const fromDoc = await admin.firestore().collection('profiles').doc(fromId).get();
    const fromName = fromDoc.data()?.displayName || 'Someone';
    await sendNotificationToUser(toId, 'Friend Request', `${fromName} sent you a friend request.`);
  });

exports.onFriendRequestAccepted = functions.firestore
  .document('friendRequests/{requestId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    if (before.status !== 'accepted' && after.status === 'accepted') {
      const fromId = after.from;
      const toId = after.to;
      const fromDoc = await admin.firestore().collection('profiles').doc(fromId).get();
      const fromName = fromDoc.data()?.displayName || 'Someone';
      await sendNotificationToUser(fromId, 'Friend Request Accepted', `${fromName} accepted your friend request.`);
    }
  });

exports.onNewLike = functions.firestore
  .document('posts/{postId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();
    const likedBy = after.likedBy || [];
    const beforeLikedBy = before.likedBy || [];
    const newLikers = likedBy.filter(id => !beforeLikedBy.includes(id));
    if (newLikers.length > 0) {
      const postOwnerId = after.userId;
      const likerId = newLikers[0];
      if (likerId !== postOwnerId) {
        const likerDoc = await admin.firestore().collection('profiles').doc(likerId).get();
        const likerName = likerDoc.data()?.displayName || 'Someone';
        await sendNotificationToUser(postOwnerId, 'New Like', `${likerName} liked your post.`);
      }
    }
  });

exports.onNewComment = functions.firestore
  .document('posts/{postId}/comments/{commentId}')
  .onCreate(async (snap, context) => {
    const comment = snap.data();
    const postId = context.params.postId;
    const postDoc = await admin.firestore().collection('posts').doc(postId).get();
    const postOwnerId = postDoc.data().userId;
    const commenterId = comment.userId;
    if (commenterId !== postOwnerId) {
      const commenterDoc = await admin.firestore().collection('profiles').doc(commenterId).get();
      const commenterName = commenterDoc.data()?.displayName || 'Someone';
      await sendNotificationToUser(postOwnerId, 'New Comment', `${commenterName} commented on your post.`);
    }
  });