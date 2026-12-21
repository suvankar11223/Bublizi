import { Server as SocketIOServer, Socket } from 'socket.io';
import Message from '../modals/Message.js';
import Conversation from '../modals/Conversation.js';
import Call from '../modals/Call.js';

// Track rooms and their ready state
const readyRooms = new Map<string, NodeJS.Timeout>();

export function registerWebRTCEvents(io: SocketIOServer, socket: Socket) {
  // Join a call room (both caller and receiver join same roomId)
  socket.on('joinCallRoom', async ({ roomId, userId }) => {
    // 🔒 SECURITY FIX: Verify user is authorized to join this call
    const socketUserId = (socket as any).userId;
    
    if (!socketUserId) {
      socket.emit('callFailed', { reason: 'Unauthorized: Not authenticated' });
      return;
    }
    
    // Verify the call exists and user is a participant
    const call = await Call.findOne({ agoraChannel: roomId });
    
    if (!call) {
      socket.emit('callFailed', { reason: 'Invalid room: Call not found' });
      console.log(`[WebRTC] ❌ Invalid room attempt: ${roomId} by user ${socketUserId}`);
      return;
    }
    
    // Check if user is either caller or receiver
    const isParticipant = 
      socketUserId === call.callerId.toString() || 
      socketUserId === call.receiverId.toString();
    
    if (!isParticipant) {
      socket.emit('callFailed', { reason: 'Unauthorized: Not a call participant' });
      console.log(`[WebRTC] ❌ Unauthorized join attempt: ${roomId} by user ${socketUserId}`);
      return;
    }
    
    socket.join(roomId);
    console.log(`[WebRTC] ✅ ${userId} joined room ${roomId} (authorized)`);

    // Cancel any existing timeout for this room
    if (readyRooms.has(roomId)) {
      clearTimeout(readyRooms.get(roomId)!);
    }

    // Count people in room
    const room = io.sockets.adapter.rooms.get(roomId);
    const count = room ? room.size : 0;
    console.log(`[WebRTC] Room ${roomId} now has ${count} people`);

    if (count >= 2) {
      // ✅ Fire immediately if both are here
      io.to(roomId).emit('callRoomReady');
      readyRooms.delete(roomId);
    } else {
      // ✅ Wait up to 15s for the second person
      const timeout = setTimeout(() => {
        const room = io.sockets.adapter.rooms.get(roomId);
        const currentCount = room ? room.size : 0;
        console.log(`[WebRTC] Timeout check - room ${roomId} has ${currentCount} people`);
        if (currentCount >= 2) {
          io.to(roomId).emit('callRoomReady');
        } else {
          // Notify the waiting person no one joined
          io.to(roomId).emit('callFailed', { reason: 'Other person did not join' });
        }
        readyRooms.delete(roomId);
      }, 15000);
      readyRooms.set(roomId, timeout);
    }
  });

  // Only sockets that joined a verified call room may relay signaling data.
  const getAuthorizedCall = async (roomId: unknown) => {
    if (typeof roomId !== 'string' || roomId.length < 1 || roomId.length > 128 || !socket.rooms.has(roomId)) {
      return null;
    }
    const userId = String((socket as any).userId || '');
    if (!userId) return null;
    return Call.findOne({
      agoraChannel: roomId,
      $or: [{ callerId: userId }, { receiverId: userId }],
    });
  };

  socket.on('webrtcOffer', async ({ roomId, offer } = {}) => {
    const call = await getAuthorizedCall(roomId);
    if (!call || !offer || typeof offer !== 'object') {
      socket.emit('callFailed', { reason: 'Unauthorized or invalid call offer' });
      return;
    }
    socket.to(String(roomId)).emit('webrtcOffer', { offer });
  });

  socket.on('webrtcAnswer', async ({ roomId, answer } = {}) => {
    const call = await getAuthorizedCall(roomId);
    if (!call || !answer || typeof answer !== 'object') {
      socket.emit('callFailed', { reason: 'Unauthorized or invalid call answer' });
      return;
    }
    socket.to(String(roomId)).emit('webrtcAnswer', { answer });
  });

  socket.on('webrtcIce', async ({ roomId, candidate } = {}) => {
    const call = await getAuthorizedCall(roomId);
    if (!call || !candidate || typeof candidate !== 'object') {
      socket.emit('callFailed', { reason: 'Unauthorized or invalid ICE candidate' });
      return;
    }
    socket.to(String(roomId)).emit('webrtcIce', { candidate });
  });

  // The database is authoritative for call participants and conversation metadata.
  // Client-supplied callData is intentionally ignored.
  socket.on('endCallRoom', async ({ roomId } = {}) => {
    try {
      const call = await getAuthorizedCall(roomId);
      if (!call) {
        socket.emit('callFailed', { reason: 'Unauthorized call-room operation' });
        return;
      }

      const socketUserId = String((socket as any).userId || '');
      if (String(call.callerId) === socketUserId && call.conversationId) {
        const conversation = await Conversation.findOne({
          _id: call.conversationId,
          participants: { $all: [call.callerId, call.receiverId] },
        }).select('_id');

        if (conversation) {
          const reservation = await Call.findOneAndUpdate(
            { _id: call._id, callMessageCreatedAt: { $exists: false } },
            { $set: { callMessageCreatedAt: new Date() } },
            { new: true }
          );

          if (reservation) {
            try {
              const callMessage = await Message.create({
                conversationId: conversation._id,
                senderId: call.callerId,
                content: '',
                isCallMessage: true,
                callData: {
                  type: call.type,
                  duration: call.duration || 0,
                  status: call.status || 'completed',
                },
              });

              await Conversation.findByIdAndUpdate(conversation._id, {
                lastMessage: callMessage._id,
              });

              const populatedMessage = await Message.findById(callMessage._id)
                .populate('senderId', 'name avatar');
              if (populatedMessage) {
                const sender = populatedMessage.senderId as any;
                io.to(String(conversation._id)).emit('newCallMessage', {
                  success: true,
                  data: {
                    id: populatedMessage._id,
                    conversationId: populatedMessage.conversationId,
                    sender: {
                      id: sender?._id,
                      name: sender?.name,
                      avatar: sender?.avatar,
                    },
                    content: populatedMessage.content,
                    isCallMessage: populatedMessage.isCallMessage,
                    callData: populatedMessage.callData,
                    createdAt: populatedMessage.createdAt,
                  },
                });
              }
            } catch (error) {
              await Call.updateOne(
                { _id: call._id },
                { $unset: { callMessageCreatedAt: 1 } }
              );
              throw error;
            }
          }
        }
      }

      io.to(String(roomId)).emit('callEnded');
      socket.leave(String(roomId));
    } catch (error) {
      console.error('[WebRTC] Failed to end authorized call room:', error);
      socket.emit('callFailed', { reason: 'Unable to end call room' });
    }
  });

  // PHASE 1 FIX: Clean up timeouts on disconnect to prevent memory leaks
  socket.on('disconnect', () => {
    console.log(`[WebRTC] Socket disconnected: ${socket.id}`);
    
    // Clean up any pending call room timeouts
    for (const [roomId, timeout] of readyRooms.entries()) {
      const room = io.sockets.adapter.rooms.get(roomId);
      // If room is empty or doesn't exist, clear the timeout
      if (!room || room.size === 0) {
        console.log(`[WebRTC] Clearing timeout for empty room: ${roomId}`);
        clearTimeout(timeout);
        readyRooms.delete(roomId);
      }
    }
  });
}
