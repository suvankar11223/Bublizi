import { Server as SocketIOServer, Socket } from 'socket.io';
import mongoose from 'mongoose';
import Call from '../modals/Call.js';
import Conversation from '../modals/Conversation.js';
import User from '../modals/userModal.js';

export function registerCallEvents(io: SocketIOServer, socket: Socket) {
  const userId = String((socket as any).userId || '');

  const emitToUser = (targetUserId: string, event: string, payload: unknown) => {
    for (const target of io.sockets.sockets.values()) {
      if (String((target as any).userId || '') === targetUserId) target.emit(event, payload);
    }
  };

  socket.on('initiateCall', async (data: {
    receiverId: string;
    callType: 'voice' | 'video';
    conversationId: string;
    callerName?: string;
    callerAvatar?: string;
    roomId: string;
  }) => {
    try {
      if (!userId || !data || !mongoose.isValidObjectId(data.receiverId) ||
          !mongoose.isValidObjectId(data.conversationId) ||
          !['voice', 'video'].includes(data.callType) ||
          typeof data.roomId !== 'string' || data.roomId.length < 1 || data.roomId.length > 128) {
        socket.emit('callResponse', { success: false, msg: 'Invalid call request' });
        return;
      }

      const conversation = await Conversation.findOne({
        _id: data.conversationId,
        participants: { $all: [userId, data.receiverId] },
      }).select('_id participants');

      if (!conversation) {
        socket.emit('callResponse', { success: false, msg: 'You are not authorized to call this user' });
        return;
      }

      const caller = await User.findById(userId).select('name avatar');
      if (!caller) {
        socket.emit('callResponse', { success: false, msg: 'Caller account not found' });
        return;
      }

      const receiverSockets = Array.from(io.sockets.sockets.values()).filter(
        target => String((target as any).userId || '') === data.receiverId
      );
      if (receiverSockets.length === 0) {
        socket.emit('callResponse', { success: false, msg: 'User is offline' });
        return;
      }

      const call = await Call.create({
        callerId: userId,
        receiverId: data.receiverId,
        conversationId: data.conversationId,
        type: data.callType,
        status: 'missed',
        agoraChannel: data.roomId,
      });

      const receiver = await User.findById(data.receiverId).select('name');
      const incomingCallData = {
        callId: call._id,
        callerId: userId,
        callerName: caller.name || 'User',
        callerAvatar: caller.avatar || '',
        callType: data.callType,
        roomId: data.roomId,
        conversationId: data.conversationId,
        receiverName: receiver?.name || 'You',
      };
      receiverSockets.forEach(target => target.emit('incomingCall', incomingCallData));
      socket.emit('callInitiated', { success: true, callId: call._id, roomId: data.roomId });
      socket.emit('callResponse', { success: true });
    } catch (error) {
      console.error('[Call] initiateCall failed:', error);
      socket.emit('callResponse', { success: false, msg: 'Unable to initiate call' });
    }
  });

  socket.on('answerCall', async (data: { callId: string }) => {
    try {
      if (!userId || !data || !mongoose.isValidObjectId(data.callId)) return;
      const call = await Call.findOneAndUpdate(
        { _id: data.callId, receiverId: userId, status: 'missed', endedAt: { $exists: false } },
        { $set: { status: 'completed', startedAt: new Date() } },
        { new: true }
      );
      if (!call) {
        socket.emit('callResponse', { success: false, msg: 'Call not found or not authorized' });
        return;
      }
      emitToUser(String(call.callerId), 'callAnswered', {
        success: true,
        callId: String(call._id),
        channelName: call.agoraChannel,
      });
    } catch (error) {
      console.error('[Call] answerCall failed:', error);
      socket.emit('callResponse', { success: false, msg: 'Unable to answer call' });
    }
  });

  socket.on('declineCall', async (data: { callId: string }) => {
    try {
      if (!userId || !data || !mongoose.isValidObjectId(data.callId)) return;
      const call = await Call.findOneAndUpdate(
        { _id: data.callId, receiverId: userId, status: 'missed', endedAt: { $exists: false } },
        { $set: { status: 'declined', endedAt: new Date() } },
        { new: true }
      );
      if (!call) {
        socket.emit('callResponse', { success: false, msg: 'Call not found or not authorized' });
        return;
      }
      emitToUser(String(call.callerId), 'callDeclined', { callId: String(call._id) });
    } catch (error) {
      console.error('[Call] declineCall failed:', error);
      socket.emit('callResponse', { success: false, msg: 'Unable to decline call' });
    }
  });

  socket.on('endCall', async (data: { callId: string }) => {
    try {
      if (!userId || !data || !mongoose.isValidObjectId(data.callId)) return;
      const call = await Call.findOne({
        _id: data.callId,
        $or: [{ callerId: userId }, { receiverId: userId }],
        endedAt: { $exists: false },
      });
      if (!call) {
        socket.emit('callResponse', { success: false, msg: 'Call not found or not authorized' });
        return;
      }

      const endedAt = new Date();
      const duration = call.startedAt
        ? Math.max(0, Math.floor((endedAt.getTime() - new Date(call.startedAt).getTime()) / 1000))
        : 0;
      call.endedAt = endedAt;
      call.duration = duration;
      await call.save();

      const otherUserId = String(call.callerId) === userId ? String(call.receiverId) : String(call.callerId);
      emitToUser(otherUserId, 'callEnded', { callId: String(call._id), duration });
      socket.emit('callEnded', { callId: String(call._id), duration });
    } catch (error) {
      console.error('[Call] endCall failed:', error);
      socket.emit('callResponse', { success: false, msg: 'Unable to end call' });
    }
  });
}
