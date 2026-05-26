
import { auth, db } from './firebase';
import { ChatMessage } from '../types';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  getDocs, 
  addDoc, 
  deleteDoc, 
  writeBatch 
} from 'firebase/firestore';

export const chatService = {
  getChatHistory: async (userId?: string): Promise<ChatMessage[]> => {
    let currentUserId = userId;
    
    if (!currentUserId) {
      const user = auth.currentUser;
      if (!user) return [];
      currentUserId = user.uid;
    }

    const q = query(
      collection(db, 'chat_history'), 
      where('userId', '==', currentUserId), 
      orderBy('timestamp', 'asc')
    );
    
    const querySnap = await getDocs(q);
    
    return querySnap.docs.map(d => {
      const msg = d.data();
      return {
        id: d.id,
        role: msg.role,
        content: msg.content,
        attachment: msg.attachment,
        isBackup: msg.isBackup,
        timestamp: new Date(msg.timestamp)
      } as ChatMessage;
    });
  },

  saveMessage: async (message: ChatMessage, userId?: string): Promise<void> => {
    let currentUserId = userId;
    
    if (!currentUserId) {
      const user = auth.currentUser;
      if (!user) return;
      currentUserId = user.uid;
    }

    try {
      await addDoc(collection(db, 'chat_history'), {
        userId: currentUserId,
        role: message.role,
        content: message.content,
        attachment: message.attachment || null,
        isBackup: message.isBackup || false,
        timestamp: message.timestamp.toISOString()
      });
    } catch (error) {
      console.error("Error saving message:", error);
    }
  },

  clearChatHistory: async (userId?: string): Promise<void> => {
    let currentUserId = userId;
    
    if (!currentUserId) {
      const user = auth.currentUser;
      if (!user) return;
      currentUserId = user.uid;
    }

    try {
      const q = query(collection(db, 'chat_history'), where('userId', '==', currentUserId));
      const snap = await getDocs(q);
      const batch = writeBatch(db);
      snap.docs.forEach(d => batch.delete(d.ref));
      await batch.commit();
    } catch (error) {
      console.error("Error clearing chat history:", error);
      throw error;
    }
  }
};
