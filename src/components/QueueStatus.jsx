import "./QueueStatus.css";
import { FaClock, FaTicketAlt, FaUserCheck } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../lib/api";
import { buildQueueNotification, playVoiceAnnouncement } from "../lib/queueNotifications";
import { getSocket, SOCKET_EVENTS } from "../lib/socket";
import { getStoredTokenNumber } from "../lib/tokenStorage";

function normalizeQueueSnapshot(payload) {
  if (!payload) return null;
  return payload.queue || payload.snapshot || payload;
}

export default function QueueStatus() {
  const navigate = useNavigate();
  const [queue, setQueue] = useState(null);
  const lastAnnouncementRef = useRef("");
  const myTokenNumber = getStoredTokenNumber();

  useEffect(() => {
    const loadQueue = async () => {
      try {
        const data = await apiRequest("/queue/status");
        // /queue/status returns { success, queue } where queue = buildQueueSnapshot result
        setQueue(data.queue || data);
      } catch {
        setQueue(null);
      }
    };

    const applyQueueSnapshot = (payload) => {
      const snapshot = normalizeQueueSnapshot(payload);
      // New system has counters array, old system has normalQueue flat
      if (!snapshot?.counters && !snapshot?.normalQueue) return false;

      setQueue((current) => {
        const nextMessage = buildQueueNotification(current, snapshot, myTokenNumber);
        if (nextMessage) {
          alert(nextMessage);
          playVoiceAnnouncement(nextMessage);
        }
        return snapshot;
      });
      return true;
    };

    loadQueue();

    const socket = getSocket();
    const handleConnect = () => { void loadQueue(); };

    const handleDirectTokenEvent = (payload) => {
      applyQueueSnapshot(payload?.snapshot);
      if (payload?.token?.tokenNumber === myTokenNumber && payload?.message) {
        alert(payload.message);
        playVoiceAnnouncement(payload.message);
      }
    };

    const handleQueueUpdated = (snapshot) => { applyQueueSnapshot(snapshot); };

    socket.on("connect", handleConnect);
    socket.on(SOCKET_EVENTS.TOKEN_CALLED, handleDirectTokenEvent);
    socket.on(SOCKET_EVENTS.TOKEN_UPDATED, handleDirectTokenEvent);
    socket.on(SOCKET_EVENTS.QUEUE_UPDATED, handleQueueUpdated);

    return () => {
      socket.off("connect", handleConnect);
      socket.off(SOCKET_EVENTS.TOKEN_CALLED, handleDirectTokenEvent);
      socket.off(SOCKET_EVENTS.TOKEN_UPDATED, handleDirectTokenEvent);
      socket.off(SOCKET_EVENTS.QUEUE_UPDATED, handleQueueUpdated);
    };
  }, [myTokenNumber]);

  // ✅ FIX: Search token across counters (new system) AND flat queues (old system fallback)
  const yourToken = useMemo(() => {
    if (!myTokenNumber || !queue) return null;

    // New system — search inside each counter's tokens
    if (queue.counters?.length) {
      for (const counter of queue.counters) {
        const candidates = [
          ...(counter.currentServing ? [counter.currentServing] : []),
          ...(counter.nextTokens || []),
        ];
        const found = candidates.find((t) => t.tokenNumber === myTokenNumber);
        if (found) return found;
      }
    }

    // New system flat queues (orderedTokens, priorityQueue, normalQueue, servedHistory)
    const flatSources = [
      ...(queue.currentServingList || []),
      ...(queue.currentServing ? [queue.currentServing] : []),
      ...(queue.orderedTokens || []),
      ...(queue.priorityQueue || []),
      ...(queue.normalQueue || []),
      ...(queue.servedHistory || []),
    ];
    return flatSources.find((t) => t.tokenNumber === myTokenNumber) || null;
  }, [myTokenNumber, queue]);

  // ✅ FIX: currentServing scoped to MY counter only
  const myCurrentServing = useMemo(() => {
    if (!queue) return null;

    // If we know our token's counterId, show that counter's currentServing
    if (yourToken?.counterId && queue.counters?.length) {
      const myCounterId = String(yourToken.counterId?._id || yourToken.counterId);
      const myCounter = queue.counters.find(
        (c) => String(c.counterId) === myCounterId
      );
      if (myCounter) return myCounter.currentServing || null;
    }

    // Fallback: if only one counter exists, use it
    if (queue.counters?.length === 1) {
      return queue.counters[0].currentServing || null;
    }

    // Last fallback: global currentServing (may mix counters — avoid if possible)
    return queue.currentServing || null;
  }, [queue, yourToken]);

  // ✅ FIX: peopleAhead calculated from correct queue
  const peopleAhead = useMemo(() => {
    if (!queue || !yourToken) return 0;
    if (
      yourToken.status === "serving" ||
      yourToken.status === "recalled"
    ) return 0;

    // New system — count within same counter's queue
    if (yourToken.counterId && queue.counters?.length) {
      const myCounterId = String(yourToken.counterId?._id || yourToken.counterId);
      const myCounter = queue.counters.find(
        (c) => String(c.counterId) === myCounterId
      );
      if (myCounter) {
        const counterWaiting = myCounter.nextTokens || [];
        const index = counterWaiting.findIndex(
          (t) => t.tokenNumber === myTokenNumber
        );
        return index >= 0 ? index : counterWaiting.length;
      }
    }

    // Fallback: flat queue
    const allWaiting = [
      ...(queue.priorityQueue || []),
      ...(queue.normalQueue || []),
    ];
    const index = allWaiting.findIndex((t) => t.tokenNumber === myTokenNumber);
    return index >= 0 ? index : 0;
  }, [queue, yourToken, myTokenNumber]);

  const estimatedTime = peopleAhead * 3;

  // ✅ Voice announcement when your token is called
  useEffect(() => {
    if (
      yourToken &&
      (yourToken.status === "serving" || yourToken.status === "recalled") &&
      lastAnnouncementRef.current !== yourToken.tokenNumber
    ) {
      const counterName = yourToken.counterName || "the counter";
      const message = `Token ${yourToken.tokenNumber} please go to ${counterName}`;
      alert(message);
      playVoiceAnnouncement(message);
      lastAnnouncementRef.current = yourToken.tokenNumber;
    }
  }, [yourToken]);

  return (
    <div className="queue-page">
      <h1 className="title">Queue Status</h1>
      <p className="subtitle">Track your token and check real-time queue updates</p>

      <div className="queue-container">
        <div className="queue-card highlight">
          <FaTicketAlt className="icon" />
          <h3>Your Token</h3>
          <h1>{yourToken?.tokenNumber || myTokenNumber || "--"}</h1>
        </div>

        <div className="queue-card">
          <FaUserCheck className="icon" />
          <h3>Now Serving</h3>
          {/* ✅ Shows currentServing of YOUR counter only, not all counters mixed */}
          <h1>{myCurrentServing?.tokenNumber || "--"}</h1>
        </div>

        <div className="queue-card">
          <FaClock className="icon" />
          <h3>Estimated Time</h3>
          <h1>
            {!yourToken
              ? "--"
              : yourToken.status === "serving" || yourToken.status === "recalled"
              ? "Now! 🎉"
              : estimatedTime === 0
              ? "< 1 min"
              : `${estimatedTime} min`}
          </h1>
        </div>
      </div>

      <div className="queue-info">
        <p>Counter: {yourToken?.counterName || "--"}</p>
        <p>Service: {yourToken?.serviceLabel || yourToken?.serviceType || "--"}</p>
        <p>People Ahead: {peopleAhead}</p>
        <p>Status: {yourToken?.status || "waiting"}</p>
      </div>

      <button className="back-btn" onClick={() => navigate("/")}>
        Back to Home
      </button>
    </div>
  );
}