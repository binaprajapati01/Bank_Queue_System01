function findTokenInSnapshot(queue, tokenNumber) {
  if (!queue || !tokenNumber) {
    return null;
  }

  return [
    ...(queue.currentServing ? [queue.currentServing] : []),
    ...(queue.currentServingList || []),
    ...(queue.priorityQueue || []),
    ...(queue.normalQueue || []),
    ...(queue.servedHistory || []),
  ].find((token) => token.tokenNumber === tokenNumber) || null;
}

export function buildQueueNotification(previousQueue, nextQueue, tokenNumber) {
  const previousToken = findTokenInSnapshot(previousQueue, tokenNumber);
  const nextToken = findTokenInSnapshot(nextQueue, tokenNumber);

  if (!tokenNumber || !nextToken) {
    return null;
  }

  if (previousToken?.status !== nextToken.status) {
    if (nextToken.status === "serving" || nextToken.status === "recalled") {
      return `Token ${tokenNumber} please go to ${nextToken.counterName}`;
    }

    if (nextToken.status === "completed") {
      return `Token ${tokenNumber} has been completed.`;
    }
  }

  return null;
}

export function playVoiceAnnouncement(message) {
  const audio = new Audio("/notification.mp3");
  audio.play().catch(() => {});

  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    window.speechSynthesis.speak(utterance);
  }
}
