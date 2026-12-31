"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";

import type {
  ClientToServerEvents,
  PartyParticipantInfo,
  PartyPlaybackState,
  PartyQueueItemInfo,
  ServerToClientEvents,
} from "@/lib/party/types";

type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "disconnected";

export function usePartySocket(roomCode: string) {
  const socketRef = useRef<Socket<ServerToClientEvents, ClientToServerEvents> | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [roomName, setRoomName] = useState("");
  const [hostId, setHostId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<PartyParticipantInfo[]>([]);
  const [queue, setQueue] = useState<PartyQueueItemInfo[]>([]);
  const [playback, setPlayback] = useState<PartyPlaybackState | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({
      path: "/api/socket",
      withCredentials: true,
    });
    socketRef.current = socket;
    const offline = () => {
      socket.disconnect();
      setStatus("disconnected");
      setPlayback(null);
    };
    const online = () => {
      socket.connect();
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);

    socket.on("connect", () => {
      setStatus("connecting");
      socket.emit("room:join", roomCode);
    });
    socket.io.on("reconnect_attempt", () => setStatus("reconnecting"));
    socket.on("connect_error", () => setStatus("disconnected"));
    socket.on("disconnect", () => {
      setPlayback(null);
      setStatus("disconnected");
    });

    socket.on("room:state", (state) => {
      setStatus("connected");
      setRoomName(state.name);
      setHostId(state.hostId);
      setParticipants(state.participants);
      setQueue(state.queue);
      setPlayback(state.playback);
    });
    socket.on("room:error", (payload) => setErrorMessage(payload.message));
    socket.on("participant:joined", (participant) => {
      setParticipants((prev) => [
        ...prev.filter((p) => p.userId !== participant.userId),
        participant,
      ]);
    });
    socket.on("participant:left", ({ userId }) => {
      setParticipants((prev) => prev.filter((p) => p.userId !== userId));
    });
    socket.on("queue:updated", setQueue);
    socket.on("playback:sync", setPlayback);

    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      socket.emit("room:leave");
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomCode]);

  const heartbeat = useCallback((positionSeconds: number) => {
    if (socketRef.current?.connected)
      socketRef.current.volatile.emit("playback:heartbeat", { positionSeconds });
  }, []);

  return {
    status,
    reconnect: () => {
      const socket = socketRef.current;
      if (socket?.connected) socket.emit("room:join", roomCode);
      else socket?.connect();
    },
    roomName,
    hostId,
    participants,
    queue,
    playback,
    errorMessage,
    dismissError: () => setErrorMessage(null),
    addTrack: (trackId: string) =>
      status === "connected" && socketRef.current?.emit("queue:add", { trackId }),
    removeTrack: (queueItemId: string) =>
      status === "connected" && socketRef.current?.emit("queue:remove", { queueItemId }),
    vote: (queueItemId: string, voteType: "UP" | "DOWN") =>
      status === "connected" && socketRef.current?.emit("queue:vote", { queueItemId, voteType }),
    play: () => status === "connected" && socketRef.current?.emit("playback:play"),
    pause: () => status === "connected" && socketRef.current?.emit("playback:pause"),
    skip: () => status === "connected" && socketRef.current?.emit("playback:skip"),
    seek: (positionSeconds: number) =>
      status === "connected" && socketRef.current?.emit("playback:seek", { positionSeconds }),
    heartbeat,
  };
}
